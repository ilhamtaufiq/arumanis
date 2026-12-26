import { Link, useLocation } from '@tanstack/react-router'
import { Briefcase, ChevronRight, Coffee, Home, ScanLine, TrendingUp, UserRound, type LucideIcon } from 'lucide-react'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useAuthStore } from '@/stores/auth-stores'
import { PengalihTema } from './PengalihTema'

type Item = { to: string; label: string; sub: string; icon: LucideIcon; aktifJika: (path: string) => boolean }

const MENU: Item[] = [
    { to: '/m', label: 'Beranda', sub: 'Ringkasan & tindak lanjut', icon: Home, aktifJika: (p) => p === '/m' || p === '/m/' },
    { to: '/m/proyek', label: 'Pekerjaan', sub: 'Semua paket AMS', icon: Briefcase, aktifJika: (p) => p.startsWith('/m/proyek') || p.startsWith('/m/cari') },
    { to: '/m/lounge', label: 'Lounge', sub: 'Obrolan & pengumuman', icon: Coffee, aktifJika: (p) => p.startsWith('/m/lounge') },
    { to: '/m/progres', label: 'Progres Fisik', sub: 'Rencana vs realisasi', icon: TrendingUp, aktifJika: (p) => p.startsWith('/m/progres') },
    { to: '/m/scan', label: 'Scan dokumen', sub: 'Jepret berlanjut, hasil bersih jadi PDF', icon: ScanLine, aktifJika: (p) => p.startsWith('/m/scan') },
    { to: '/m/profil', label: 'Profil', sub: 'Akun & pengaturan', icon: UserRound, aktifJika: (p) => p.startsWith('/m/profil') },
]

/**
 * Sidebar menu mobile. Dibuka dengan mengetuk logo arumanis di kiri
 * atas (tidak ada ikon hamburger) dan tertutup saat berpindah halaman.
 */
export function MobileMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const path = useLocation({ select: (l) => l.pathname })
    const user = useAuthStore((s) => s.auth.user)
    const peran = (user?.roles ?? []).filter(Boolean).join(', ')
    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="left"
                className="m-theme w-[85vw] max-w-80 gap-0 border-none bg-background p-0"
                style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
            >
                <SheetHeader className="p-5 pb-3 pr-14 text-left">
                    <SheetTitle className="sr-only">Menu arumanis</SheetTitle>
                    <SheetDescription className="sr-only">Pilih halaman</SheetDescription>
                    <div className="flex items-center gap-3" aria-hidden>
                        <img src="/logo-arumanis-cianjur-space.png" alt="" className="h-11 w-11 object-contain" />
                        <span className="m-display text-2xl font-extrabold tracking-tight">arumanis</span>
                    </div>
                </SheetHeader>

                <div className="mx-4 flex items-center gap-3 rounded-[26px] bg-card p-4 shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
                    <UserAvatar
                        className="m-grad-bg h-14 w-14 shrink-0 text-white"
                        fallbackClassName="m-grad-bg text-lg font-bold text-white"
                        avatar={user?.avatar}
                        avatarUrl={user?.avatar_url}
                        gender={user?.gender}
                        name={user?.name}
                        email={user?.email}
                        id={user?.id}
                    />
                    <div className="min-w-0">
                        <p className="truncate font-bold">{user?.name ?? 'Pengguna'}</p>
                        <p className="truncate text-sm capitalize text-muted-foreground">
                            {peran || user?.email || 'Bidang AMS'}
                        </p>
                    </div>
                </div>

                <nav aria-label="Menu utama" className="flex flex-col gap-2 overflow-y-auto p-4">
                    {MENU.map((m) => {
                        const aktif = m.aktifJika(path)
                        const Icon = m.icon
                        return (
                            <Link
                                key={m.to}
                                to={m.to as never}
                                onClick={() => onOpenChange(false)}
                                aria-current={aktif ? 'page' : undefined}
                                className={`flex min-h-16 items-center gap-3 rounded-[22px] px-4 py-3 transition-colors ${
                                    aktif
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-card text-foreground shadow-[0_3px_12px_rgba(20,20,20,0.06)] active:bg-muted'
                                }`}
                            >
                                <span
                                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${
                                        aktif ? 'bg-white/20 text-white' : 'bg-primary-container text-primary'
                                    }`}
                                >
                                    <Icon className="h-5 w-5" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block font-bold leading-tight">{m.label}</span>
                                    <span className={`block truncate text-xs ${aktif ? 'text-white/85' : 'text-muted-foreground'}`}>
                                        {m.sub}
                                    </span>
                                </span>
                                <ChevronRight className={`h-4 w-4 shrink-0 ${aktif ? 'text-white/85' : 'text-muted-foreground'}`} aria-hidden />
                            </Link>
                        )
                    })}
                </nav>

                <div className="mt-auto p-4 pt-2">
                    <p className="mb-2 px-1 text-xs font-bold text-muted-foreground">Tampilan</p>
                    <PengalihTema />
                    <p className="mt-4 text-center text-xs text-muted-foreground">arumanis · Air Minum & Sanitasi Cianjur</p>
                </div>
            </SheetContent>
        </Sheet>
    )
}
