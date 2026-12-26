import { useState, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { Bell, Coffee, Briefcase, Home, UserRound, type LucideIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { UserAvatar } from '@/components/shared/UserAvatar'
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

/**
 * Header layar utama: pil logo arumanis di kiri atas adalah tombol
 * sidebar (tidak ada ikon hamburger), lonceng dan avatar di kanan.
 */
function Header({ onBuka }: { onBuka: () => void }) {
    const user = useAuthStore((s) => s.auth.user)
    const jumlah = useQuery({
        queryKey: ['mobile-notif-jumlah'],
        queryFn: () => getNotifications(true),
        staleTime: 60_000,
        refetchInterval: 120_000,
    })
    const belumDibaca = jumlah.data?.unread_count ?? 0
    return (
        <header
            className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
            <div className={`${MOBILE_CONTAINER_CLASS} flex h-[72px] items-center justify-between px-4`}>
                <button
                    type="button"
                    onClick={onBuka}
                    aria-label="Buka menu arumanis"
                    className="flex min-h-12 items-center gap-1.5 rounded-full bg-card py-1 pl-1.5 pr-5 shadow-[0_3px_12px_rgba(20,20,20,0.08)] transition-colors active:bg-muted"
                >
                    <img src="/logo-arumanis-cianjur-space.png" alt="" aria-hidden className="h-10 w-10 object-contain" />
                    <span className="m-display text-xl font-extrabold tracking-tight">arumanis</span>
                </button>
                <div className="flex items-center gap-2.5">
                    <Link
                        to={'/m/notifikasi' as never}
                        aria-label={belumDibaca > 0 ? `Notifikasi, ${belumDibaca} belum dibaca` : 'Notifikasi'}
                        className="relative grid h-12 w-12 place-items-center rounded-full bg-card text-foreground shadow-[0_3px_12px_rgba(20,20,20,0.08)] transition-colors active:bg-muted"
                    >
                        <Bell className="h-5 w-5" aria-hidden />
                        {belumDibaca > 0 ? (
                            <span
                                aria-hidden
                                className="absolute -right-0.5 -top-0.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold tabular-nums text-primary-foreground ring-2 ring-background"
                            >
                                {belumDibaca > 99 ? '99+' : belumDibaca}
                            </span>
                        ) : null}
                    </Link>
                    <Link to={'/m/profil' as never} aria-label="Profil" className="shrink-0">
                        <UserAvatar
                            className="m-grad-bg h-12 w-12 text-white shadow-[0_3px_12px_rgba(20,20,20,0.12)]"
                            fallbackClassName="m-grad-bg text-base font-bold text-white"
                            avatar={user?.avatar}
                            avatarUrl={user?.avatar_url}
                            gender={user?.gender}
                            name={user?.name}
                            email={user?.email}
                            id={user?.id}
                        />
                    </Link>
                </div>
            </div>
        </header>
    )
}

/**
 * Navigasi bawah gaya referensi: pil melayang hitam pekat, ikon saja
 * tanpa label. Tab aktif lingkaran oranye penuh berikon putih di
 * tengah kolomnya; tiap tab punya aria-label.
 */
function BottomNav() {
    const path = useLocation({ select: (l) => l.pathname })
    return (
        <nav
            aria-label="Navigasi utama"
            className="fixed inset-x-0 z-40 px-4"
            style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
        >
            {/* grid-cols-4: empat tab sama lebar (1fr), pusat tiap tab
                presisi merata; lingkaran aktif berukuran tetap di
                tengah kolomnya sehingga tidak menggeser tab lain. */}
            <ul className={`${MOBILE_CONTAINER_CLASS} m-nav-bg grid grid-cols-4 rounded-full p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.28)]`}>
                {TABS.map((t) => {
                    const aktif = t.aktifJika(path)
                    const Icon = t.icon
                    return (
                        <li key={t.to}>
                            <Link
                                to={t.to as never}
                                aria-label={t.label}
                                aria-current={aktif ? 'page' : undefined}
                                className="flex h-12 w-full items-center justify-center rounded-full"
                            >
                                <span
                                    className={`grid h-12 w-12 place-items-center rounded-full transition-colors ${
                                        aktif ? 'bg-primary text-white' : 'text-white/70'
                                    }`}
                                >
                                    <Icon className={`h-[22px] w-[22px] ${aktif ? 'stroke-[2.4]' : ''}`} aria-hidden />
                                </span>
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </nav>
    )
}

/** Kerangka layar mobile: header pil logo, konten, dan navigasi bawah pil hitam. */
export function MobileShell({ children }: { children: ReactNode }) {
    const [menuBuka, setMenuBuka] = useState(false)
    const path = useLocation({ select: (l) => l.pathname })
    // Pencarian punya header kontekstual sendiri.
    // Scan dokumen layar penuh: tanpa header, navigasi bawah, dan
    // padding, serta token lama (.m-scan) karena halaman itu tidak
    // ikut redesain.
    const layarPenuh = path.startsWith('/m/scan')
    const layarKontekstual = layarPenuh || path.startsWith('/m/cari') || path.startsWith('/m/notifikasi') || /^\/m\/proyek\/[^/]+/.test(path)
    const pakaiHeaderGlobal = !layarKontekstual
    const pakaiNav = !layarPenuh && !path.startsWith('/m/notifikasi')
    return (
        <div className={`m-theme flex min-h-dvh flex-col ${layarPenuh ? 'm-scan' : ''}`}>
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
