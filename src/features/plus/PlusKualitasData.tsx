import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, RefreshCw, Search, TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'

import api from '@/lib/api-client'
import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { formatLokasiWilayah } from '@/lib/wilayah-fields'
import { getDataQualityItems } from '@/features/data-quality/api'
import { DATA_QUALITY_ISSUE_LABELS } from '@/features/data-quality/types'
import type { DataQualityIssue } from '@/features/data-quality/types'
import { getDataQualityStats } from '@/features/dashboard/api/dashboard'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { PlusShell } from '@/features/plus/plus-shell'
import { BadgeSeluruhBidang } from '@/features/plus/PlusSide'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, labelBidangPenuh, rupiah, useJudulPlus } from '@/features/plus/format'
import {
    ISSUE_KUALITAS_DATA,
    ambilSemuaHalaman,
    isIssueKualitasData,
    lingkupIrisanKualitas,
    saringItemKualitasData,
} from '@/features/plus/monitoring-bidang'

export type PlusKualitasDataSearch = {
    bidang?: string
    issue?: DataQualityIssue
    q?: string
    page?: number
}

const PER_PAGE = 25
/** Ukuran halaman saat mengambil semua baris untuk irisan bidang. */
const PER_PAGE_AMBIL_SEMUA = 100

type PekerjaanIdResponse = {
    data: { id: number }[]
    meta?: { last_page?: number; total?: number }
}

/**
 * Antrian Kualitas Data di arumanis+: daftar pekerjaan bermasalah per
 * kategori yang sama dengan halaman klasik /data-quality (endpoint, label
 * kategori, pencarian, dan paginasi yang sama), dengan shell plus dan
 * tautan baris ke detail pekerjaan plus.
 *
 * Lingkup bidang: baris API tidak membawa bidang, jadi saat filter bidang
 * aktif atau user terbatas, baris disaring lewat irisan id pekerjaan
 * bidang tersebut (lihat monitoring-bidang.ts). Hitungan per kategori
 * dari endpoint stats adalah seluruh bidang dan diberi badge jujur;
 * total baris yang ditampilkan selalu sesuai lingkup saringan.
 */
