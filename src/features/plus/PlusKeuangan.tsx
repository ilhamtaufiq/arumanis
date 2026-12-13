import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
    AlertTriangle,
    Banknote,
    FileDown,
    FileText,
    Scale,
    Upload,
    Wallet,
} from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang, saringBidangDiizinkan } from '@/lib/user-bidang'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAuthStore } from '@/stores/auth-stores'
import { getDashboardStats } from '@/features/dashboard/api/dashboard'
import { summarizeGroupMoney } from '@/features/progress/lib/rekap-progress'
import {
    exportSubKegiatanExcel,
    exportSubKegiatanPdf,
} from '@/features/laporan/lib/laporan-export'
import { getPlusRingkasan } from '@/features/plus/api'
import { PlusShell } from '@/features/plus/plus-shell'
import { BadgeSeluruhBidang } from '@/features/plus/PlusSide'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import {
    angka,
    kodeBidangTampil,
    labelBidangPenuh,
    namaBidangTampil,
    persen,
    rupiah,
    useJudulPlus,
} from '@/features/plus/format'
import {
    paginasiKlien,
    ringkasKeuangan,
    saringPaket,
    statusSerapanPaket,
} from '@/features/plus/progres-laporan-bidang'
import type { StatusSerapan } from '@/features/plus/progres-laporan-bidang'
import { usePaketBidang } from '@/features/plus/use-paket-bidang'
import { BarPersen, CariPlus, PagerPlus } from '@/features/plus/paket-shared'

export type PlusKeuanganSearch = {
    bidang?: string
    q?: string
    serapan?: StatusSerapan
    urut?: 'sp2d' | 'selisih' | 'pagu' | 'nama'
    page?: number
}

const PER_HALAMAN = 20

const SERAPAN_OPSI: { key: StatusSerapan | 'semua'; label: string }[] = [
    { key: 'semua', label: 'Semua serapan' },
    { key: 'belum', label: 'Belum ada SP2D' },
    { key: 'berjalan', label: 'SP2D berjalan' },
    { key: 'lunas', label: 'SP2D lunas' },
    { key: 'tanpa-kontrak', label: 'Tanpa kontrak' },
]

const LABEL_SERAPAN: Record<StatusSerapan, string> = {
    'tanpa-kontrak': 'Tanpa kontrak',
    belum: 'Belum SP2D',
    berjalan: 'Berjalan',
    lunas: 'Lunas',
}

const KELAS_SERAPAN: Record<StatusSerapan, string> = {
    'tanpa-kontrak': 'plus-chip muted',
    belum: 'plus-chip warn',
    berjalan: 'plus-chip',
    lunas: 'plus-chip ok',
}

const URUT_OPSI: { key: NonNullable<PlusKeuanganSearch['urut']>; label: string }[] = [
    { key: 'sp2d', label: 'SP2D terbesar' },
    { key: 'selisih', label: 'Keuangan − fisik terbesar' },
    { key: 'pagu', label: 'Pagu terbesar' },
    { key: 'nama', label: 'Nama paket' },
]

/**
 * Realisasi SP2D + Fisik dan Keuangan di arumanis+ (satu halaman gabungan:
 * keduanya membaca baris paket yang sama — SP2D kumulatif per paket dari
 * `progress_estimasi_keuangan_nilai`, fisik estimasi, nilai kontrak).
 *
 * Lingkup bidang: rincian per paket + agregatnya diambil per kode bidang
 * lingkup (disaring server). Realisasi per sub kegiatan dari
 * `/dashboard/stats` tidak punya dimensi bidang dan di klasik hanya untuk
 * admin/manager — di sini gerbang peran yang sama + badge "Seluruh bidang"
 * bila lingkup halaman bukan seluruh bidang.
 *
 * Alat unggah & pencocokan Excel SP2D klasik (/sp2d-realisasi, termasuk
 * terapkan pencairan) tidak dibawa: itu alur tulis ke kontrak yang katalog
 * pencocokannya seluruh pekerjaan; menunggu penegakan bidang server-side.
 * Tautannya tetap disediakan untuk admin/manager.
 */
