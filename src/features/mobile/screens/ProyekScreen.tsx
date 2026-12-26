import { useEffect, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { formatCurrency, formatNumber } from '@/features/dashboard/lib/format'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { ChipFilter, DeviasiBadge, Kartu, Lokasi, ProgressBar } from '../components/mobile-ui'
import { MobileContainer } from '../components/MobileShell'
import { persen } from '../lib/format'

type Status = 'active' | 'canceled' | 'all'

const STATUS_CHIP: { value: Status; label: string }[] = [
    { value: 'active', label: 'Aktif' },
    { value: 'all', label: 'Semua' },
    { value: 'canceled', label: 'Dibatalkan' },
]

const PER_HALAMAN = 15

function useDebounced<T>(nilai: T, ms: number): T {
    const [tertunda, setTertunda] = useState(nilai)
    useEffect(() => {
        const t = setTimeout(() => setTertunda(nilai), ms)
        return () => clearTimeout(t)
    }, [nilai, ms])
    return tertunda
}

/** Daftar proyek: pencarian, filter status, progres fisik dengan deviasi, dan muat lebih banyak. */
export function ProyekScreen() {
    const { tahunAnggaran } = useAppSettingsValues()
    const [kueri, setKueri] = useState('')
    const kueriTertunda = useDebounced(kueri.trim(), 300)
    const [status, setStatus] = useState<Status>('active')

    const daftar = useInfiniteQuery({
        queryKey: ['mobile-proyek', tahunAnggaran, kueriTertunda, status],
        queryFn: ({ pageParam }) =>
            getPekerjaan({
                page: pageParam,
                per_page: PER_HALAMAN,
                tahun: tahunAnggaran,
                status,
                search: kueriTertunda || undefined,
                summary: true,
            }),
        initialPageParam: 1,
        getNextPageParam: (last) => {
            const m = last.meta
            return m && m.current_page !== undefined && m.last_page !== undefined && m.current_page < m.last_page ? m.current_page + 1 : undefined
        },
        staleTime: 30_000,
    })

    const semua = daftar.data?.pages.flatMap((h) => h.data ?? []) ?? []
    const total = daftar.data?.pages[0]?.meta?.total ?? semua.length

    return (
        <MobileContainer as='main' className='flex flex-col gap-4 px-4 pt-3'>
            <div>
                <h1 className="m-display text-[32px] font-extrabold tracking-tight">Pekerjaan</h1>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    {formatNumber(total)} paket {status === 'active' ? 'aktif' : status === 'canceled' ? 'dibatalkan' : ''} Bidang Air Minum dan Sanitasi
                </p>
            </div>

            <label className="relative block">
                <span className="sr-only">Cari paket pekerjaan</span>
                <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" aria-hidden />
                <input
                    type="search"
                    value={kueri}
                    onChange={(e) => setKueri(e.target.value)}
                    placeholder="Cari nama paket atau desa…"
                    className="h-14 w-full rounded-full bg-card pl-12 pr-5 text-[15px] shadow-[0_3px_12px_rgba(20,20,20,0.06)] outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/40"
                />
            </label>

            <div role="tablist" aria-label="Filter status paket" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {STATUS_CHIP.map((c) => {
                    const aktif = status === c.value
                    return (
                        <ChipFilter key={c.value} aktif={aktif} onClick={() => setStatus(c.value)}>
                            {c.label}
                            {aktif && !daftar.isLoading ? <span className="tabular-nums opacity-80">{formatNumber(total)}</span> : null}
                        </ChipFilter>
                    )
                })}
            </div>

            {daftar.isLoading ? (
                <p className="py-10 text-center text-sm text-muted-foreground">Memuat paket…</p>
            ) : daftar.isError ? (
                <div className="flex flex-col items-center gap-2 rounded-[26px] bg-card p-5 shadow-[0_3px_12px_rgba(20,20,20,0.06)] text-center">
                    <p className="text-sm text-error">Daftar pekerjaan gagal dimuat.</p>
                    <button type="button" onClick={() => void daftar.refetch()} className="min-h-11 rounded-full bg-muted px-5 text-sm font-semibold">Coba lagi</button>
                </div>
            ) : semua.length === 0 ? (
                <p className="rounded-[26px] bg-card p-6 shadow-[0_3px_12px_rgba(20,20,20,0.06)] text-center text-sm text-muted-foreground">
                    {kueriTertunda ? `Tidak ada paket yang cocok dengan “${kueriTertunda}”.` : 'Belum ada paket untuk filter ini.'}
                </p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {semua.map((p) => {
                        const fisik = Number(p.progress_estimasi_fisik ?? 0)
                        const deviasi = Number(p.deviasi_estimasi_fisik ?? 0)
                        const rencana = fisik - deviasi
                        const tertinggal = deviasi < 0
                        const selesai = fisik >= 100
                        const lokasi = [p.desa?.nama_desa && `Desa ${p.desa.nama_desa}`, p.kecamatan?.nama_kecamatan && `Kec. ${p.kecamatan.nama_kecamatan}`]
                            .filter(Boolean)
                            .join(', ')
                        return (
                            <li key={p.id}>
                                <Link
                                    to={'/m/proyek/$id' as never}
                                    params={{ id: String(p.id) } as never}
                                    className="block transition-colors active:opacity-90"
                                >
                                    <Kartu className="flex flex-col gap-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <Lokasi teks={lokasi || 'Lokasi belum diisi'} />
                                                <h2 className="mt-0.5 text-base font-bold leading-snug">{p.nama_paket}</h2>
                                            </div>
                                            {selesai ? (
                                                <span className="shrink-0 rounded-full bg-success-container px-2.5 py-1 text-xs font-bold text-on-success-container">Selesai</span>
                                            ) : (
                                                <DeviasiBadge deviasi={deviasi} />
                                            )}
                                        </div>
                                        <div className="flex flex-col gap-1.5">
                                            <div className="flex items-end justify-between">
                                                <span className="m-display text-2xl font-extrabold tabular-nums">Fisik {persen(fisik)}</span>
                                                <span className="text-sm text-muted-foreground tabular-nums">Rencana {persen(rencana)}</span>
                                            </div>
                                            <ProgressBar fisik={fisik} rencana={rencana} tertinggal={tertinggal} />
                                        </div>
                                        <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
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

            {daftar.hasNextPage ? (
                <button
                    type="button"
                    onClick={() => void daftar.fetchNextPage()}
                    disabled={daftar.isFetchingNextPage}
                    className="min-h-12 rounded-full bg-card text-sm font-bold shadow-[0_3px_12px_rgba(20,20,20,0.06)] disabled:opacity-60"
                >
                    {daftar.isFetchingNextPage ? 'Memuat paket lainnya…' : `Muat lebih banyak (${semua.length} dari ${formatNumber(total)})`}
                </button>
            ) : null}
        </MobileContainer>
    )
}
