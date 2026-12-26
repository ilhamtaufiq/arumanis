import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Globe, LogOut, RefreshCw, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { logout } from '@/features/auth/api'
import { fetchSession, invalidateSessionCache } from '@/lib/auth-session'
import { isAdminUser } from '@/lib/auth-utils'
import { useAuthStore } from '@/stores/auth-stores'
import { apakahNative } from '../lib/native-shell'

/**
 * Halaman untuk user yang sudah masuk tetapi bukan admin: arumanis
 * mobile hanya bisa dibuka admin. Di luar shell /m (rute /m-dibatasi)
 * agar tidak ada tab/menu mobile yang tampil. Keluar diarahkan ke
 * login mobile (/masuk) supaya bisa ganti akun admin; tombol versi
 * web hanya tampil di browser, bukan di aplikasi native.
 */
export function AksesDibatasiScreen() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { auth } = useAuthStore()
    const [sedangCek, setSedangCek] = useState(false)
    const [sedangKeluar, setSedangKeluar] = useState(false)

    const cobaLagi = async () => {
        setSedangCek(true)
        try {
            const session = await fetchSession({ force: true })
            if (!session?.user) {
                navigate({ to: '/masuk', search: { redirect: '/m' }, replace: true })
                return
            }
            if (isAdminUser(session.user.roles)) {
                navigate({ to: '/m', replace: true })
                return
            }
            toast.info('Akses Anda masih dibatasi. Silakan hubungi admin.')
        } finally {
            setSedangCek(false)
        }
    }

    const keluar = async () => {
        setSedangKeluar(true)
        try {
            await logout()
        } catch {
            // Tetap bersihkan state lokal meski request gagal
        } finally {
            auth.reset()
            invalidateSessionCache()
            // Buang cache data user yang keluar agar tidak tampil untuk user berikutnya.
            queryClient.clear()
            setSedangKeluar(false)
            navigate({ to: '/masuk', search: { redirect: '/m' }, replace: true })
        }
    }

    return (
        <main className="m-theme mx-auto flex min-h-dvh w-full max-w-md flex-col sm:max-w-xl">
            <section
                aria-hidden
                className="relative overflow-hidden px-6 pb-16"
                style={{
                    paddingTop: 'calc(2.5rem + env(safe-area-inset-top))',
                    background: 'linear-gradient(165deg, #ff5a1f 0%, #ff8a1f 45%, #ffb01f 78%, #ffd23d 100%)',
                }}
            >
                <div className="absolute -left-16 -top-10 h-56 w-56 rounded-full bg-white/15" />
                <div className="absolute right-[-4.5rem] top-16 h-64 w-64 rounded-full bg-[#ff3d00]/25" />
                <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/20" />
                <div className="relative flex items-center gap-2">
                    <span className="grid h-14 w-14 place-items-center rounded-full bg-white/95 shadow-[0_8px_20px_rgba(0,0,0,0.15)]">
                        <img src="/logo-arumanis-cianjur-space.png" alt="" className="h-11 w-11 object-contain" />
                    </span>
                    <span className="m-display text-2xl font-extrabold tracking-tight text-white">arumanis</span>
                </div>
            </section>

            <section
                aria-label="Akses dibatasi"
                className="relative z-10 mx-4 -mt-10 flex flex-col gap-5 rounded-[28px] bg-card p-6 shadow-[0_16px_40px_rgba(20,20,20,0.14)]"
            >
                <span className="grid h-16 w-16 place-items-center rounded-full bg-error-container text-on-error-container">
                    <ShieldAlert className="h-8 w-8" aria-hidden />
                </span>
                <div>
                    <h1 className="m-display text-2xl font-extrabold tracking-tight">
                        Mohon maaf, akses Anda dibatasi.
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        Silakan hubungi admin. arumanis mobile saat ini hanya bisa dibuka oleh admin
                        {auth.user?.email ? (
                            <>
                                , sedangkan akun <strong className="text-foreground">{auth.user.email}</strong> belum
                                memiliki akses admin
                            </>
                        ) : null}
                        .
                    </p>
                </div>

                <div className="flex flex-col gap-3">
                    <button
                        type="button"
                        onClick={cobaLagi}
                        disabled={sedangCek || sedangKeluar}
                        className="m-cta-bg flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-base font-bold text-white transition-opacity active:opacity-90 disabled:opacity-60"
                    >
                        <RefreshCw className={`h-5 w-5 ${sedangCek ? 'animate-spin' : ''}`} aria-hidden />
                        {sedangCek ? 'Memeriksa akses...' : 'Coba lagi'}
                    </button>

                    {!apakahNative() ? (
                        <Link
                            to="/lounge"
                            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full border border-border text-base font-bold transition-colors active:bg-muted"
                        >
                            <Globe className="h-5 w-5" aria-hidden />
                            Buka versi web
                        </Link>
                    ) : null}

                    <button
                        type="button"
                        onClick={keluar}
                        disabled={sedangCek || sedangKeluar}
                        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-error-container text-base font-bold text-on-error-container transition-opacity active:opacity-90 disabled:opacity-60"
                    >
                        <LogOut className="h-5 w-5" aria-hidden />
                        {sedangKeluar ? 'Keluar...' : 'Keluar dari akun'}
                    </button>
                </div>
            </section>

            <p
                className="px-6 pt-8 text-center text-xs text-muted-foreground"
                style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}
            >
                arumanis · Air Minum & Sanitasi Cianjur
            </p>
        </main>
    )
}
