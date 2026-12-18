import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, LogOut, Settings } from 'lucide-react'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { useAuthStore } from '@/stores/auth-stores'
import { Kartu } from '../components/mobile-ui'
import { MobileContainer } from '../components/MobileShell'

function namaPeran(r: unknown): string {
    return typeof r === 'string' ? r : ((r as { name?: string }).name ?? '')
}

/** Profil ringkas untuk ponsel: identitas, pintasan pengaturan, dan keluar yang dipisah jelas di bawah. */
export function ProfilScreen() {
    const user = useAuthStore((s) => s.auth.user)
    const [keluarBuka, setKeluarBuka] = useState(false)
    const inisial = (user?.name ?? 'A').trim().charAt(0).toUpperCase()
    const peran = (user?.roles ?? []).map(namaPeran).filter(Boolean)

    return (
        <MobileContainer as='main' className='flex flex-col gap-5 px-4 pt-4'>
            <h1 className="m-display text-3xl font-bold tracking-tight">Profil</h1>

            <Kartu className="flex items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-primary-container text-2xl font-bold text-primary">{inisial}</span>
                <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="truncate text-lg font-bold">{user?.name ?? 'Pengguna'}</h2>
                    {user?.email ? <p className="truncate text-sm text-muted-foreground">{user.email}</p> : null}
                    {peran.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                            {peran.map((p) => (
                                <span key={p} className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold capitalize">{p}</span>
                            ))}
                        </div>
                    ) : null}
                </div>
            </Kartu>

            <section aria-label="Pengaturan" className="overflow-hidden rounded-xl border border-border bg-card">
                <Link to={'/profile' as never} className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm font-semibold active:bg-muted">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-container text-primary">
                        <Settings className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="flex-1">Profil lengkap & pengaturan</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </Link>
            </section>

            <section aria-label="Keluar" className="pt-2">
                <button
                    type="button"
                    onClick={() => setKeluarBuka(true)}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-error-container text-sm font-bold text-on-error-container active:opacity-90"
                >
                    <LogOut className="h-5 w-5" aria-hidden />
                    Keluar dari akun
                </button>
            </section>

            <SignOutDialog open={keluarBuka} onOpenChange={setKeluarBuka} />
        </MobileContainer>
    )
}