export function PlusKualitasData({ search }: { search: PlusKualitasDataSearch }) {
    useJudulPlus('arumanis+ — Kualitas Data')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const issue: DataQualityIssue = isIssueKualitasData(search.issue)
        ? search.issue
        : 'no_coordinates'
    const q = search.q ?? ''
    const page = search.page && search.page > 0 ? search.page : 1
    const lingkup = lingkupIrisanKualitas(akses, aktif)
    const kunciLingkup = lingkup.kode.join(',')

    const [cariLokal, setCariLokal] = useState(q)
    useEffect(() => setCariLokal(q), [q])
    useEffect(() => {
        if (cariLokal === q) return
        const t = window.setTimeout(() => {
            void navigate({
                to: '/plus/kualitas-data',
                search: { ...search, q: cariLokal.trim() || undefined, page: undefined },
                replace: true,
            })
        }, 400)
        return () => window.clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cariLokal])

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/kualitas-data',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const statsQuery = useQuery({
        queryKey: ['data-quality-stats', tahunAnggaran],
        queryFn: () => getDataQualityStats(tahunAnggaran),
        staleTime: 60_000,
        enabled: !belumDitugaskan,
    })

    // Tanpa irisan: paginasi server persis halaman klasik.
    const serverQuery = useQuery({
        queryKey: ['data-quality-items', issue, tahunAnggaran, q, page],
        queryFn: () =>
            getDataQualityItems({
                issue,
                tahun: tahunAnggaran,
                search: q.trim() || undefined,
                page,
                per_page: PER_PAGE,
            }),
        placeholderData: (sebelumnya) => sebelumnya,
        enabled: !belumDitugaskan && !lingkup.perluIrisan,
    })

    // Dengan irisan: ambil semua baris kategori ini + id pekerjaan bidang
    // lingkup, saring di frontend, paginasi di frontend.
    const irisanQuery = useQuery({
        queryKey: ['plus-kualitas-data-irisan', issue, tahunAnggaran, q, kunciLingkup],
        queryFn: async () => {
            const [antrian, ...perBidang] = await Promise.all([
                ambilSemuaHalaman((p) =>
                    getDataQualityItems({
                        issue,
                        tahun: tahunAnggaran,
                        search: q.trim() || undefined,
                        page: p,
                        per_page: PER_PAGE_AMBIL_SEMUA,
                    }),
                ),
                ...lingkup.kode.map((kode) =>
                    ambilSemuaHalaman((p) =>
                        api.get<PekerjaanIdResponse>('/pekerjaan', {
                            params: {
                                tahun: tahunAnggaran,
                                bidang: kode,
                                per_page: PER_PAGE_AMBIL_SEMUA,
                                page: p,
                            },
                        }),
                    ),
                ),
            ])
            const idDalamLingkup = new Set(perBidang.flatMap((h) => h.rows.map((r) => r.id)))
            return {
                rows: saringItemKualitasData(antrian.rows, idDalamLingkup),
                terpotong: antrian.terpotong || perBidang.some((h) => h.terpotong),
            }
        },
        placeholderData: (sebelumnya) => sebelumnya,
        enabled: !belumDitugaskan && lingkup.perluIrisan,
    })

    const memuat = lingkup.perluIrisan ? irisanQuery.isLoading : serverQuery.isLoading
    const error = lingkup.perluIrisan ? irisanQuery.error : serverQuery.error
    const isError = lingkup.perluIrisan ? irisanQuery.isError : serverQuery.isError
    const isFetching = lingkup.perluIrisan ? irisanQuery.isFetching : serverQuery.isFetching

    const { rows, total, lastPage, terpotong } = useMemo(() => {
        if (lingkup.perluIrisan) {
            const semua = irisanQuery.data?.rows ?? []
            const halamanTerakhir = Math.max(1, Math.ceil(semua.length / PER_PAGE))
            const halaman = Math.min(page, halamanTerakhir)
            return {
                rows: semua.slice((halaman - 1) * PER_PAGE, halaman * PER_PAGE),
                total: semua.length,
                lastPage: halamanTerakhir,
                terpotong: irisanQuery.data?.terpotong ?? false,
            }
        }
        const meta = serverQuery.data?.meta
        return {
            rows: serverQuery.data?.data ?? [],
            total: meta?.total ?? 0,
            lastPage: meta?.last_page ?? 1,
            terpotong: false,
        }
    }, [lingkup.perluIrisan, irisanQuery.data, serverQuery.data, page])

    const halamanTampil = Math.min(page, lastPage)
    const dari = total === 0 ? 0 : (halamanTampil - 1) * PER_PAGE + 1
    const sampai = Math.min(halamanTampil * PER_PAGE, total)
    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const stats = statsQuery.data

    const ubah = (patch: Partial<PlusKualitasDataSearch>) => {
        const berikut: PlusKualitasDataSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/kualitas-data', search: berikut })
    }

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [
                  {
                      kunci: 'bidang',
                      label: labelBidangPenuh(aktif),
                      onCabut: () => ubah({ bidang: undefined }),
                  },
              ]
            : []),
        ...(q.trim()
            ? [
                  {
                      kunci: 'q',
                      label: `Pencarian “${q.trim()}”`,
                      onCabut: () => {
                          setCariLokal('')
                          ubah({ q: undefined })
                      },
                  },
              ]
            : []),
    ]

    const muatUlang = async () => {
        const hasil = await Promise.allSettled([
            statsQuery.refetch(),
            lingkup.perluIrisan ? irisanQuery.refetch() : serverQuery.refetch(),
        ])
        if (hasil.some((h) => h.status === 'rejected')) toast.error('Gagal memuat ulang Kualitas Data')
        else toast.success('Kualitas Data diperbarui')
    }

    return (
        <PlusShell
            nav='kualitas-data'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Kualitas Data TA {tahunAnggaran}</b>
                    <span>
                        {memuat
                            ? 'memuat antrian…'
                            : `${DATA_QUALITY_ISSUE_LABELS[issue]}: ${angka(total)} paket · ${lingkupLabel}`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Antrian Kualitas Data</h1>
                    <p aria-live='polite'>
                        Pekerjaan bermasalah per kategori pada TA {tahunAnggaran} · {lingkupLabel}.
                        Klik paket untuk membuka detailnya di arumanis+ dan menindaklanjuti.
                    </p>
                    {lingkup.perluIrisan ? (
                        <p className='plus-hint plus-hint-bidang'>
                            Baris disaring ke {lingkupLabel} lewat daftar pekerjaan bidang tersebut;
                            hitungan per kategori di bawah adalah seluruh bidang.
                        </p>
                    ) : null}
                </div>
                <div className='plus-sipd-aksi'>
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => void muatUlang()}
                        disabled={isFetching}
                    >
                        <RefreshCw size={15} aria-hidden='true' /> Muat ulang
                    </button>
                </div>
            </header>

            <section className='plus-card plus-card-daftar' aria-label='Antrian kualitas data'>
                <PlusFilterBar
                    chipAktif={chipAktif}
                    onReset={
                        chipAktif.length > 0
                            ? () => {
                                  setCariLokal('')
                                  void navigate({
                                      to: '/plus/kualitas-data',
                                      search: {
                                          ...(akses.satuBidang && aktif ? { bidang: aktif } : {}),
                                          issue: search.issue,
                                      },
                                  })
                              }
                            : undefined
                    }
                >
                    <div
                        className='plus-filter-chips'
                        role='tablist'
                        aria-label='Kategori masalah kualitas data'
                    >
                        {ISSUE_KUALITAS_DATA.map((key) => (
                            <button
                                key={key}
                                type='button'
                                role='tab'
                                aria-selected={issue === key}
                                className={`plus-chip plus-chip-btn${issue === key ? ' ok' : ''}`}
                                onClick={() => ubah({ issue: key })}
                            >
                                {DATA_QUALITY_ISSUE_LABELS[key]}
                                {stats ? ` · ${angka(stats[key])}` : ''}
                            </button>
                        ))}
                        <BadgeSeluruhBidang tampil={lingkup.perluIrisan} label='Hitungan: seluruh bidang' />
                    </div>
                    <div className='plus-list-bar plus-list-bar-kedua'>
                        <label className='plus-search'>
                            <Search size={15} aria-hidden='true' />
                            <input
                                value={cariLokal}
                                onChange={(e) => setCariLokal(e.target.value)}
                                placeholder='Cari nama paket / kode rekening…'
                                aria-label='Cari paket bermasalah'
                            />
                            {cariLokal ? (
                                <button
                                    type='button'
                                    className='plus-search-clear'
                                    aria-label='Bersihkan pencarian'
                                    onClick={() => setCariLokal('')}
                                >
                                    <X size={15} aria-hidden='true' />
                                </button>
                            ) : null}
                        </label>
                        <span className='plus-filter-label' aria-live='polite'>
                            {memuat
                                ? 'Memuat…'
                                : `${angka(total)} paket ${DATA_QUALITY_ISSUE_LABELS[issue].toLowerCase()} · ${lingkupLabel}`}
                        </span>
                    </div>
                </PlusFilterBar>

                {terpotong ? (
                    <p className='plus-peringatan' role='note'>
                        <TriangleAlert size={15} aria-hidden='true' /> Data yang diambil mencapai batas
                        halaman frontend, jadi daftar tersaring ini mungkin belum lengkap. Persempit
                        pencarian untuk hasil yang pasti lengkap.
                    </p>
                ) : null}

                {memuat ? (
                    <div className='plus-skeleton-list' aria-label='Memuat antrian kualitas data'>
                        {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : isError ? (
                    <PesanErrorPlus
                        error={error}
                        fallback='Gagal memuat antrian kualitas data.'
                        onRetry={() =>
                            void (lingkup.perluIrisan ? irisanQuery.refetch() : serverQuery.refetch())
                        }
                    />
                ) : rows.length === 0 ? (
                    <div className='plus-empty'>
                        <CheckCircle2 size={28} aria-hidden='true' />
                        <p>
                            <b>
                                Tidak ada paket {DATA_QUALITY_ISSUE_LABELS[issue].toLowerCase()} di{' '}
                                {lingkupLabel}
                                {q.trim() ? ` untuk pencarian “${q.trim()}”` : ''}.
                            </b>
                        </p>
                        <p>Kategori ini bersih untuk lingkup tersebut.</p>
                    </div>
                ) : (
                    <>
                        <div className='plus-table-wrap'>
                            <table className='plus-table'>
                                <thead>
                                    <tr>
                                        <th>Paket</th>
                                        <th>Lokasi</th>
                                        <th>Pengawas</th>
                                        <th className='num'>Pagu</th>
                                        <th>
                                            <span className='plus-sr-only'>Aksi</span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.id}>
                                            <td>
                                                <a
                                                    className='plus-row-link'
                                                    href={`/plus/pekerjaan/${row.id}`}
                                                >
                                                    {row.nama_paket}
                                                </a>
                                                <div className='plus-cell-sub'>
                                                    {row.kode_rekening || '—'}
                                                </div>
                                            </td>
                                            <td>
                                                {formatLokasiWilayah(
                                                    row.desa ? { nama_desa: row.desa } : null,
                                                    row.kecamatan
                                                        ? { nama_kecamatan: row.kecamatan }
                                                        : null,
                                                ) || '—'}
                                            </td>
                                            <td>{row.pengawas || '—'}</td>
                                            <td className='num'>{row.pagu ? rupiah(row.pagu) : '—'}</td>
                                            <td className='num'>
                                                <a className='plus-btn plus-btn-kecil' href={`/plus/pekerjaan/${row.id}`}>
                                                    Buka
                                                </a>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className='plus-range' aria-live='polite'>
                            Menampilkan {angka(dari)}–{angka(sampai)} dari {angka(total)} paket
                        </p>
                        {lastPage > 1 ? (
                            <div className='plus-pager'>
                                <button
                                    type='button'
                                    className='plus-btn'
                                    disabled={halamanTampil <= 1}
                                    onClick={() =>
                                        ubah({ page: halamanTampil - 1 > 1 ? halamanTampil - 1 : undefined })
                                    }
                                >
                                    Sebelumnya
                                </button>
                                <span>
                                    Halaman {angka(halamanTampil)} / {angka(lastPage)}
                                </span>
                                <button
                                    type='button'
                                    className='plus-btn'
                                    disabled={halamanTampil >= lastPage}
                                    onClick={() => ubah({ page: halamanTampil + 1 })}
                                >
                                    Berikutnya
                                </button>
                            </div>
                        ) : null}
                    </>
                )}
            </section>
        </PlusShell>
    )
}
