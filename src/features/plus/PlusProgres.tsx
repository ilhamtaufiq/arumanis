import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
    AlertTriangle,
    CheckCircle2,
    FileDown,
    FileText,
    PencilLine,
    TrendingUp,
} from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { isCanceledRekapItem, summarizeGroupMoney } from '@/features/progress/lib/rekap-progress'
import {
    exportRekapProgressExcel,
    exportRekapProgressPdf,
} from '@/features/laporan/lib/laporan-export'
import { PlusShell } from '@/features/plus/plus-shell'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import {
    angka,
    labelBidangPenuh,
    persen,
    persenBertanda,
    rupiah,
    useJudulPlus,
} from '@/features/plus/format'
import { paginasiKlien, ringkasProgres, saringPaket } from '@/features/plus/progres-laporan-bidang'
import type { StatusPaketFilter } from '@/features/plus/progres-laporan-bidang'
import { usePaketBidang } from '@/features/plus/use-paket-bidang'
import { BarPersen, CariPlus, PagerPlus } from '@/features/plus/paket-shared'

export type PlusProgresSearch = {
    bidang?: string
    q?: string
    status?: StatusPaketFilter
    fisik?: 'saja'
    urut?: 'deviasi' | 'fisik' | 'pagu' | 'nama'
    page?: number
}

const PER_HALAMAN = 20

const STATUS_OPSI: { key: StatusPaketFilter; label: string }[] = [
    { key: 'semua', label: 'Semua status' },
    { key: 'active', label: 'Aktif' },
    { key: 'canceled', label: 'Batal' },
]

const URUT_OPSI: { key: NonNullable<PlusProgresSearch['urut']>; label: string }[] = [
    { key: 'deviasi', label: 'Deviasi terburuk' },
    { key: 'fisik', label: 'Fisik terendah' },
    { key: 'pagu', label: 'Pagu terbesar' },
    { key: 'nama', label: 'Nama paket' },
]

/**
 * Input Progres di arumanis+: daftar paket yang bisa diinput progresnya
 * (rekap progres klasik /dashboard/progres) dengan lingkup bidang, lalu
 * editor mingguan per paket di /plus/progres/$id.
 *
 * Lingkup bidang: baris diambil per kode bidang lingkup dari
 * `GET /pekerjaan?bidang=<kode>` (disaring server); user terbatas tidak
 * pernah mengambil paket bidang lain. Ekspor Excel/PDF memakai fungsi
 * laporan klasik atas baris yang sudah tersaring lingkup + filter halaman.
 */
