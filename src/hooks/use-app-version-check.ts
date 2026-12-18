import { useCallback, useEffect, useRef, useState } from 'react'
import {
    dismissBuildUpdate,
    fetchRemoteBuildInfo,
    getDismissedBuildId,
    getEmbeddedBuildInfo,
    hardReloadApp,
    markReloadPending,
    RELOAD_PENDING_TTL_MS,
    rememberBuildId,
    shouldShowBuildUpdate,
    type AppBuildInfo,
} from '@/lib/app-cache'

type AppVersionState = {
    embedded: AppBuildInfo
    remote: AppBuildInfo | null
    /** Build baru yang menunggu keputusan pengguna; null bila tidak ada atau sudah ditunda. */
    updateAvailable: AppBuildInfo | null
    isChecking: boolean
    isReloading: boolean
}

type UseAppVersionCheckOptions = {
    /** Matikan pada jalur pemulihan error agar banner tidak bentrok dengan overlay. */
    enabled?: boolean
}

/**
 * Mendeteksi deploy baru tanpa memuat ulang aplikasi sendiri. Build baru hanya
 * disimpan sebagai updateAvailable untuk dimunculkan sebagai action Refresh;
 * reload baru berjalan bila pengguna menekan Refresh (refreshNow) dan build
 * yang ditunda lewat Nanti (dismissUpdate) tidak dimunculkan lagi.
 */
export function useAppVersionCheck({ enabled = true }: UseAppVersionCheckOptions = {}) {
    const reloadStarted = useRef(false)
    const reloadFailsafeId = useRef<number | null>(null)
    const [state, setState] = useState<AppVersionState>(() => ({
        embedded: getEmbeddedBuildInfo(),
        remote: null,
        updateAvailable: null,
        isChecking: false,
        isReloading: false,
    }))

    const refreshNow = useCallback(async () => {
        if (reloadStarted.current || import.meta.env.DEV) {
            return
        }

        reloadStarted.current = true
        markReloadPending()
        setState((current) => ({ ...current, isReloading: true }))
        // Aksi eksplisit pengguna: force melewati batas percobaan reload otomatis.
        const dimulai = await hardReloadApp({ force: true })
        if (!dimulai) {
            reloadStarted.current = false
            setState((current) => ({ ...current, isReloading: false }))
            return
        }

        // Pengaman bila reload ternyata tidak berpindah halaman: kembalikan
        // banner agar Refresh bisa ditekan lagi, bukan overlay tanpa akhir.
        reloadFailsafeId.current = window.setTimeout(() => {
            reloadStarted.current = false
            setState((current) => ({ ...current, isReloading: false }))
        }, RELOAD_PENDING_TTL_MS)
    }, [])

    useEffect(() => {
        return () => {
            if (reloadFailsafeId.current !== null) {
                window.clearTimeout(reloadFailsafeId.current)
            }
        }
    }, [])

    const dismissUpdate = useCallback(() => {
        setState((current) => {
            if (current.updateAvailable) {
                dismissBuildUpdate(current.updateAvailable.buildId)
            }
            return { ...current, updateAvailable: null }
        })
    }, [])

    const checkForUpdate = useCallback(async () => {
        if (!enabled || import.meta.env.DEV || reloadStarted.current) {
            return
        }

        setState((current) => ({ ...current, isChecking: true }))

        try {
            const embedded = getEmbeddedBuildInfo()
            const remote = await fetchRemoteBuildInfo()

            if (!remote) {
                setState((current) => ({
                    ...current,
                    embedded,
                    isChecking: false,
                }))
                return
            }

            rememberBuildId(remote.buildId)

            const tampilkan = shouldShowBuildUpdate(embedded, remote, getDismissedBuildId())

            setState((current) => ({
                embedded,
                remote,
                // Build yang sama tidak memunculkan banner berulang; build yang
                // sudah ditunda tidak dimunculkan lagi sampai deploy berikutnya.
                updateAvailable: tampilkan
                    ? (current.updateAvailable?.buildId === remote.buildId
                        ? current.updateAvailable
                        : remote)
                    : null,
                isChecking: false,
                isReloading: current.isReloading,
            }))
        } catch {
            setState((current) => ({ ...current, isChecking: false }))
        }
    }, [enabled])

    useEffect(() => {
        if (!enabled) {
            return
        }

        const initialDelayId = window.setTimeout(() => {
            void checkForUpdate()
        }, 5000)

        const intervalId = window.setInterval(() => {
            void checkForUpdate()
        }, 3 * 60 * 1000)

        const handleFocus = () => {
            void checkForUpdate()
        }

        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                void checkForUpdate()
            }
        }

        window.addEventListener('focus', handleFocus)
        document.addEventListener('visibilitychange', handleVisibility)

        return () => {
            window.clearTimeout(initialDelayId)
            window.clearInterval(intervalId)
            window.removeEventListener('focus', handleFocus)
            document.removeEventListener('visibilitychange', handleVisibility)
        }
    }, [checkForUpdate, enabled])

    return {
        ...state,
        checkForUpdate,
        refreshNow,
        dismissUpdate,
    }
}
