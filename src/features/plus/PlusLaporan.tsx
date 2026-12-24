import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
    CalendarClock,
    ClipboardCheck,
    Download,
    FileSpreadsheet,
    Loader2,
    Printer,
} from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang, saringBidangDiizinkan } from '@/lib/user-bidang'
import { DISCLAIMER_LAPORAN } from '@/lib/disclaimer-laporan'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAuthStore } from '@/stores/auth-stores'
import { getDashboardStats } from '@/features/dashboard/api/dashboard'
import { getMasaPemeliharaan } from '@/features/laporan/api/masa-pemeliharaan'
import {
    exportChecklistPekerjaan,
    exportMasaPemeliharaanExcel,
    exportMasaPemeliharaanPdf,
    exportPaketPekerjaanExcel,
    exportPaketPekerjaanPdf,
    exportPostPekerjaan,
    exportProgramExcel,
    exportProgramPdf,
    exportRekapProgressExcel,
    exportRekapProgressPdf,
    exportSubKegiatanExcel,
    exportSubKegiatanPdf,
} from '@/features/laporan/lib/laporan-export'
import { summarizeGroupMoney } from '@/features/progress/lib/rekap-progress'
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
    tanggalSingkat,
    useJudulPlus,
} from '@/features/plus/format'
import {
    ringkasKeuangan,
    ringkasProgres,
    saringBelumBastp,
    saringMasaPemeliharaan,
} from '@/features/plus/progres-laporan-bidang'
import { usePaketBidang } from '@/features/plus/use-paket-bidang'

export type PlusLaporanSearch = {
    bidang?: string
    tahun?: string
}

/**
 * Laporan & Rekap di arumanis+: rekap per bidang + pusat unduhan laporan
 * klasik (/laporan) + cetak A4.
 *
 * Lingkup bidang per jenis laporan:
 * - Rekap per bidang, KPI, tabel cetak, ekspor Rekap Progress, dan ekspor
 *   Masa Pemeliharaan: tersaring lingkup bidang halaman (baris paket diambil
 *   per kode bidang; masa pemeliharaan disaring irisan id paket lingkup).
 * - Fisik-Keuangan/Paket/Program per sub kegiatan (`/dashboard/stats`) dan
 *   ekspor Checklist/Post dari server: tanpa dimensi bidang → badge
 *   "Seluruh bidang" bila lingkup bukan seluruh bidang.
 * - Unduhan tetap khusus admin & manager seperti klasik; rekap + cetak bisa
 *   dilihat semua user bidang.
 * - Poster Capaian klasik tidak dibawa (capaian SPM air minum/sanitasi,
 *   di luar paket ini). Pantau masa pemeliharaan penuh tetap halaman klasik.
 */