export function PlusProgres({ search }: { search: PlusProgresSearch }) {
    useJudulPlus('arumanis+ — Input Progres')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const status = search.status ?? 'semua'
    const fisikSaja = search.fisik === 'saja'
    const urut = search.urut ?? 'deviasi'
    const page = search.page && search.page > 0 ? search.page : 1
    const [eksporSibuk, setEksporSibuk] = useState<'excel' | 'pdf' | null>(null)

    const ubah = (patch: Partial<PlusProgresSearch>) => {
        const berikut: PlusProgresSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/progres', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/progres',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const paketQuery = usePaketBidang({ tahun: tahunAnggaran, akses, aktif })
    const rows = paketQuery.rows

    const tersaring = useMemo(() => {
        const hasil = saringPaket(rows, { q, status, fisikSaja })
        const nilai = (r: (typeof hasil)[number]) =>
            urut === 'deviasi'
                ? Number(r.deviasi_estimasi_fisik ?? 0)
                : urut === 'fisik'
                  ? Number(r.progress_estimasi_fisik ?? 0)
                  : urut === 'pagu'
                    ? -(Number(r.pagu) || 0)
                    : 0
        return [...hasil].sort((a, b) =>
            urut === 'nama'
                ? a.nama_paket.localeCompare(b.nama_paket)
                : nilai(a) - nilai(b) || a.nama_paket.localeCompare(b.nama_paket),
        )
    }, [rows, q, status, fisikSaja, urut])

    const ringkas = useMemo(() => ringkasProgres(rows), [rows])
    const { tampil, halamanTampil, totalHalaman, dari, sampai } = paginasiKlien(
        tersaring,
        page,
        PER_HALAMAN,
    )
    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const adaFilter = Boolean(
        (aktif && !akses.satuBidang) || q.trim() || status !== 'semua' || fisikSaja,
    )

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    const resetFilter = () =>
        void navigate({
            to: '/plus/progres',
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
        ...(status !== 'semua'
            ? [
                  {
                      kunci: 'status',
                      label: status === 'canceled' ? 'Hanya paket batal' : 'Hanya paket aktif',
                      onCabut: () => ubah({ status: undefined }),
                  },
              ]
            : []),
        ...(fisikSaja
            ? [{ kunci: 'fisik', label: 'Fisik saja', onCabut: () => ubah({ fisik: undefined }) }]
            : []),
    ]

    const ekspor = async (kind: 'excel' | 'pdf') => {
        setEksporSibuk(kind)
        try {
            if (kind === 'pdf') await exportRekapProgressPdf(tersaring, tahunAnggaran)
            else await exportRekapProgressExcel(tersaring, tahunAnggaran)
            toast.success('Rekap progres berhasil diunduh')
        } catch (error) {
            console.error('Ekspor rekap progres gagal:', error)
            toast.error('Gagal mengunduh rekap progres')
        } finally {
            setEksporSibuk(null)
        }
    }

    return (
        <PlusShell
            nav='progres'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Input Progres TA {tahunAnggaran}</b>
                    <span>
                        {paketQuery.isLoading
                            ? 'memuat paket…'
                            : `${angka(ringkas.aktif)} paket aktif · rata-rata fisik ${persen(ringkas.rataFisik, 1)}`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Input Progres</h1>
                    <p aria-live='polite'>
                        Rekap progres estimasi per paket TA {tahunAnggaran} untuk {lingkupLabel}.
                        Pilih paket untuk mengisi progres mingguan (rencana &amp; realisasi per item
                        pekerjaan).
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <button
                        type='button'
                        className='plus-btn'
                        disabled={paketQuery.isLoading || tersaring.length === 0 || eksporSibuk !== null}
                        onClick={() => void ekspor('excel')}
                    >
                        <FileDown size={15} aria-hidden='true' /> Excel
                    </button>
                    <button
                        type='button'
                        className='plus-btn'
                        disabled={paketQuery.isLoading || tersaring.length === 0 || eksporSibuk !== null}
                        onClick={() => void ekspor('pdf')}
                    >
                        <FileText size={15} aria-hidden='true' /> PDF
                    </button>
                </div>
            </header>

            <section className='plus-kpi plus-sipd-kpi' aria-label='Ringkasan progres'>
                <div className='plus-card'>
                    <small>
                        <TrendingUp size={13} aria-hidden='true' /> Rata-rata fisik
                    </small>
                    <div className='plus-val'>
                        {paketQuery.isLoading ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            persen(ringkas.rataFisik, 1)
                        )}
                    </div>
                    <div className='plus-sub'>{angka(ringkas.aktif)} paket aktif · {lingkupLabel}</div>
                </div>
                <div className='plus-card'>
                    <small>
                        <AlertTriangle size={13} aria-hidden='true' /> Tertinggal
                    </small>
                    <div className='plus-val'>
                        {paketQuery.isLoading ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            angka(ringkas.tertinggal)
                        )}
                    </div>
                    <div className='plus-sub'>deviasi fisik estimasi di bawah rencana</div>
                </div>
                <div className='plus-card'>
                    <small>
                        <CheckCircle2 size={13} aria-hidden='true' /> Selesai
                    </small>
                    <div className='plus-val'>
                        {paketQuery.isLoading ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            angka(ringkas.selesai)
                        )}
                    </div>
                    <div className='plus-sub'>
                        fisik 100% · {angka(ringkas.belumProgres)} paket belum ada progres
                    </div>
                </div>
            </section>

            <section className='plus-card plus-card-daftar' aria-label='Daftar paket progres'>
                <PlusFilterBar chipAktif={chipAktif} onReset={adaFilter ? resetFilter : undefined}>
                    <div className='plus-list-bar'>
                        <CariPlus
                            nilai={q}
                            onCommit={(baru) => ubah({ q: baru || undefined })}
                            label='Cari paket progres'
                            placeholder='Cari paket, kecamatan, desa, sub kegiatan…'
                        />
                        <label className='plus-filter-label'>
                            Urutkan
                            <select
                                className='plus-sipd-select'
                                value={urut}
                                onChange={(e) =>
                                    ubah({ urut: e.target.value as PlusProgresSearch['urut'] })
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
                    <div className='plus-filter-chips plus-list-bar-kedua' aria-label='Filter status paket'>
                        {STATUS_OPSI.map((o) => (
                            <button
                                key={o.key}
                                type='button'
                                className={`plus-chip plus-chip-btn${status === o.key ? ' ok' : ''}`}
                                aria-pressed={status === o.key}
                                onClick={() =>
                                    ubah({ status: o.key === 'semua' ? undefined : o.key })
                                }
                            >
                                {o.label}
                            </button>
                        ))}
                        <button
                            type='button'
                            className={`plus-chip plus-chip-btn${fisikSaja ? ' ok' : ''}`}
                            aria-pressed={fisikSaja}
                            onClick={() => ubah({ fisik: fisikSaja ? undefined : 'saja' })}
                        >
                            Fisik saja
                        </button>
                    </div>
                </PlusFilterBar>

                {paketQuery.isLoading ? (
                    <div className='plus-skeleton-list' aria-label='Memuat daftar paket progres'>
                        {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : paketQuery.isError ? (
                    <PesanErrorPlus
                        error={paketQuery.error}
                        fallback='Daftar paket progres gagal dimuat.'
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
                                        <th>Fisik estimasi</th>
                                        <th className='num'>Deviasi</th>
                                        <th>Keuangan</th>
                                        <th className='num'>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tampil.map((row) => {
                                        const { totalKontrak, kontrakCount } =
                                            summarizeGroupMoney([row])
                                        const deviasi = row.deviasi_estimasi_fisik
                                        return (
                                            <tr key={row.id}>
                                                <td>
                                                    <a
                                                        className='plus-row-link'
                                                        href={`/plus/pekerjaan/${row.id}`}
                                                    >
                                                        {row.nama_paket}
                                                    </a>
                                                    {isCanceledRekapItem(row) ? (
                                                        <span className='plus-chip warn plus-chip-inline'>
                                                            Dibatalkan
                                                        </span>
                                                    ) : null}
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
                                                    {kontrakCount > 0 ? rupiah(totalKontrak) : '—'}
                                                </td>
                                                <td>
                                                    <BarPersen
                                                        nilai={row.progress_estimasi_fisik}
                                                        label='Fisik estimasi'
                                                    />
                                                </td>
                                                <td className='num'>
                                                    {typeof deviasi === 'number' ? (
                                                        <span
                                                            className={
                                                                deviasi < -5
                                                                    ? 'plus-deviasi-buruk'
                                                                    : undefined
                                                            }
                                                        >
                                                            {persenBertanda(deviasi)}
                                                        </span>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td>
                                                    <BarPersen
                                                        nilai={row.progress_estimasi_keuangan}
                                                        label='Realisasi keuangan'
                                                        varian='keuangan'
                                                    />
                                                </td>
                                                <td className='num'>
                                                    <a
                                                        className='plus-btn plus-btn-primary plus-btn-kecil'
                                                        href={`/plus/progres/${row.id}`}
                                                    >
                                                        <PencilLine size={14} aria-hidden='true' />{' '}
                                                        Input
                                                    </a>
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
        </PlusShell>
    )
}
