import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowDownRight, ArrowUpRight, ChevronRight, ScanLine, Search } from 'lucide-react'
import { getDashboardStats } from '@/features/dashboard/api/dashboard'
import { formatCurrency, formatNumber } from '@/features/dashboard/lib/format'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAuthStore } from '@/stores/auth-stores'
import { DeviasiBadge, Kartu, JudulBagian, Lokasi, ProgressBar } from '../components/mobile-ui'
import { MobileContainer } from '../components/MobileShell'
import { persen } from '../lib/format'
import { hitungRingkasanPaket, statusPaket } from '../lib/ringkasan-paket'

const PAKET_DIMUAT = 50

function salam(jam: number): string {
    if (jam < 11) return 'Selamat pagi'
    if (jam < 15) return 'Selamat siang'
    if (jam < 19) return 'Selamat sore'
    return 'Selamat malam'
}

/** Delta kecil di kartu KPI: panah naik hijau, turun merah. */
function Delta({ nilai, label }: { nilai: number; label: string }) {
    const naik = nilai >= 0
    const Ikon = naik ? ArrowUpRight : ArrowDownRight
    return (
        <span
            className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                naik ? 'bg-success-container text-on-success-container' : 'bg-error-container text-on-error-container'
            }`}
            aria-label={label}
        >
            <Ikon className="h-3 w-3" aria-hidden />
            {nilai > 0 ? '+' : ''}
            {persen(nilai)}
        </span>
    )
}

/**
 * Beranda: sapaan, pencarian, pintu Scan dokumen, KPI paket & pagu,
 * progres fisik vs keuangan, status paket, lalu perlu tindak lanjut.
 * Semua angka dari endpoint existing; ringkasan dihitung dari paket
 * aktif yang dimuat (maks. 50) dan diberi label bila belum semuanya.
 */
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
        queryFn: () => getPekerjaan({ per_page: PAKET_DIMUAT, tahun: tahunAnggaran, status: 'active', summary: true }),
        staleTime: 60_000,
    })

    const baris = paket.data?.data ?? []
    const totalPaket = statistik.data?.totalPekerjaan ?? paket.data?.meta?.total ?? baris.length
    const pagu = statistik.data?.totalPaguPekerjaan ?? baris.reduce((a, p) => a + (p.pagu ?? 0), 0)
    const tanggal = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })

    const ringkasan = hitungRingkasanPaket(
        baris.map((p) => ({
            fisik: Number(p.progress_estimasi_fisik ?? 0),
            deviasi: Number(p.deviasi_estimasi_fisik ?? 0),
            keuangan: Number(p.progress_estimasi_keuangan ?? 0),
            pagu: p.pagu ?? null,
            keuanganNilai: p.progress_estimasi_keuangan_nilai ?? null,
        })),
    )
    const sebagian = totalPaket > baris.length
    const cakupan = sebagian
        ? `Rata-rata dari ${formatNumber(baris.length)} paket yang dimuat`
        : 'Rata-rata seluruh paket aktif'

    const tertinggal = baris
        .filter(
            (p) =>
                statusPaket({
                    fisik: Number(p.progress_estimasi_fisik ?? 0),
                    deviasi: Number(p.deviasi_estimasi_fisik ?? 0),
                }) === 'tertinggal',
        )
        .sort((a, b) => (a.deviasi_estimasi_fisik ?? 0) - (b.deviasi_estimasi_fisik ?? 0))
    const tampil = tertinggal.slice(0, 3)

    const statusBaris = [
        { label: 'Selesai', jumlah: ringkasan.selesai, kelas: 'bg-success', teks: 'text-success' },
        { label: 'Berjalan sesuai target', jumlah: ringkasan.sesuai, kelas: 'bg-primary', teks: 'text-primary' },
        { label: 'Tertinggal', jumlah: ringkasan.tertinggal, kelas: 'bg-error', teks: 'text-error' },
    ]

    return (
        <MobileContainer as='main' className='flex flex-col gap-5 px-4 pt-2'>
            <div>
                <p className="text-sm font-medium text-muted-foreground">
                    {salam(new Date().getHours())}
                    {user?.name ? `, ${user.name}` : ''}
                </p>
                <h1 className="m-display mt-1 text-[34px] font-extrabold leading-[1.12] tracking-tight">
                    Pantau paket AMS hari ini, <span className="m-grad-text">tanpa ribet.</span>
                </h1>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                    Tarik ke bawah untuk menyegarkan · {tanggal}
                </p>
            </div>

            <Link
                to={'/m/cari' as never}
                className="flex min-h-14 items-center gap-3 rounded-full bg-card px-5 py-3 text-muted-foreground shadow-[0_3px_12px_rgba(20,20,20,0.06)] transition-colors active:bg-muted"
            >
                <Search className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                <span className="text-[15px]">Cari paket, desa, unit…</span>
            </Link>

            <Link
                to={'/m/scan' as never}
                className="relative flex min-h-[92px] items-center gap-4 overflow-hidden rounded-[28px] p-5 text-white shadow-[0_12px_28px_rgba(0,0,0,0.22)] transition-opacity active:opacity-90"
                style={{
                    background:
                        'radial-gradient(120% 160% at 100% 0%, rgba(255,90,31,0.55) 0%, rgba(255,90,31,0) 55%), #0a0a0a',
                }}
            >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary text-white">
                    <ScanLine className="h-7 w-7" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="m-display block text-xl font-extrabold">Scan dokumen</span>
                    <span className="block text-sm text-white/75">Jepret berlanjut, hasil bersih jadi PDF</span>
                </span>
                <ChevronRight className="h-6 w-6 shrink-0 text-white/80" aria-hidden />
            </Link>

            <section aria-label="Ringkasan paket" className="grid grid-cols-2 gap-3">
                <Kartu className="flex h-full flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-muted-foreground">Paket aktif</p>
                        {baris.length ? (
                            <Delta nilai={ringkasan.deviasiRata} label={`Deviasi rata-rata ${persen(ringkasan.deviasiRata)}`} />
                        ) : null}
                    </div>
                    <div>
                        <p className="m-display text-4xl font-extrabold tabular-nums">{formatNumber(totalPaket)}</p>
                        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                            {baris.length ? `Rata-rata fisik ${persen(ringkasan.rataFisik)}` : 'Belum ada data'}
                        </p>
                    </div>
                </Kartu>
                <Kartu className="flex h-full flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-muted-foreground">Pagu anggaran</p>
                        {baris.length ? (
                            <span aria-label={`${persen(ringkasan.serapanPersen)} terserap`} className="inline-flex shrink-0 items-center rounded-full bg-primary-container px-2 py-0.5 text-[11px] font-bold tabular-nums text-on-primary-container">
                                {persen(ringkasan.serapanPersen)}
                            </span>
                        ) : null}
                    </div>
                    <div>
                        <p className="m-display text-[26px] font-extrabold leading-tight tabular-nums">{formatCurrency(pagu)}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {statistik.data ? 'Terserap dari seluruh paket aktif' : 'Terserap dari paket yang dimuat'}
                        </p>
                    </div>
                </Kartu>
            </section>

            <section aria-label="Progres fisik vs keuangan">
                <Kartu className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="m-display text-[22px] font-extrabold tracking-tight">Progres fisik vs keuangan</h2>
                            <p className="mt-0.5 text-sm text-muted-foreground">{cakupan}</p>
                        </div>
                        {baris.length ? <DeviasiBadge deviasi={ringkasan.deviasiRata} /> : null}
                    </div>

                    {paket.isLoading ? (
                        <p className="py-4 text-center text-sm text-muted-foreground">Memuat progres…</p>
                    ) : paket.isError ? (
                        <p className="py-2 text-sm text-error">Progres gagal dimuat.</p>
                    ) : baris.length === 0 ? (
                        <p className="py-2 text-sm text-muted-foreground">Belum ada paket aktif.</p>
                    ) : (
                        <>
                            <div className="flex flex-col gap-2">
                                <div className="flex items-end justify-between gap-2">
                                    <span className="text-sm font-semibold">Realisasi fisik</span>
                                    <span className="m-display text-2xl font-extrabold tabular-nums">{persen(ringkasan.rataFisik)}</span>
                                </div>
                                <ProgressBar
                                    fisik={ringkasan.rataFisik}
                                    rencana={ringkasan.rataRencana}
                                    tertinggal={ringkasan.deviasiRata < 0}
                                />
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    Rencana saat ini {persen(ringkasan.rataRencana)} · penanda rencana pada bar · deviasi{' '}
                                    {ringkasan.deviasiRata > 0 ? '+' : ''}
                                    {persen(ringkasan.deviasiRata)} dari rencana
                                </p>
                            </div>
                            <div className="flex flex-col gap-2">
                                <div className="flex items-end justify-between gap-2">
                                    <span className="text-sm font-semibold">Serapan keuangan</span>
                                    <span className="m-display text-2xl font-extrabold tabular-nums">{persen(ringkasan.serapanPersen)}</span>
                                </div>
                                <ProgressBar fisik={ringkasan.serapanPersen} rencana={100} tertinggal={false} penanda={false} gradien />
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {formatCurrency(ringkasan.terserapDimuat)} terserap dari pagu {formatCurrency(ringkasan.paguDimuat)}
                                    {sebagian ? ' (paket yang dimuat)' : ''}
                                </p>
                            </div>
                            <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                                Selisih {persen(Math.abs(ringkasan.selisihFisikKeuangan))} poin.{' '}
                                {ringkasan.selisihFisikKeuangan >= 0
                                    ? 'Capaian lapangan berjalan di depan serapan keuangan.'
                                    : 'Serapan keuangan berjalan di depan capaian lapangan.'}
                            </p>
                        </>
                    )}
                </Kartu>
            </section>

            <section aria-label="Status paket">
                <Kartu className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="m-display text-[22px] font-extrabold tracking-tight">Status paket</h2>
                            <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                                {sebagian
                                    ? `${formatNumber(baris.length)} dari ${formatNumber(totalPaket)} paket aktif yang dimuat`
                                    : `${formatNumber(totalPaket)} paket aktif`}
                            </p>
                        </div>
                        {ringkasan.tertinggal > 0 ? (
                            <span className="shrink-0 rounded-full bg-error-container px-2.5 py-1 text-xs font-bold tabular-nums text-on-error-container">
                                {formatNumber(ringkasan.tertinggal)} tertinggal
                            </span>
                        ) : null}
                    </div>

                    {baris.length > 0 ? (
                        <>
                            <div className="flex h-3 w-full overflow-hidden rounded-full bg-secondary" aria-hidden>
                                {statusBaris.map((s) =>
                                    s.jumlah > 0 ? (
                                        <div key={s.label} className={s.kelas} style={{ width: `${(s.jumlah / baris.length) * 100}%` }} />
                                    ) : null,
                                )}
                            </div>
                            <ul className="grid grid-cols-3 gap-2">
                                {statusBaris.map((s) => (
                                    <li key={s.label} className="rounded-2xl bg-muted px-3 py-3">
                                        <span className={`m-display block text-2xl font-extrabold tabular-nums ${s.teks}`}>
                                            {formatNumber(s.jumlah)}
                                        </span>
                                        <span className="mt-0.5 block text-xs font-semibold leading-snug">{s.label}</span>
                                        <span className="block text-[11px] text-muted-foreground tabular-nums">
                                            {persen((s.jumlah / baris.length) * 100)} paket
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : (
                        <p className="text-sm text-muted-foreground">{paket.isLoading ? 'Memuat status…' : 'Belum ada paket aktif.'}</p>
                    )}

                    <Link
                        to={'/m/progres' as never}
                        search={{ filter: 'tertinggal' } as never}
                        className="flex min-h-12 items-center justify-center gap-1 rounded-full bg-primary-container text-sm font-bold text-on-primary-container transition-opacity active:opacity-80"
                    >
                        Lihat paket yang tertinggal
                        <ChevronRight className="h-4 w-4" aria-hidden />
                    </Link>
                </Kartu>
            </section>

            <section aria-label="Perlu tindak lanjut" className="flex flex-col gap-3">
                <JudulBagian
                    judul="Perlu tindak lanjut"
                    jumlah={paket.isLoading ? undefined : tertinggal.length}
                    aksi={
                        <Link
                            to={'/m/progres' as never}
                            search={{ filter: 'tertinggal' } as never}
                            className="inline-flex min-h-11 items-center gap-0.5 text-sm font-bold text-primary"
                        >
                            Lihat semua
                            <ChevronRight className="h-4 w-4" aria-hidden />
                        </Link>
                    }
                />
                {paket.isLoading ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">Memuat paket…</p>
                ) : paket.isError ? (
                    <div className="flex flex-col items-center gap-2 rounded-[26px] bg-card p-5 text-center shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
                        <p className="text-sm text-error">Daftar paket gagal dimuat.</p>
                        <button type="button" onClick={() => void paket.refetch()} className="min-h-11 rounded-full bg-muted px-5 text-sm font-semibold">
                            Coba lagi
                        </button>
                    </div>
                ) : tampil.length === 0 ? (
                    <p className="rounded-[26px] bg-card p-5 text-sm text-muted-foreground shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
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
                                        className="block transition-opacity active:opacity-90"
                                    >
                                        <Kartu className="flex flex-col gap-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <Lokasi teks={lokasi || 'Lokasi belum diisi'} />
                                                    <h3 className="mt-0.5 text-base font-bold leading-snug">{p.nama_paket}</h3>
                                                </div>
                                                <DeviasiBadge deviasi={deviasi} />
                                            </div>
                                            <div className="flex flex-col gap-1.5">
                                                <div className="flex items-end justify-between">
                                                    <span className="m-display text-2xl font-extrabold tabular-nums">Fisik {persen(fisik)}</span>
                                                    <span className="text-sm text-muted-foreground tabular-nums">Rencana {persen(rencana)}</span>
                                                </div>
                                                <ProgressBar fisik={fisik} rencana={rencana} tertinggal />
                                            </div>
                                            <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                                                <span className="text-muted-foreground">Keuangan</span>
                                                <span className="font-bold tabular-nums">{persen(Number(p.progress_estimasi_keuangan ?? 0))}</span>
                                            </div>
                                        </Kartu>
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