export function PlusLaporan({ search }: { search: PlusLaporanSearch }) {
    useJudulPlus('arumanis+ — Laporan & Rekap')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const user = useAuthStore((s) => s.auth.user)
    const adminManager =
        user?.roles?.some((role) => role === 'admin' || role === 'manager') ?? false
    const tahun = /^\d{4}$/.test(search.tahun ?? '') ? (search.tahun as string) : tahunAnggaran
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const [sibuk, setSibuk] = useState<string | null>(null)

    const ubah = (patch: Partial<PlusLaporanSearch>) =>
        void navigate({ to: '/plus/laporan', search: { ...search, ...patch } })

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/laporan',
            search: { ...search, bidang: aktif ?? undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const paketQuery = usePaketBidang({ tahun, akses, aktif })
    const rows = paketQuery.rows
    const idLingkup = useMemo(
        () =>
            akses.mode === 'semua' && !aktif
                ? null
                : new Set(rows.map((r) => r.id)),
        [akses.mode, aktif, rows],
    )

    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahun],
        queryFn: () => getPlusRingkasan(tahun),
        staleTime: 60_000,
        enabled: !belumDitugaskan,
    })
    const bidangTampil = useMemo(() => {
        const semua = saringBidangDiizinkan(ringkasQuery.data?.bidang ?? [], akses)
        return aktif ? semua.filter((b) => b.kode.toUpperCase() === aktif) : semua
    }, [ringkasQuery.data, akses, aktif])
    const totalBidang = useMemo(
        () =>
            bidangTampil.reduce(
                (acc, b) => ({
                    paket: acc.paket + b.paket,
                    berkontrak: acc.berkontrak + b.berkontrak,
                    pagu: acc.pagu + b.pagu,
                    sp2d: acc.sp2d + b.sp2d,
                }),
                { paket: 0, berkontrak: 0, pagu: 0, sp2d: 0 },
            ),
        [bidangTampil],
    )

    const statsQuery = useQuery({
        queryKey: ['dashboard-stats', tahun],
        queryFn: () => getDashboardStats(tahun),
        enabled: adminManager && !belumDitugaskan,
        staleTime: 60_000,
    })
    const masaQuery = useQuery({
        queryKey: ['plus-masa-pemeliharaan', tahun],
        queryFn: () => getMasaPemeliharaan(tahun),
        enabled: adminManager && !belumDitugaskan,
        staleTime: 60_000,
    })
    const masaTersaring = useMemo(
        () => saringMasaPemeliharaan(masaQuery.data?.data ?? [], idLingkup),
        [masaQuery.data, idLingkup],
    )
    const belumBastpTersaring = useMemo(
        () => saringBelumBastp(masaQuery.data?.belum_bastp ?? [], idLingkup),
        [masaQuery.data, idLingkup],
    )

    const progres = useMemo(() => ringkasProgres(rows), [rows])
    const keuangan = useMemo(() => ringkasKeuangan(rows), [rows])
    const paketAktif = useMemo(
        () => rows.filter((r) => r.status !== 'canceled'),
        [rows],
    )
    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const statsSeluruhBidang = akses.mode !== 'semua' || Boolean(aktif)
    const tahunOpsi = useMemo(() => {
        const dasar = Number(tahunAnggaran) || new Date().getFullYear()
        return [dasar + 1, dasar, dasar - 1, dasar - 2].map(String)
    }, [tahunAnggaran])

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
        ...(tahun !== tahunAnggaran
            ? [
                  {
                      kunci: 'tahun',
                      label: `TA ${tahun}`,
                      onCabut: () => ubah({ tahun: undefined }),
                  },
              ]
            : []),
    ]

    const jalankan = async (kunci: string, fn: () => Promise<void>) => {
        setSibuk(kunci)
        try {
            await fn()
            toast.success('Laporan berhasil diunduh')
        } catch (error) {
            console.error('Ekspor laporan gagal:', error)
            toast.error('Gagal mengunduh laporan')
        } finally {
            setSibuk(null)
        }
    }

    const stats = statsQuery.data
    const tombolUnduh = (
        kunci: string,
        label: string,
        fn: () => Promise<void>,
        nonaktif = false,
    ) => (
        <button
            type='button'
            className='plus-btn plus-btn-kecil'
            disabled={nonaktif || sibuk !== null}
            onClick={() => void jalankan(kunci, fn)}
        >
            {sibuk === kunci ? (
                <Loader2 size={14} aria-hidden='true' className='plus-putar' />
            ) : (
                <Download size={14} aria-hidden='true' />
            )}{' '}
            {label}
        </button>
    )

    const kartuUnduhan: {
        kunci: string
        judul: string
        deskripsi: string
        seluruhBidang: boolean
        aksi: React.ReactNode
        catatan: string
    }[] = [
        {
            kunci: 'rekap',
            judul: 'Rekap Progress',
            deskripsi: `Semua paket aktif ${lingkupLabel} + progres fisik/keuangan estimasi.`,
            seluruhBidang: false,
            aksi: (
                <>
                    {tombolUnduh(
                        'rekap-excel',
                        'Excel',
                        () => exportRekapProgressExcel(paketAktif, tahun),
                        paketQuery.isLoading || paketAktif.length === 0,
                    )}
                    {tombolUnduh(
                        'rekap-pdf',
                        'PDF',
                        () => exportRekapProgressPdf(paketAktif, tahun),
                        paketQuery.isLoading || paketAktif.length === 0,
                    )}
                    <a
                        className='plus-btn plus-btn-kecil'
                        href={aktif ? `/plus/progres?bidang=${aktif}` : '/plus/progres'}
                    >
                        Halaman progres
                    </a>
                </>
            ),
            catatan: 'PDF berkop + Excel langsung · tersaring bidang halaman ini',
        },
        {
            kunci: 'keuangan',
            judul: 'Fisik dan Keuangan',
            deskripsi: 'Realisasi SP2D vs kontrak per sub kegiatan + pagu dan progres fisik.',
            seluruhBidang: statsSeluruhBidang,
            aksi: (
                <>
                    {tombolUnduh(
                        'keuangan-excel',
                        'Excel',
                        () => exportSubKegiatanExcel(stats!, tahun),
                        !stats,
                    )}
                    {tombolUnduh(
                        'keuangan-pdf',
                        'PDF',
                        () => exportSubKegiatanPdf(stats!, tahun),
                        !stats,
                    )}
                    <a
                        className='plus-btn plus-btn-kecil'
                        href={aktif ? `/plus/keuangan?bidang=${aktif}` : '/plus/keuangan'}
                    >
                        Halaman SP2D
                    </a>
                </>
            ),
            catatan: `Sumber: /dashboard/stats TA ${tahun}`,
        },
        {
            kunci: 'paket',
            judul: 'Paket Pekerjaan',
            deskripsi: 'Per sub kegiatan: paket, batal, belum kontrak, pagu, kontrak, realisasi, sisa.',
            seluruhBidang: statsSeluruhBidang,
            aksi: (
                <>
                    {tombolUnduh(
                        'paket-excel',
                        'Excel',
                        () => exportPaketPekerjaanExcel(stats!, tahun),
                        !stats,
                    )}
                    {tombolUnduh(
                        'paket-pdf',
                        'PDF',
                        () => exportPaketPekerjaanPdf(stats!, tahun),
                        !stats,
                    )}
                </>
            ),
            catatan: 'Sisa kontrak = kontrak − SP2D · sisa pagu = pagu − kontrak',
        },
        {
            kunci: 'masa',
            judul: 'Masa Pemeliharaan',
            deskripsi:
                'Akhir masa dari tanggal BASTP setiap paket, dihitung dengan masa dari pengaturan kontrak.',
            seluruhBidang: false,
            aksi: (
                <>
                    {tombolUnduh(
                        'masa-excel',
                        'Excel',
                        () =>
                            exportMasaPemeliharaanExcel(
                                masaTersaring,
                                masaQuery.data?.masa_pemeliharaan_hari ?? 0,
                            ),
                        masaQuery.isLoading,
                    )}
                    {tombolUnduh(
                        'masa-pdf',
                        'PDF',
                        () =>
                            exportMasaPemeliharaanPdf(
                                masaTersaring,
                                masaQuery.data?.masa_pemeliharaan_hari ?? 0,
                            ),
                        masaQuery.isLoading,
                    )}
                    <a className='plus-btn plus-btn-kecil' href='/laporan/masa-pemeliharaan'>
                        Pantau (klasik)
                    </a>
                </>
            ),
            catatan: masaQuery.isLoading
                ? 'memuat masa pemeliharaan…'
                : `${angka(masaTersaring.length)} kontrak ber-BASTP · ${angka(belumBastpTersaring.length)} paket belum BASTP (${lingkupLabel})`,
        },
        {
            kunci: 'program',
            judul: 'Program',
            deskripsi: 'Ringkasan kegiatan, output, dan penerima manfaat.',
            seluruhBidang: statsSeluruhBidang,
            aksi: (
                <>
                    {tombolUnduh(
                        'program-excel',
                        'Excel',
                        () => exportProgramExcel(stats!, tahun),
                        !stats,
                    )}
                    {tombolUnduh(
                        'program-pdf',
                        'PDF',
                        () => exportProgramPdf(stats!, tahun),
                        !stats,
                    )}
                </>
            ),
            catatan: '3 sheet: ringkasan, output, kegiatan per tahun',
        },
        {
            kunci: 'checklist',
            judul: 'Checklist Pekerjaan',
            deskripsi: 'Status checklist per paket pekerjaan, sesuai filter tahun anggaran.',
            seluruhBidang: statsSeluruhBidang,
            aksi: (
                <>
                    {tombolUnduh('checklist-excel', 'Excel', () =>
                        exportChecklistPekerjaan('excel', tahun),
                    )}
                    {tombolUnduh('checklist-pdf', 'PDF', () =>
                        exportChecklistPekerjaan('pdf', tahun),
                    )}
                </>
            ),
            catatan: 'Kolom checklist aktif, ditambah tanggal dan pengubah terakhir',
        },
        {
            kunci: 'post',
            judul: 'Post Pekerjaan',
            deskripsi:
                'Checklist post pekerjaan untuk paket yang sudah berkontrak, sesuai filter tahun anggaran.',
            seluruhBidang: statsSeluruhBidang,
            aksi: (
                <>
                    {tombolUnduh('post-excel', 'Excel', () => exportPostPekerjaan('excel', tahun))}
                    {tombolUnduh('post-pdf', 'PDF', () => exportPostPekerjaan('pdf', tahun))}
                </>
            ),
            catatan: 'Hanya pekerjaan yang sudah berkontrak',
        },
    ]

    return (
        <PlusShell
            nav='laporan'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Laporan &amp; Rekap TA {tahun}</b>
                    <span>
                        {paketQuery.isLoading
                            ? 'memuat rekap…'
                            : `${angka(progres.aktif)} paket aktif · fisik ${persen(progres.rataFisik, 1)} · SP2D ${rupiah(keuangan.totalSp2d)}`}
                    </span>
                </>
            }
        >
            <div className='plus-cetak-area'>
                {/* Footer disclaimer hanya tampil saat cetak A4, berulang tiap halaman. */}
                <p className='plus-disclaimer-cetak' aria-hidden='true'>
                    {DISCLAIMER_LAPORAN}
                </p>
                {/* Kop hanya tampil saat cetak A4. */}
                <div className='plus-kop-cetak' aria-hidden='true'>
                    <b>PEMERINTAH KABUPATEN CIANJUR</b>
                    <span>Dinas Perumahan dan Kawasan Permukiman</span>
                    <span className='plus-kop-judul'>
                        Rekap Pekerjaan {lingkupLabel} — Tahun Anggaran {tahun}
                    </span>
                    <span>Dicetak dari arumanis+ · {new Date().toLocaleString('id-ID')}</span>
                </div>

                <header className='plus-hero plus-hero-ringkas plus-tanpa-cetak'>
                    <div>
                        <h1>Laporan &amp; Rekap</h1>
                        <p aria-live='polite'>
                            Rekap per bidang dan pusat unduhan laporan TA {tahun} untuk{' '}
                            {lingkupLabel}.
                        </p>
                    </div>
                    <div className='plus-sipd-aksi'>
                        <button
                            type='button'
                            className='plus-btn plus-btn-primary'
                            disabled={paketQuery.isLoading}
                            onClick={() => window.print()}
                        >
                            <Printer size={15} aria-hidden='true' /> Cetak A4
                        </button>
                    </div>
                </header>

                <section
                    className='plus-card plus-card-daftar plus-tanpa-cetak'
                    aria-label='Filter laporan'
                >
                    <PlusFilterBar
                        chipAktif={chipAktif}
                        onReset={
                            chipAktif.length > 0
                                ? () =>
                                      void navigate({
                                          to: '/plus/laporan',
                                          search:
                                              akses.satuBidang && aktif
                                                  ? { bidang: aktif }
                                                  : {},
                                      })
                                : undefined
                        }
                    >
                        <div className='plus-list-bar'>
                            <label className='plus-filter-label'>
                                Tahun anggaran
                                <select
                                    className='plus-sipd-select'
                                    value={tahun}
                                    onChange={(e) =>
                                        ubah({
                                            tahun:
                                                e.target.value === tahunAnggaran
                                                    ? undefined
                                                    : e.target.value,
                                        })
                                    }
                                >
                                    {tahunOpsi.map((t) => (
                                        <option key={t} value={t}>
                                            TA {t}
                                            {t === tahunAnggaran ? ' (aktif)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <span className='plus-filter-label'>
                                Lingkup: {lingkupLabel} — ganti lewat daftar bidang di samping.
                            </span>
                        </div>
                    </PlusFilterBar>
                </section>

                <section className='plus-kpi plus-sipd-kpi' aria-label='Indikator rekap'>
                    <div className='plus-card'>
                        <small>Paket aktif</small>
                        <div className='plus-val'>
                            {paketQuery.isLoading ? (
                                <span className='plus-skeleton plus-skeleton-val' />
                            ) : (
                                angka(progres.aktif)
                            )}
                        </div>
                        <div className='plus-sub'>{lingkupLabel} · TA {tahun}</div>
                    </div>
                    <div className='plus-card'>
                        <small>Pagu paket</small>
                        <div className='plus-val'>
                            {paketQuery.isLoading ? (
                                <span className='plus-skeleton plus-skeleton-val' />
                            ) : (
                                rupiah(keuangan.totalPagu)
                            )}
                        </div>
                        <div className='plus-sub'>
                            nilai kontrak {rupiah(keuangan.totalKontrak)}
                        </div>
                    </div>
                    <div className='plus-card'>
                        <small>Realisasi SP2D</small>
                        <div className='plus-val'>
                            {paketQuery.isLoading ? (
                                <span className='plus-skeleton plus-skeleton-val' />
                            ) : (
                                rupiah(keuangan.totalSp2d)
                            )}
                        </div>
                        <div className='plus-sub'>
                            {keuangan.persenSerapan === null
                                ? 'belum ada nilai kontrak pembanding'
                                : `${persen(keuangan.persenSerapan, 1)} dari nilai kontrak`}
                        </div>
                    </div>
                    <div className='plus-card'>
                        <small>Rata-rata fisik</small>
                        <div className='plus-val'>
                            {paketQuery.isLoading ? (
                                <span className='plus-skeleton plus-skeleton-val' />
                            ) : (
                                persen(progres.rataFisik, 1)
                            )}
                        </div>
                        <div className='plus-sub'>
                            {angka(progres.selesai)} selesai · {angka(progres.tertinggal)}{' '}
                            tertinggal
                        </div>
                    </div>
                </section>

                <section className='plus-card' aria-label='Rekap per bidang'>
                    <h2>Rekap per bidang</h2>
                    {ringkasQuery.isLoading ? (
                        <div className='plus-skeleton-list' aria-label='Memuat rekap per bidang'>
                            {Array.from({ length: 3 }).map((_, i) => (
                                <span key={i} className='plus-skeleton plus-skeleton-blok' />
                            ))}
                        </div>
                    ) : ringkasQuery.isError ? (
                        <PesanErrorPlus
                            error={ringkasQuery.error}
                            fallback='Rekap per bidang gagal dimuat.'
                            onRetry={() => void ringkasQuery.refetch()}
                        />
                    ) : bidangTampil.length === 0 ? (
                        <div className='plus-empty'>
                            <p>Belum ada data bidang untuk {lingkupLabel} pada TA {tahun}.</p>
                        </div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table'>
                                <thead>
                                    <tr>
                                        <th>Bidang</th>
                                        <th className='num'>Paket</th>
                                        <th className='num'>Berkontrak</th>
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
                                            <td className='num'>{angka(b.berkontrak)}</td>
                                            <td className='num'>{rupiah(b.pagu)}</td>
                                            <td className='num'>{rupiah(b.sp2d)}</td>
                                            <td className='num'>{persen(b.persen_keuangan, 1)}</td>
                                            <td className='num'>{persen(b.progres_fisik, 1)}</td>
                                        </tr>
                                    ))}
                                    {bidangTampil.length > 1 ? (
                                        <tr className='plus-tr-total'>
                                            <td>
                                                <b>Total {lingkupLabel}</b>
                                            </td>
                                            <td className='num'>{angka(totalBidang.paket)}</td>
                                            <td className='num'>
                                                {angka(totalBidang.berkontrak)}
                                            </td>
                                            <td className='num'>{rupiah(totalBidang.pagu)}</td>
                                            <td className='num'>{rupiah(totalBidang.sp2d)}</td>
                                            <td className='num'>
                                                {totalBidang.pagu > 0
                                                    ? persen(
                                                          (totalBidang.sp2d / totalBidang.pagu) *
                                                              100,
                                                          1,
                                                      )
                                                    : '—'}
                                            </td>
                                            <td className='num'>{persen(progres.rataFisik, 1)}</td>
                                        </tr>
                                    ) : null}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section className='plus-card plus-tanpa-cetak' aria-label='Pusat unduhan laporan'>
                    <h2>Pusat unduhan</h2>
                    {!adminManager ? (
                        <p className='plus-hint'>
                            Unduhan laporan tersedia untuk admin &amp; manager (sama dengan halaman
                            Laporan klasik). Rekap di atas dan cetak A4 tetap bisa Anda gunakan
                            untuk {lingkupLabel}.
                        </p>
                    ) : (
                        <>
                            {statsSeluruhBidang ? (
                                <p className='plus-hint plus-hint-bidang'>
                                    Kartu bertanda “Seluruh bidang” berasal dari endpoint tanpa
                                    rincian per bidang, jadi isinya gabungan seluruh bidang, bukan
                                    hanya {lingkupLabel}.
                                </p>
                            ) : null}
                            <div className='plus-unduhan-grid'>
                                {kartuUnduhan.map((kartu) => (
                                    <article key={kartu.kunci} className='plus-unduhan-kartu'>
                                        <h3>
                                            {kartu.kunci === 'masa' ? (
                                                <CalendarClock size={16} aria-hidden='true' />
                                            ) : kartu.kunci === 'checklist' ||
                                              kartu.kunci === 'post' ? (
                                                <ClipboardCheck size={16} aria-hidden='true' />
                                            ) : (
                                                <FileSpreadsheet size={16} aria-hidden='true' />
                                            )}{' '}
                                            {kartu.judul}
                                            <BadgeSeluruhBidang tampil={kartu.seluruhBidang} />
                                        </h3>
                                        <p>{kartu.deskripsi}</p>
                                        <div className='plus-sipd-aksi'>{kartu.aksi}</div>
                                        <small>{kartu.catatan}</small>
                                    </article>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                <section className='plus-card' aria-label='Rekap paket untuk cetak'>
                    <h2>Rekap paket aktif</h2>
                    {paketQuery.isLoading ? (
                        <div className='plus-skeleton-list' aria-label='Memuat rekap paket'>
                            {Array.from({ length: 4 }).map((_, i) => (
                                <span key={i} className='plus-skeleton plus-skeleton-blok' />
                            ))}
                        </div>
                    ) : paketQuery.isError ? (
                        <PesanErrorPlus
                            error={paketQuery.error}
                            fallback='Rekap paket gagal dimuat.'
                            onRetry={() => void paketQuery.refetch()}
                        />
                    ) : paketAktif.length === 0 ? (
                        <div className='plus-empty'>
                            <p>
                                Belum ada paket aktif {lingkupLabel} pada TA {tahun}.
                            </p>
                        </div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table plus-table-paket'>
                                <thead>
                                    <tr>
                                        <th className='num'>No</th>
                                        <th>Paket</th>
                                        <th className='num'>Pagu</th>
                                        <th className='num'>Nilai kontrak</th>
                                        <th className='num'>SP2D</th>
                                        <th className='num'>Fisik</th>
                                        <th className='num'>Keuangan</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paketAktif.map((row, i) => {
                                        const { totalKontrak, kontrakCount } =
                                            summarizeGroupMoney([row])
                                        return (
                                            <tr key={row.id}>
                                                <td className='num'>{angka(i + 1)}</td>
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
                                                    {kontrakCount > 0
                                                        ? rupiah(totalKontrak)
                                                        : '—'}
                                                </td>
                                                <td className='num'>
                                                    {rupiah(
                                                        row.progress_estimasi_keuangan_nilai ?? 0,
                                                    )}
                                                </td>
                                                <td className='num'>
                                                    {persen(row.progress_estimasi_fisik, 1)}
                                                </td>
                                                <td className='num'>
                                                    {persen(row.progress_estimasi_keuangan, 1)}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                    <tr className='plus-tr-total'>
                                        <td colSpan={2}>
                                            <b>Total {angka(paketAktif.length)} paket aktif</b>
                                        </td>
                                        <td className='num'>{rupiah(keuangan.totalPagu)}</td>
                                        <td className='num'>{rupiah(keuangan.totalKontrak)}</td>
                                        <td className='num'>{rupiah(keuangan.totalSp2d)}</td>
                                        <td className='num'>{persen(progres.rataFisik, 1)}</td>
                                        <td className='num'>
                                            {keuangan.persenSerapan === null
                                                ? '—'
                                                : persen(keuangan.persenSerapan, 1)}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    )}
                    <p className='plus-hint plus-kaki-cetak'>
                        Sumber: arumanis+ TA {tahun} · {lingkupLabel} · dicetak{' '}
                        {tanggalSingkat(new Date().toISOString())}. Nilai kontrak konsolidasi
                        bersama dihitung sekali pada total.
                    </p>
                </section>
            </div>
        </PlusShell>
    )
}
