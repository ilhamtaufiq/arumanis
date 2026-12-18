import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isReloadPending, RELOAD_PENDING_TTL_MS } from '@/lib/app-cache'
import { useAppVersionCheck } from '@/hooks/use-app-version-check'

type AppUpdateOverlayProps = {
    forceVisible?: boolean
}

/** Flag reload disimpan di sessionStorage dan dihapus lewat timer, jadi perlu dibaca ulang berkala. */
function useReloadPending(aktif: boolean): boolean {
    const [pending, setPending] = useState(() => isReloadPending())

    useEffect(() => {
        if (!aktif) return
        setPending(isReloadPending())
        const id = window.setInterval(() => setPending(isReloadPending()), 500)
        return () => window.clearInterval(id)
    }, [aktif])

    return pending
}

/**
 * Pengaman terakhir overlay: reload yang sah selesai jauh sebelum batas ini.
 * Bila halaman masih di sini setelah batasnya, reload dianggap tidak jadi
 * berpindah dan overlay menyerah, apa pun sumber pemicunya.
 */
function useOverlayFailsafe(aktif: boolean): boolean {
    const [kedaluwarsa, setKedaluwarsa] = useState(false)

    useEffect(() => {
        if (!aktif) {
            setKedaluwarsa(false)
            return
        }
        const id = window.setTimeout(() => setKedaluwarsa(true), RELOAD_PENDING_TTL_MS)
        return () => window.clearTimeout(id)
    }, [aktif])

    return kedaluwarsa
}

export function AppUpdateOverlay({ forceVisible = false }: AppUpdateOverlayProps) {
    // Jalur pemulihan error (forceVisible) tidak ikut memeriksa versi, supaya
    // banner deploy baru tidak bentrok dengan overlay pemulihan.
    const { isReloading, updateAvailable, refreshNow, dismissUpdate } = useAppVersionCheck({
        enabled: !forceVisible,
    })
    const pending = useReloadPending(!forceVisible)
    const dimintaTampil = forceVisible || isReloading || pending
    const failsafeKedaluwarsa = useOverlayFailsafe(dimintaTampil)
    const visible = dimintaTampil && !failsafeKedaluwarsa

    if (visible) {
        return (
            <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm">
                <div className="flex items-center gap-3 rounded-xl border bg-card px-5 py-4 shadow-lg">
                    <RefreshCw className="h-5 w-5 animate-spin text-primary" />
                    <div>
                        <p className="text-sm font-semibold">Memperbarui aplikasi</p>
                        <p className="text-xs text-muted-foreground">Versi terbaru sedang dimuat...</p>
                    </div>
                </div>
            </div>
        )
    }

    if (!updateAvailable) {
        return null
    }

    // Deploy baru tidak memuat ulang sendiri: pengguna yang menentukan kapan
    // refresh, supaya isian form yang belum disimpan tidak hilang.
    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[150] rounded-xl border bg-card p-4 shadow-lg sm:inset-x-auto sm:right-4 sm:max-w-sm"
        >
            <p className="text-sm font-semibold">Versi baru tersedia</p>
            <p className="mt-1 text-xs text-muted-foreground">
                Aplikasi sudah diperbarui. Simpan pekerjaan Anda, lalu tekan Refresh untuk memakai versi terbaru.
            </p>
            <div className="mt-3 flex gap-2">
                <Button
                    type="button"
                    className="min-h-11 flex-1 sm:flex-none"
                    onClick={() => void refreshNow()}
                >
                    <RefreshCw className="h-4 w-4" />
                    Refresh
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 flex-1 sm:flex-none"
                    onClick={dismissUpdate}
                >
                    Nanti
                </Button>
            </div>
        </div>
    )
}
