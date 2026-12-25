import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowDown, CheckCircle2, ChevronRight, ScanLine, Search } from 'lucide-react'
import { getDashboardStats } from '@/features/dashboard/api/dashboard'
import { formatCurrency, formatNumber } from '@/features/dashboard/lib/format'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { useSpamRekap } from '@/features/spam-unit/hooks/useSpamRekap'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAuthStore } from '@/stores/auth-stores'
import { DeviasiBadge, Kartu, JudulBagian, Lokasi, ProgressBar } from '../components/mobile-ui'
import { MobileContainer } from '../components/MobileShell'
import { persen } from '../lib/format'

const CONTOH_PAKET = 50

/** Beranda: pencarian, dua ringkasan, capaian SPM, lalu paket yang perlu tindak lanjut. */
export function BerandaScreen() {
    const user = useAuthStore((s) => s.auth.user)
    const { tahunAnggaran } = useAppSettingsValues()
    const namaPeran = (user?.roles ?? []).map((r: unknown) => (typeof r === 'string' ? r : ((r as { name?: string }).name ?? '')))
    const bisaStatistik = namaPeran.some((n) => n === 'admin' || n === 'manager')

    const statistik = useQuery({
        queryKey: ['mobile-beranda-stats', tahunAnggaran],
        queryFn: () => getDashboardStats(tahunAnggaran),
        enabled: bisaStatistik,
        staleTime: 60_000,
    })

    const paket = useQuery({
        queryKey: ['mobile-beranda-paket', tahunAnggaran],
        queryFn: () => getPekerjaan({ per_page: CONTOH_PAKET, tahun: tahunAnggaran, status: 'active', summary: true }),
        staleTime: 60_000,
    })

    const spm = useSpamRekap({ includeDesa: false })

    const baris = paket.data?.data ?? []
    const totalPaket = statistik.data?.totalPekerjaan ?? paket.data?.meta?.total ?? baris.length
    const pagu = statistik.data?.totalPaguPekerjaan ?? baris.reduce((a, p) => a + (p.pagu ?? 0), 0)
    const rataFisik = baris.length ? baris.reduce((a, p) => a + Number(p.progress_estimasi_fisik ?? 0), 0) / baris.length : 0
    const spmPersen = spm.targetKk > 0 ? (spm.totalKk / spm.targetKk) * 100 : 0
    const tanggal = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })

    const tertinggal = baris
        .filter((p) => (p.deviasi_estimasi_fisik ?? 0) < 0)
        .sort((a, b) => (a.deviasi_estimasi_fisik ?? 0) - (b.deviasi_estimasi_fisik ?? 0))
    const tampil = tertinggal.slice(0, 3)

    return (
        <MobileContainer as='main' className='flex flex-col gap-5 px-4 pt-3'>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                Tarik ke bawah untuk menyegarkan · {tanggal}
            </p>

            <Link
                to={'/m/cari' as never}
                className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-muted-foreground transition-colors hover:border-primary"
            >
                <Search className="h-5 w-5 shrink-0" aria-hidden />
                <span className="text-sm">Cari paket, desa, unit…</span>
            </Link>

            <Link
                to={'/m/scan' as never}
                className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-3 transition-colors hover:border-primary"
            >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                    <ScanLine className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">Scan dokumen</span>
                    <span className="block text-xs text-muted-foreground">Jepret berlanjut, hasil bersih jadi PDF</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>

            <section aria-label="Ringkasan paket" className="grid grid-cols-2 gap-3">
                <Kartu className="flex h-full flex-col justify-between gap-2">
                    <p className="text-xs font-bold text-muted-foreground">Paket aktif</p>
                    <div>
                        <p className="m-display text-3xl font-bold tabular-nums">{formatNumber(totalPaket)}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                            {baris.length ? `Rata-rata fisik ${persen(rataFisik)}` : 'Belum ada data'}
                        </p>
                    </div>
                </Kartu>
                <Kartu className="flex h-full flex-col justify-between gap-2">
                    <p className="text-xs font-bold text-muted-foreground">Pagu anggaran</p>
                    <div>
                        <p className="m-display text-xl font-bold tabular-nums">{formatCurrency(pagu)}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            {statistik.data ? 'Seluruh paket aktif' : 'Dari paket yang dimuat'}
                        </p>
                    </div>
                </Kartu>
            </section>

            <section aria-label="Capaian SPM air minum">
                <Kartu className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <p className="text-xs font-bold text-muted-foreground">Capaian SPM Air Minum</p>
                            <p className="m-display mt-1 text-3xl font-bold tabular-nums">
                                {spm.targetKk > 0 ? persen(spmPersen) : '–'}
                            </p>
                        </div>
                        {spm.targetKk > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 text-xs font-bold tabular-nums text-on-success-container">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                                Target {persen(80)}
                            </span>
                        ) : null}
                    </div>
                    {spm.targetKk > 0 ? (
                        <>
                            <ProgressBar fisik={spmPersen} rencana={80} tertinggal={spmPersen < 80} />
                            <p className="text-sm text-muted-foreground tabular-nums">
                                {formatNumber(spm.totalKk)} dari {formatNumber(spm.targetKk)} KK terlayani akses air minum layak
                            </p>
                        </>
                    ) : (
                        <p className="text-sm text-muted-foreground">Target belum tersedia</p>
                    )}
                </Kartu>
            </section>

            <section aria-label="Perlu tindak lanjut" className="flex flex-col gap-3">
                <JudulBagian
                    judul="Perlu tindak lanjut"
                    jumlah={paket.isLoading ? undefined : tertinggal.length}
                    aksi={
                        <Link to={'/m/progres' as never} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary">
                            Lihat semua
                            <ChevronRight className="h-4 w-4" aria-hidden />
                        </Link>
                    }
                />
                {paket.isLoading ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">Memuat paket…</p>
                ) : paket.isError ? (
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-border p-4 text-center">
                        <p className="text-sm text-error">Daftar paket gagal dimuat.</p>
                        <button type="button" onClick={() => void paket.refetch()} className="rounded-full border px-4 py-1.5 text-sm">
                            Coba lagi
                        </button>
                    </div>
                ) : tampil.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                        Tidak ada paket yang tertinggal dari target.
                    </p>
                ) : (
                    <ul className="flex flex-col gap-3">
                        {tampil.map((p) => {
                            const fisik = Number(p.progress_estimasi_fisik ?? 0)
                            const deviasi = Number(p.deviasi_estimasi_fisik ?? 0)
                            const rencana = fisik - deviasi
                            const lokasi = [p.desa?.nama_desa && `Desa ${p.desa.nama_desa}`, p.kecamatan?.nama_kecamatan && `Kec. ${p.kecamatan.nama_kecamatan}`]
                                .filter(Boolean)
                                .join(', ')
                            return (
                                <li key={p.id}>
                                    <Link
                                        to={'/m/proyek/$id' as never}
                                        params={{ id: String(p.id) } as never}
                                        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors active:bg-muted"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <Lokasi teks={lokasi || 'Lokasi belum diisi'} />
                                                <h3 className="mt-0.5 text-base font-bold leading-snug">{p.nama_paket}</h3>
                                            </div>
                                            <DeviasiBadge deviasi={deviasi} />
                                        </div>
                                        <div className="flex flex-col gap-1.5">
                                            <div className="flex items-end justify-between">
                                                <span className="m-display text-2xl font-bold tabular-nums">Fisik {persen(fisik)}</span>
                                                <span className="text-sm text-muted-foreground tabular-nums">Rencana {persen(rencana)}</span>
                                            </div>
                                            <ProgressBar fisik={fisik} rencana={rencana} tertinggal />
                                        </div>
                                        <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
                                            <span className="text-muted-foreground">Keuangan</span>
                                            <span className="font-bold tabular-nums">{persen(Number(p.progress_estimasi_keuangan ?? 0))}</span>
                                        </div>
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </section>
        </MobileContainer>
    )
}
