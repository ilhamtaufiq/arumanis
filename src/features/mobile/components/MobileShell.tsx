import { useState, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { Bell, Coffee, Briefcase, Home, Menu, UserRound, type LucideIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getNotifications } from '@/features/notifications/api/notifications'
import { useAuthStore } from '@/stores/auth-stores'
import { MobileMenu } from './MobileMenu'
import { StatusKoneksiAntrean } from './StatusKoneksiAntrean'
import { ShellNative } from './ShellNative'

/**
 * Lebar kolom bersama layar /m: 448px di ponsel, melebar 576px mulai
 * sm (tablet kecil) agar tidak terkunci sempit. Dipakai header, nav
 * bawah, dan semua layar termasuk lounge. Padding bawah halaman
 * satu sumber di MobileShell; layar tidak menambah pb besar sendiri
 * (kecuali ruang tombol melayang, lihat ProyekDetail).
 */
export const MOBILE_CONTAINER_CLASS = 'mx-auto w-full max-w-md sm:max-w-xl'

export function MobileContainer({
    as: Tag = 'div',
    className = '',
    children,
}: {
    as?: 'div' | 'main'
    className?: string
    children: ReactNode
}) {
    return <Tag className={`${MOBILE_CONTAINER_CLASS} ${className}`}>{children}</Tag>
}

type Tab = { to: string; label: string; icon: LucideIcon; aktifJika: (path: string) => boolean }

const TABS: Tab[] = [
    { to: '/m', label: 'Beranda', icon: Home, aktifJika: (p) => p === '/m' || p === '/m/' },
    { to: '/m/proyek', label: 'Pekerjaan', icon: Briefcase, aktifJika: (p) => p.startsWith('/m/proyek') || p.startsWith('/m/cari') },
    { to: '/m/lounge', label: 'Lounge', icon: Coffee, aktifJika: (p) => p.startsWith('/m/lounge') },
    { to: '/m/profil', label: 'Profil', icon: UserRound, aktifJika: (p) => p.startsWith('/m/profil') },
]

/** Header kaca: merek ringkas, tombol notifikasi, dan avatar. */
function Header({ onBuka }: { onBuka: () => void }) {
    const nama = useAuthStore((s) => s.auth.user?.name)
    const inisial = (nama ?? 'A').trim().charAt(0).toUpperCase()
    const jumlah = useQuery({
        queryKey: ['mobile-notif-jumlah'],
        queryFn: () => getNotifications(true),
        staleTime: 60_000,
        refetchInterval: 120_000,
    })
    const belumDibaca = (jumlah.data?.unread_count ?? 0) > 0
    return (
        <header
            className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
            <div className={`${MOBILE_CONTAINER_CLASS} flex h-16 items-center justify-between px-4`}>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={onBuka}
                        aria-label="Buka menu"
                        className="grid h-10 w-10 place-items-center rounded-full bg-muted/70 text-foreground transition-colors active:bg-muted"
                    >
                        <Menu className="h-[18px] w-[18px]" aria-hidden />
                    </button>
                    <Link to={'/m' as never} aria-label="arumanis Cianjur Space" className="flex items-center">
                        <img src="/logo-arumanis-cianjur-space.png" alt="arumanis Cianjur Space" className="h-14 w-14 object-contain" />
                    </Link>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        to={'/m/notifikasi' as never}
                        aria-label={belumDibaca ? 'Notifikasi, ada yang belum dibaca' : 'Notifikasi'}
                        className="relative grid h-10 w-10 place-items-center rounded-full bg-muted/70 text-foreground transition-colors active:bg-muted"
                    >
                        <Bell className="h-[18px] w-[18px]" aria-hidden />
                        {belumDibaca ? <span aria-hidden className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-brand ring-2 ring-background" /> : null}
                    </Link>
                    <Link
                        to={'/m/profil' as never}
                        aria-label="Akun"
                        className="grid h-10 w-10 place-items-center rounded-full bg-primary/15 text-sm font-bold text-primary ring-2 ring-background"
                    >
                        {inisial}
                    </Link>
                </div>
            </div>
        </header>
    )
}

/** Navigasi bawah berbentuk pil mengambang. Tab aktif menyala dengan latar dan label. */
function BottomNav() {
    const path = useLocation({ select: (l) => l.pathname })
    return (
        <nav
            aria-label="Navigasi utama"
            className="fixed inset-x-0 z-40 px-4"
            style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
        >
            {/* grid-cols-4: empat tab sama lebar (1fr), pusat tiap tab
                presisi merata; pill aktif mengisi kolomnya sendiri
                sehingga tidak menggeser posisi tab lain. */}
            <ul className={`${MOBILE_CONTAINER_CLASS} grid grid-cols-4 rounded-full border bg-background/85 p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl`}>
                {TABS.map((t) => {
                    const aktif = t.aktifJika(path)
                    const Icon = t.icon
                    return (
                        <li key={t.to}>
                            <Link
                                to={t.to as never}
                                aria-current={aktif ? 'page' : undefined}
                                className={`flex h-12 w-full flex-col items-center justify-center gap-0.5 rounded-full text-[11px] transition-colors ${aktif ? 'bg-primary-container font-bold text-primary' : 'font-medium text-muted-foreground'}`}
                            >
                                <Icon className={`h-[19px] w-[19px] ${aktif ? 'stroke-[2.4]' : ''}`} aria-hidden />
                                {t.label}
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </nav>
    )
}

/** Kerangka layar mobile: header kaca, konten, dan navigasi bawah pil. */
export function MobileShell({ children }: { children: ReactNode }) {
    const [menuBuka, setMenuBuka] = useState(false)
    const path = useLocation({ select: (l) => l.pathname })
    // Pencarian punya header kontekstual sendiri (seperti desain Stitch).
    // Scan dokumen layar penuh: tanpa header, navigasi bawah, dan padding.
    const layarPenuh = path.startsWith('/m/scan')
    const layarKontekstual = layarPenuh || path.startsWith('/m/cari') || path.startsWith('/m/notifikasi') || /^\/m\/proyek\/[^/]+/.test(path)
    const pakaiHeaderGlobal = !layarKontekstual
    const pakaiNav = !layarPenuh && !path.startsWith('/m/notifikasi')
    return (
        <div className="m-theme flex min-h-dvh flex-col">
            <ShellNative />
            {pakaiHeaderGlobal ? <Header onBuka={() => setMenuBuka(true)} /> : null}
            <MobileMenu open={menuBuka} onOpenChange={setMenuBuka} />
            {layarPenuh ? null : <StatusKoneksiAntrean />}
            <div
                className={pakaiNav ? 'flex-1' : 'flex-1 pb-6'}
                style={pakaiNav ? { paddingBottom: 'calc(7rem + env(safe-area-inset-bottom))' } : undefined}
            >
                {children}
            </div>
            {pakaiNav ? <BottomNav /> : null}
        </div>
    )
}