export function PlusKeuangan({ search }: { search: PlusKeuanganSearch }) {
    useJudulPlus('arumanis+ — SP2D & Keuangan')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const user = useAuthStore((s) => s.auth.user)
    const adminManager =
        user?.roles?.some((role) => role === 'admin' || role === 'manager') ?? false
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const serapan = search.serapan
    const urut = search.urut ?? 'sp2d'
    const page = search.page && search.page > 0 ? search.page : 1
    const [eksporSibuk, setEksporSibuk] = useState<'excel' | 'pdf' | null>(null)

    const ubah = (patch: Partial<PlusKeuanganSearch>) => {
        const berikut: PlusKeuanganSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/keuangan', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/keuangan',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const paketQuery = usePaketBidang({ tahun: tahunAnggaran, akses, aktif })
    const rows = paketQuery.rows

    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
        enabled: !belumDitugaskan,
    })
    const bidangTampil = useMemo(() => {
        const semua = saringBidangDiizinkan(ringkasQuery.data?.bidang ?? [], akses)
        return aktif ? semua.filter((b) => b.kode.toUpperCase() === aktif) : semua
    }, [ringkasQuery.data, akses, aktif])

    const statsQuery = useQuery({
        queryKey: ['dashboard-stats', tahunAnggaran],
        queryFn: () => getDashboardStats(tahunAnggaran),
        enabled: adminManager && !belumDitugaskan,
        staleTime: 60_000,
    })
    const subKegiatan = statsQuery.data?.subKegiatanStats ?? []
    const statsSeluruhBidang = akses.mode !== 'semua' || Boolean(aktif)

    const tersaring = useMemo(() => {
        const aktifRows = saringPaket(rows, { q, status: 'active' })
        const hasil = serapan
            ? aktifRows.filter((r) => statusSerapanPaket(r) === serapan)
            : aktifRows
        const nilai = (r: (typeof hasil)[number]) =>
            urut === 'sp2d'
                ? -Number(r.progress_estimasi_keuangan_nilai ?? 0)
                : urut === 'selisih'
                  ? -(
                        Number(r.progress_estimasi_keuangan ?? 0) -
                        Number(r.progress_estimasi_fisik ?? 0)
                    )
                  : urut === 'pagu'
                    ? -(Number(r.pagu) || 0)
                    : 0
        return [...hasil].sort((a, b) =>
            urut === 'nama'
                ? a.nama_paket.localeCompare(b.nama_paket)
                : nilai(a) - nilai(b) || a.nama_paket.localeCompare(b.nama_paket),
        )
    }, [rows, q, serapan, urut])

    const ringkas = useMemo(() => ringkasKeuangan(rows), [rows])
    const { tampil, halamanTampil, totalHalaman, dari, sampai } = paginasiKlien(
        tersaring,
        page,
        PER_HALAMAN,
    )
    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const adaFilter = Boolean((aktif && !akses.satuBidang) || q.trim() || serapan)

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    const resetFilter = () =>
        void navigate({
            to: '/plus/keuangan',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })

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
            ? [{ kunci: 'q', label: `Pencarian “${q.trim()}”`, onCabut: () => ubah({ q: undefined }) }]
            : []),
        ...(serapan
            ? [
                  {
                      kunci: 'serapan',
                      label: LABEL_SERAPAN[serapan],
                      onCabut: () => ubah({ serapan: undefined }),
                  },
              ]
            : []),
    ]

    const eksporSub = async (kind: 'excel' | 'pdf') => {
        if (!statsQuery.data) return
        setEksporSibuk(kind)
        try {
            if (kind === 'pdf') await exportSubKegiatanPdf(statsQuery.data, tahunAnggaran)
            else await exportSubKegiatanExcel(statsQuery.data, tahunAnggaran)
            toast.success('Realisasi per sub kegiatan berhasil diunduh')
        } catch (error) {
            console.error('Ekspor sub kegiatan gagal:', error)
            toast.error('Gagal mengunduh realisasi per sub kegiatan')
        } finally {
            setEksporSibuk(null)
        }
    }

    return (
        <PlusShell
            nav='keuangan'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>SP2D &amp; Keuangan TA {tahunAnggaran}</b>
                    <span>
                        {paketQuery.isLoading
                            ? 'memuat realisasi…'
                            : `SP2D ${rupiah(ringkas.totalSp2d)} · serapan ${
                                  ringkas.persenSerapan === null
                                      ? '—'
                                      : persen(ringkas.persenSerapan, 1)
                              } dari kontrak`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>SP2D &amp; Fisik-Keuangan</h1>
                    <p aria-live='polite'>
                        Realisasi SP2D per paket dan perbandingan fisik vs keuangan TA{' '}
                        {tahunAnggaran} untuk {lingkupLabel}. Paket batal tidak dihitung.
                    </p>
                </div>
                {adminManager ? (
                    <div className='plus-sipd-aksi'>
                        <a className='plus-btn' href='/sp2d-realisasi'>
                            <Upload size={15} aria-hidden='true' /> Unggah &amp; cocokkan SP2D
                            (klasik)
                        </a>
                    </div>
                ) : null}
            </header>

            <section className='plus-kpi plus-sipd-kpi' aria-label='Ringkasan keuangan'>
                <div className='plus-card'>
                    <small>
                        <Wallet size={13} aria-hidden='true' /> Pagu paket aktif
                    </small>
                    <div className='plus-val'>
                        {paketQuery.isLoading ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            rupiah(ringkas.totalPagu)
                        )}
                    </div>
                    <div className='plus-sub'>
                        {angka(ringkas.aktif)} paket aktif · {lingkupLabel}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>
                        <Banknote size={13} aria-hidden='true' /> Realisasi SP2D
                    </small>
                    <div className='plus-val'>
                        {paketQuery.isLoading ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            rupiah(ringkas.totalSp2d)
                        )}
                    </div>
                    <div className='plus-sub'>
                        {ringkas.persenSerapan === null
                            ? 'belum ada nilai kontrak pembanding'
                            : `${persen(ringkas.persenSerapan, 1)} dari nilai kontrak ${rupiah(ringkas.totalKontrak)}`}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>
                        <Scale size={13} aria-hidden='true' /> Fisik vs keuangan
                    </small>
                    <div className='plus-val'>
                        {paketQuery.isLoading ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            persen(ringkas.rataFisik, 1)
                        )}
                    </div>
                    <div className='plus-sub'>
                        rata-rata fisik · {angka(ringkas.keuanganMelebihiFisik)} paket keuangan
                        melampaui fisik
                    </div>
                </div>
                <div className='plus-card'>
                    <small>
                        <AlertTriangle size={13} aria-hidden='true' /> Belum ada SP2D
                    </small>
                    <div className='plus-val'>
                        {paketQuery.isLoading ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            angka(ringkas.belumSerapan)
                        )}
                    </div>
                    <div className='plus-sub'>paket berkontrak tanpa realisasi SP2D</div>
                </div>
            </section>

            {bidangTampil.length > 0 ? (
                <section className='plus-card' aria-label='Realisasi per bidang'>
                    <h2>Realisasi per bidang</h2>
                    <div className='plus-table-wrap'>
                        <table className='plus-table'>
                            <thead>
                                <tr>
                                    <th>Bidang</th>
                                    <th className='num'>Paket</th>
                                    <th className='num'>Pagu</th>
                                    <th className='num'>SP2D</th>
                                    <th className='num'>% Keuangan</th>
                                    <th className='num'>Fisik</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bidangTampil.map((b) => (
                                    <tr key={b.kode}>
                                        <td>
                                            <b>{kodeBidangTampil(b.kode)}</b>{' '}
                                            <span className='plus-cell-sub'>
                                                {namaBidangTampil(b.kode, b.nama)}
                                            </span>
                                        </td>
                                        <td className='num'>{angka(b.paket)}</td>
                                        <td className='num'>{rupiah(b.pagu)}</td>
                                        <td className='num'>{rupiah(b.sp2d)}</td>
                                        <td className='num'>{persen(b.persen_keuangan, 1)}</td>
                                        <td className='num'>{persen(b.progres_fisik, 1)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            ) : null}

            <section className='plus-card plus-card-daftar' aria-label='Rincian SP2D per paket'>
                <h2>Rincian SP2D per paket</h2>
                <PlusFilterBar chipAktif={chipAktif} onReset={adaFilter ? resetFilter : undefined}>
                    <div className='plus-list-bar'>
                        <CariPlus
                            nilai={q}
                            onCommit={(baru) => ubah({ q: baru || undefined })}
                            label='Cari paket SP2D'
                            placeholder='Cari paket, kecamatan, desa, sub kegiatan…'
                        />
                        <label className='plus-filter-label'>
                            Urutkan
                            <select
                                className='plus-sipd-select'
                                value={urut}
                                onChange={(e) =>
                                    ubah({ urut: e.target.value as PlusKeuanganSearch['urut'] })
                                }
                            >
                                {URUT_OPSI.map((o) => (
                                    <option key={o.key} value={o.key}>
                                        {o.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                    <div
                        className='plus-filter-chips plus-list-bar-kedua'
                        aria-label='Filter status serapan'
                    >
                        {SERAPAN_OPSI.map((o) => (
                            <button
                                key={o.key}
                                type='button'
                                className={`plus-chip plus-chip-btn${(serapan ?? 'semua') === o.key ? ' ok' : ''}`}
                                aria-pressed={(serapan ?? 'semua') === o.key}
                                onClick={() =>
                                    ubah({
                                        serapan: o.key === 'semua' ? undefined : o.key,
                                    })
                                }
                            >
                                {o.label}
                            </button>
                        ))}
                    </div>
                </PlusFilterBar>

                {paketQuery.isLoading ? (
                    <div className='plus-skeleton-list' aria-label='Memuat rincian SP2D'>
                        {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : paketQuery.isError ? (
                    <PesanErrorPlus
                        error={paketQuery.error}
                        fallback='Rincian SP2D gagal dimuat.'
                        onRetry={() => void paketQuery.refetch()}
                    />
                ) : tersaring.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            {rows.length === 0
                                ? `Belum ada paket ${lingkupLabel} pada TA ${tahunAnggaran}.`
                                : 'Tidak ada paket yang cocok dengan filter ini.'}
                        </p>
                        {adaFilter ? (
                            <button type='button' className='plus-btn' onClick={resetFilter}>
                                Reset semua filter
                            </button>
                        ) : null}
                    </div>
                ) : (
                    <>
                        <div className='plus-table-wrap'>
                            <table className='plus-table plus-table-paket'>
                                <thead>
                                    <tr>
                                        <th>Paket</th>
                                        <th className='num'>Pagu</th>
                                        <th className='num'>Nilai kontrak</th>
                                        <th className='num'>SP2D</th>
                                        <th>Keuangan</th>
                                        <th>Fisik</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tampil.map((row) => {
                                        const { totalKontrak, kontrakCount } =
                                            summarizeGroupMoney([row])
                                        const kontrakId = row.kontrak?.[0]?.id
                                        const status = statusSerapanPaket(row)
                                        const selisih =
                                            Number(row.progress_estimasi_keuangan ?? 0) -
                                            Number(row.progress_estimasi_fisik ?? 0)
                                        return (
                                            <tr key={row.id}>
                                                <td>
                                                    <a
                                                        className='plus-row-link'
                                                        href={`/plus/pekerjaan/${row.id}`}
                                                    >
                                                        {row.nama_paket}
                                                    </a>
                                                    <div className='plus-cell-sub'>
                                                        {row.kecamatan?.nama_kecamatan || '—'} ·{' '}
                                                        {row.desa?.nama_desa || '—'}
                                                        {row.kegiatan?.nama_sub_kegiatan
                                                            ? ` · ${row.kegiatan.nama_sub_kegiatan}`
                                                            : ''}
                                                    </div>
                                                </td>
                                                <td className='num'>{rupiah(row.pagu ?? 0)}</td>
                                                <td className='num'>
                                                    {kontrakCount > 0 ? (
                                                        kontrakId ? (
                                                            <a
                                                                className='plus-row-link'
                                                                href={`/plus/kontrak/${kontrakId}`}
                                                            >
                                                                {rupiah(totalKontrak)}
                                                            </a>
                                                        ) : (
                                                            rupiah(totalKontrak)
                                                        )
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td className='num'>
                                                    {rupiah(
                                                        row.progress_estimasi_keuangan_nilai ?? 0,
                                                    )}
                                                </td>
                                                <td>
                                                    <BarPersen
                                                        nilai={row.progress_estimasi_keuangan}
                                                        label='Realisasi keuangan'
                                                        varian='keuangan'
                                                    />
                                                </td>
                                                <td>
                                                    <BarPersen
                                                        nilai={row.progress_estimasi_fisik}
                                                        label='Fisik estimasi'
                                                    />
                                                    {selisih > 0 ? (
                                                        <div className='plus-cell-sub plus-selisih-warn'>
                                                            keuangan +{persen(selisih, 1)} di atas
                                                            fisik
                                                        </div>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    <span className={KELAS_SERAPAN[status]}>
                                                        {LABEL_SERAPAN[status]}
                                                    </span>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <PagerPlus
                            halaman={halamanTampil}
                            totalHalaman={totalHalaman}
                            dari={dari}
                            sampai={sampai}
                            total={tersaring.length}
                            satuan='paket'
                            onHalaman={(p) => ubah({ page: p === 1 ? undefined : p })}
                        />
                    </>
                )}
            </section>

            <section className='plus-card' aria-label='Realisasi per sub kegiatan'>
                <h2>
                    Realisasi per sub kegiatan
                    <BadgeSeluruhBidang tampil={adminManager && statsSeluruhBidang} />
                </h2>
                {!adminManager ? (
                    <p className='plus-hint'>
                        Bagian ini sama dengan halaman Fisik dan Keuangan klasik: hanya untuk admin
                        &amp; manager. Rincian per paket bidang Anda ada di tabel di atas.
                    </p>
                ) : statsQuery.isLoading ? (
                    <div className='plus-skeleton-list' aria-label='Memuat realisasi sub kegiatan'>
                        {Array.from({ length: 3 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : statsQuery.isError ? (
                    <PesanErrorPlus
                        error={statsQuery.error}
                        fallback='Realisasi per sub kegiatan gagal dimuat.'
                        onRetry={() => void statsQuery.refetch()}
                    />
                ) : subKegiatan.length === 0 ? (
                    <div className='plus-empty'>
                        <p>Belum ada realisasi per sub kegiatan pada TA {tahunAnggaran}.</p>
                    </div>
                ) : (
                    <>
                        {statsSeluruhBidang ? (
                            <p className='plus-hint plus-hint-bidang'>
                                Endpoint statistik belum menyediakan rincian per bidang, jadi tabel
                                ini gabungan seluruh bidang, bukan hanya {lingkupLabel}.
                            </p>
                        ) : null}
                        <div className='plus-table-wrap'>
                            <table className='plus-table plus-table-paket'>
                                <thead>
                                    <tr>
                                        <th>Sub kegiatan</th>
                                        <th className='num'>Paket</th>
                                        <th className='num'>Pagu</th>
                                        <th className='num'>Kontrak</th>
                                        <th className='num'>SP2D</th>
                                        <th className='num'>Serapan</th>
                                        <th className='num'>Fisik</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {subKegiatan.map((item) => {
                                        const pagu = item.paguM * 1_000_000
                                        const basis =
                                            item.kontrakTotal > 0 ? item.kontrakTotal : pagu
                                        return (
                                            <tr key={item.name}>
                                                <td>{item.name}</td>
                                                <td className='num'>{angka(item.count)}</td>
                                                <td className='num'>{rupiah(pagu)}</td>
                                                <td className='num'>
                                                    {item.kontrakTotal > 0
                                                        ? rupiah(item.kontrakTotal)
                                                        : '—'}
                                                </td>
                                                <td className='num'>{rupiah(item.sp2dTotal)}</td>
                                                <td className='num'>
                                                    {basis > 0
                                                        ? persen((item.sp2dTotal / basis) * 100, 1)
                                                        : '—'}
                                                </td>
                                                <td className='num'>
                                                    {item.hasProgress
                                                        ? persen(item.progress, 1)
                                                        : '—'}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className='plus-sipd-aksi'>
                            <button
                                type='button'
                                className='plus-btn'
                                disabled={eksporSibuk !== null}
                                onClick={() => void eksporSub('excel')}
                            >
                                <FileDown size={15} aria-hidden='true' /> Excel sub kegiatan
                            </button>
                            <button
                                type='button'
                                className='plus-btn'
                                disabled={eksporSibuk !== null}
                                onClick={() => void eksporSub('pdf')}
                            >
                                <FileText size={15} aria-hidden='true' /> PDF sub kegiatan
                            </button>
                        </div>
                    </>
                )}
            </section>
        </PlusShell>
    )
}
