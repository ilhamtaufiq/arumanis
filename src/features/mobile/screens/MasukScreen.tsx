import { UserAuthForm } from '@/features/auth/sign-in/components/user-auth-form'

/**
 * Login mobile ala onboarding referensi: hero gradien oranye-kuning
 * dengan lingkaran besar, lalu kartu form. Cara masuk tetap yang
 * existing (Google di atas, lalu email dan kata sandi) dan logikanya
 * sama dengan web; gaya form diatur lewat lingkup .m-masuk di
 * mobile-theme.css (CTA hitam pil dengan lingkaran panah oranye).
 */
export function MasukScreen({ redirect }: { redirect?: string }) {
    return (
        <main className="m-theme m-masuk mx-auto flex min-h-dvh w-full max-w-md flex-col sm:max-w-xl">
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
                <div className="relative flex flex-col gap-5">
                    <div className="flex items-center gap-2">
                        <span className="grid h-14 w-14 place-items-center rounded-full bg-white/95 shadow-[0_8px_20px_rgba(0,0,0,0.15)]">
                            <img src="/logo-arumanis-cianjur-space.png" alt="" className="h-11 w-11 object-contain" />
                        </span>
                        <span className="m-display text-2xl font-extrabold tracking-tight text-white">arumanis</span>
                    </div>
                    <div>
                        <h1 className="m-display text-[38px] font-extrabold leading-[1.08] tracking-tight text-[#111111]">
                            Pantau pekerjaan,
                            <br />
                            tanpa ribet.
                        </h1>
                        <p className="mt-2 max-w-[30ch] text-[15px] font-medium text-[#111111]/70">
                            Masuk untuk melihat paket, progres lapangan, dan foto dokumentasi dari ponsel Anda.
                        </p>
                    </div>
                </div>
            </section>

            <section
                aria-label="Formulir masuk"
                className="relative z-10 mx-4 -mt-10 flex flex-col gap-5 rounded-[28px] bg-card p-6 shadow-[0_16px_40px_rgba(20,20,20,0.14)]"
            >
                <div>
                    <h2 className="m-display text-2xl font-extrabold tracking-tight">Masuk</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Lanjut dengan Google atau email Anda.</p>
                </div>
                <UserAuthForm redirectTo={redirect} />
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
