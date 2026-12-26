import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Bell, CheckCheck } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import { getNotifications, markAllAsRead, markAsRead, type AppNotification } from '@/features/notifications/api/notifications'
import { cn } from '@/lib/utils'
import { MOBILE_CONTAINER_CLASS, MobileContainer } from '../components/MobileShell'

const KEY = ['mobile-notifikasi'] as const

function Item({ n, onBaca }: { n: AppNotification; onBaca?: (id: string) => void }) {
    const belumBaca = n.read_at === null
    const isi = (
        <>
            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                    {belumBaca ? <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" /> : null}
                    <h3 className="text-sm font-bold leading-snug">{n.data.title}</h3>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: localeId })}
                </span>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{n.data.message}</p>
        </>
    )
    return (
        <li className={cn('flex flex-col gap-2 rounded-[26px] bg-card p-5 shadow-[0_3px_12px_rgba(20,20,20,0.06)]', belumBaca && 'ring-2 ring-primary/30')}>
            {n.data.url ? (
                <a href={n.data.url} className="flex flex-col gap-2" onClick={() => belumBaca && onBaca?.(n.id)}>
                    {isi}
                </a>
            ) : (
                isi
            )}
            {belumBaca && onBaca ? (
                <div>
                    <button type="button" onClick={() => onBaca(n.id)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary-container px-4 text-xs font-bold text-on-primary-container">
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden /> Tandai terbaca
                    </button>
                </div>
            ) : null}
        </li>
    )
}

/** Notifikasi untuk ponsel: belum dibaca di atas, lalu sudah dibaca. Memakai endpoint notifikasi yang sudah ada. */
export function NotifikasiScreen() {
    const qc = useQueryClient()
    const daftar = useQuery({
        queryKey: KEY,
        queryFn: () => getNotifications(false),
        staleTime: 30_000,
    })
    const semua = useMemo(() => daftar.data?.notifications ?? [], [daftar.data])
    const belum = semua.filter((n) => n.read_at === null)
    const sudah = semua.filter((n) => n.read_at !== null)

    const segarkan = () => {
        void qc.invalidateQueries({ queryKey: KEY })
        void qc.invalidateQueries({ queryKey: ['mobile-notif-jumlah'] })
    }
    const tandai = useMutation({ mutationFn: (id: string) => markAsRead(id), onSuccess: segarkan })
    const tandaiSemua = useMutation({ mutationFn: () => markAllAsRead(), onSuccess: segarkan })

    return (
        <div className="m-theme flex min-h-dvh flex-col">
            <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
                <div className={`${MOBILE_CONTAINER_CLASS} flex h-16 items-center justify-between gap-2 px-3`}>
                    <div className="flex min-w-0 items-center gap-1">
                        <Link to={'/m' as never} aria-label="Kembali" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card shadow-[0_3px_12px_rgba(20,20,20,0.08)] active:bg-muted">
                            <ArrowLeft className="h-5 w-5" aria-hidden />
                        </Link>
                        <h1 className="m-display truncate text-[22px] font-extrabold tracking-tight">Notifikasi</h1>
                    </div>
                    {belum.length > 0 ? (
                        <button type="button" onClick={() => tandaiSemua.mutate()} disabled={tandaiSemua.isPending} className="min-h-11 shrink-0 px-2 text-sm font-bold text-primary disabled:opacity-50">
                            Tandai semua terbaca
                        </button>
                    ) : null}
                </div>
            </header>

            <MobileContainer as='main' className='flex flex-1 flex-col gap-5 px-4 pt-4'>
                {daftar.isLoading ? (
                    <p className="py-10 text-center text-sm text-muted-foreground">Memuat notifikasi…</p>
                ) : daftar.isError ? (
                    <div className="flex flex-col items-center gap-2 rounded-[26px] bg-card p-5 text-center shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
                        <p className="text-sm text-error">Notifikasi gagal dimuat.</p>
                        <button type="button" onClick={() => void daftar.refetch()} className="min-h-11 rounded-full bg-muted px-5 text-sm font-semibold">Coba lagi</button>
                    </div>
                ) : semua.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded-[26px] bg-card p-8 text-center shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
                        <span className="grid h-16 w-16 place-items-center rounded-full bg-primary-container text-primary"><Bell className="h-8 w-8" aria-hidden /></span>
                        <p className="font-semibold">Belum ada notifikasi</p>
                        <p className="text-sm text-muted-foreground">Pemberitahuan tentang paket dan lapangan akan muncul di sini.</p>
                    </div>
                ) : (
                    <>
                        {belum.length > 0 ? (
                            <section aria-label="Belum dibaca" className="flex flex-col gap-2">
                                <h2 className="m-display px-1 text-xl font-extrabold tracking-tight">Belum dibaca ({belum.length})</h2>
                                <ul className="flex flex-col gap-3">
                                    {belum.map((n) => (
                                        <Item key={n.id} n={n} onBaca={(id) => tandai.mutate(id)} />
                                    ))}
                                </ul>
                            </section>
                        ) : null}
                        {sudah.length > 0 ? (
                            <section aria-label="Sudah dibaca" className="flex flex-col gap-2">
                                <h2 className="m-display px-1 text-xl font-extrabold tracking-tight text-muted-foreground">Sudah dibaca</h2>
                                <ul className="flex flex-col gap-3">
                                    {sudah.map((n) => (
                                        <Item key={n.id} n={n} />
                                    ))}
                                </ul>
                            </section>
                        ) : null}
                    </>
                )}
            </MobileContainer>
        </div>
    )
}
