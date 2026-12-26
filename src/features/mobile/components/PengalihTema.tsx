import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/context/theme-provider'
import { cn } from '@/lib/utils'

/**
 * Pengalih mode terang/gelap /m. Memakai ThemeProvider aplikasi yang
 * sudah ada: pilihan bertahan di cookie dan berlaku juga di web.
 * Keadaan awal mengikuti sistem sampai pengguna memilih sendiri.
 */
export function PengalihTema({ className }: { className?: string }) {
    const { theme, resolvedTheme, setTheme } = useTheme()
    const gelap = resolvedTheme === 'dark'
    return (
        <div className={className}>
            <div
                role="group"
                aria-label="Mode tampilan"
                className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1"
            >
                <button
                    type="button"
                    aria-pressed={!gelap}
                    onClick={() => setTheme('light')}
                    className={cn(
                        'flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-bold transition-colors',
                        !gelap ? 'm-cta-bg text-white' : 'text-muted-foreground active:bg-card',
                    )}
                >
                    <Sun className="h-4 w-4" aria-hidden />
                    Terang
                </button>
                <button
                    type="button"
                    aria-pressed={gelap}
                    onClick={() => setTheme('dark')}
                    className={cn(
                        'flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-bold transition-colors',
                        gelap ? 'bg-primary text-primary-foreground' : 'text-muted-foreground active:bg-card',
                    )}
                >
                    <Moon className="h-4 w-4" aria-hidden />
                    Gelap
                </button>
            </div>
            {theme !== 'system' ? (
                <button
                    type="button"
                    onClick={() => setTheme('system')}
                    className="mt-1 min-h-9 px-2 text-xs font-semibold text-primary"
                >
                    Ikuti pengaturan sistem
                </button>
            ) : (
                <p className="mt-1 px-2 text-xs text-muted-foreground">Saat ini mengikuti pengaturan sistem.</p>
            )}
        </div>
    )
}
