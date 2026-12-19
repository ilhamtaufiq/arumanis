import { useMemo, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { formatNumber } from '@/features/dashboard/lib/format'
import { cn } from '@/lib/utils'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { DeviasiBadge, Kartu, Lokasi, ProgressBar } from '../components/mobile-ui'
import { MobileContainer } from '../components/MobileShell'
import { persen } from '../lib/format'

type Kelompok = 'semua' | 'tertinggal' | 'sesuai' | 'selesai'

const CHIP: { value: Kelompok; label: string }[] = [
    { value: 'semua', label: 'Semua' },
    { value: 'tertinggal', label: 'Tertinggal' },
    { value: 'sesuai', label: 'Sesuai target' },
    { value: 'selesai', label: 'Selesai 100%' },
]

/** Progres pekerjaan: fisik vs rencana, deviasi, dan keuangan. Data dari daftar pekerjaan yang sudah ada. */
export function ProgresScreen() {
    const { tahunAnggaran } = useAppSettingsValues()
    const [kelompok, setKelompok] = useState<Kelompok>('semua')

    const daftar = useInfiniteQuery({
        queryKey: ['mobile-progres', tahunAnggaran],
        queryFn: ({ pageParam }) => getPekerjaan({ page: pageParam, per_page: 50, tahun: tahunAnggaran, status: 'active', summary: true }),
        initialPageParam: 1,
        getNextPageParam: (last) => {
            const m = last.meta
            return m && m.current_page !== undefined && m.last_page !== undefined && m.current_page < m.last_page ? m.current_page + 1 : undefined
        },
        staleTime: 60_000,
    })

    const semua = useMemo(() => {
        const rows = daftar.data?.pages.flatMap((h) => h.data ?? []) ?? []
        return rows
            .map((p) => {
                const fisik = Number(p.progress_estimasi_fisik ?? 0)
                const deviasi = Number(p.deviasi_estimasi_fisik ?? 0)
                return {
                    id: p.id,
                    nama: p.nama_paket,
                    lokasi: [p.desa?.nama_desa, p.kecamatan?.nama_kecamatan].filter(Boolean).join(', '),
                    fisik,
                    rencana: fisik - deviasi,
                    deviasi,
                    keuangan: Number(p.progress_estimasi_keuangan ?? 0),
                }
            })
            .sort((a, b) => a.deviasi - b.deviasi)
    }, [daftar.data])

    const tertinggal = semua.filter((p) => p.deviasi < 0).length
    const sesuai = semua.filter((p) => p.deviasi >= 0 && p.fisik < 100).length
    const selesai = semua.filter((p) => p.fisik >= 100).length
    const rataFisik = semua.length ? semua.reduce((a, p) => a + p.fisik, 0) / semua.length : 0
    const tampil = semua.filter((p) => {
        if (kelompok === 'tertinggal') return p.deviasi < 0
        if (kelompok === 'sesuai') return p.deviasi >= 0 && p.fisik < 100
        if (kelompok === 'selesai') return p.fisik >= 100
        return true
    })

    return (
        <MobileContainer as='main' className='flex flex-col gap-5 px-4 pt-3'>
            <h1 className="m-display text-3xl font-bold tracking-tight">Progres Fisik</h1>

            <section aria-label="Ringkasan progres" className="grid grid-cols-3 gap-2">
                <Kartu className="flex flex-col gap-1 p-3">
                    <span className="text-[11px] font-bold text-muted-foreground">Rata-rata</span>
                    <span className="m-display text-lg font-bold tabular-nums">{persen(rataFisik)}</span>
                </Kartu>
                <Kartu className="flex flex-col gap-1 p-3">
                    <span className="text-[11px] font-bold text-muted-foreground">Tertinggal</span>
                    <span className="m-display text-lg font-bold tabular-nums text-error">{formatNumber(tertinggal)}</span>
                </Kartu>
                <Kartu className="flex flex-col gap-1 p-3">
                    <span className="text-[11px] font-bold text-muted-foreground">Selesai</span>
                    <span className="m-display text-lg font-bold tabular-nums text-success">{formatNumber(selesai)}</span>
                </Kartu>
            </section>

            <div role="tablist" aria-label="Filter kelompok progres" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {CHIP.map((c) => {
                    const n = c.value === 'semua' ? semua.length : c.value === 'tertinggal' ? tertinggal : c.value === 'sesuai' ? sesuai : selesai
                    const aktif = kelompok === c.value
                    return (
                        <button
                            key={c.value}
                            type="button"
                            role="tab"
                            aria-selected={aktif}
                            onClick={() => setKelompok(c.value)}
                            className={cn(
                                'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors',
                                aktif ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground',
                            )}
                        >
                            {c.label}
                            <span className="tabular-nums opacity-80">{formatNumber(n)}</span>
                        </button>
                    )
                })}
            </div>

            {daftar.isLoading ? (
                <p className="py-10 text-center text-sm text-muted-foreground">Memuat progres…</p>
            ) : daftar.isError ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-border p-4 text-center">
                    <p className="text-sm text-error">Progres gagal dimuat.</p>
                    <button type="button" onClick={() => void daftar.refetch()} className="rounded-full border px-4 py-1.5 text-sm">Coba lagi</button>
                </div>
            ) : tampil.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Tidak ada pekerjaan di kelompok ini.</p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {tampil.map((p) => {
                        const merah = p.deviasi < 0
                        const selesaiPaket = p.fisik >= 100
                        return (
                            <li key={p.id}>
                                <Link to={'/m/proyek/$id' as never} params={{ id: String(p.id) } as never} className="block transition-opacity active:opacity-90">
                                    <Kartu className="flex flex-col gap-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <Lokasi teks={p.lokasi || 'Lokasi belum diisi'} />
                                                <h2 className="mt-0.5 text-base font-bold leading-snug">{p.nama}</h2>
                                            </div>
                                            {selesaiPaket ? (
                                                <span className="shrink-0 rounded-full bg-success-container px-2.5 py-1 text-xs font-bold text-on-success-container">Selesai</span>
                                            ) : (
                                                <DeviasiBadge deviasi={p.deviasi} />
                                            )}
                                        </div>
                                        <div className="flex flex-col gap-1.5">
                                            <div className="flex items-end justify-between">
                                                <span className="m-display text-xl font-bold tabular-nums">Fisik {persen(p.fisik)}</span>
                                                <span className="text-sm text-muted-foreground tabular-nums">rencana {persen(p.rencana)}</span>
                                            </div>
                                            <ProgressBar fisik={p.fisik} rencana={p.rencana} tertinggal={merah} />
                                        </div>
                                        <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
                                            <span className="text-muted-foreground">Keuangan</span>
                                            <span className="font-bold tabular-nums">{persen(p.keuangan)}</span>
                                        </div>
                                    </Kartu>
                                </Link>
                            </li>
                        )
                    })}
                </ul>
            )}

            {daftar.hasNextPage ? (
                <button type="button" onClick={() => void daftar.fetchNextPage()} disabled={daftar.isFetchingNextPage} className="h-11 rounded-full border border-border bg-card text-sm font-semibold disabled:opacity-60">
                    {daftar.isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
                </button>
            ) : null}
        </MobileContainer>
    )
}
