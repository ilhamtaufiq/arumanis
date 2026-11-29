import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { isReloadPending } from '@/lib/app-cache'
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

export function AppUpdateOverlay({ forceVisible = false }: AppUpdateOverlayProps) {
    const { isReloading } = useAppVersionCheck()
    const pending = useReloadPending(!forceVisible)
    const visible = forceVisible || isReloading || pending

    if (!visible) {
        return null
    }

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
