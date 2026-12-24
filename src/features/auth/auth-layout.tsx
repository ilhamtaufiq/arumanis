import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { AruMascot } from '@/features/landing-v2/components/hero-aru'

type AuthLayoutProps = {
    children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
    const { logoUrl, appName } = useAppSettingsValues()
    const finalLogo = logoUrl || '/arumanis.svg'

    return (
        <div className='min-h-svh bg-background text-foreground lg:grid lg:grid-cols-2'>
            {/* Kiri: form login */}
            <div className='flex flex-col items-center justify-center px-4 py-8 sm:p-10'>
                <div className='w-full max-w-[400px]'>
                    <div className='mb-6 flex items-center justify-center gap-3 lg:hidden'>
                        <img
                            src={finalLogo}
                            alt={appName || 'App Logo'}
                            className='h-12 w-auto sm:h-14'
                            fetchPriority="high"
                            loading="eager"
                            decoding="async"
                        />
                        <AruMascot className='relative w-20 sm:w-24' />
                    </div>
                    <div className='rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8'>
                        {children}
                    </div>
                </div>
            </div>

            {/* Kanan: Aru sebagai dekorasi, klik mengganti pose */}
            <div className='relative hidden min-h-svh flex-col items-center justify-center gap-8 overflow-hidden border-l border-border bg-muted/40 px-10 lg:flex'>
                <AruMascot className='relative w-[280px] xl:w-[340px]' />
                <div className='relative z-10 text-center'>
                    <p className='font-display text-4xl font-bold tracking-tight text-foreground'>
                        {appName || 'arumanis'}
                    </p>
                    <p className='mt-2 text-sm text-muted-foreground'>
                        Air Minum & Sanitasi Kabupaten Cianjur
                    </p>
                </div>
            </div>
        </div>
    )
}
