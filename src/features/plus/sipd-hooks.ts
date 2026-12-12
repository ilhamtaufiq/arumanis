import { useQuery } from '@tanstack/react-query'

import { ApiError } from '@/lib/api-client'
import { resolveSipdBaseUrl } from '@/lib/sipd-config'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import {
    fetchSipdCachedRenja,
    fetchSipdServiceStatus,
    SIPD_IS_ANGGARAN_PENGANGGARAN,
} from '@/features/sipd-renja/api'

/** Link sync manual di SIPD Web (mode Penganggaran), sama seperti halaman klasik. */
export const SIPD_WEB_PENGANGGARAN_URL = `${resolveSipdBaseUrl({
    configuredUrl: import.meta.env.VITE_SIPD_WEB_URL,
    isProduction: import.meta.env.PROD,
})}/renja?is_anggaran=1`

/**
 * Query cache SIPD Penganggaran — queryKey sama dengan halaman klasik agar
 * cache react-query berbagi. Tidak dijalankan untuk user belum ditugaskan.
 */
export function useSipdRenjaQuery(enabled = true) {
    const { tahunAnggaran } = useAppSettingsValues()
    const akses = useAksesBidang()
    const tahun = tahunAnggaran ? Number(tahunAnggaran) : undefined
    const query = useQuery({
        queryKey: ['sipd-cached-penganggaran', tahun, SIPD_IS_ANGGARAN_PENGANGGARAN],
        queryFn: () =>
            fetchSipdCachedRenja({
                ...(tahun ? { tahun } : {}),
                is_anggaran: SIPD_IS_ANGGARAN_PENGANGGARAN,
            }),
        retry: false,
        enabled: enabled && akses.mode !== 'belum-ditugaskan',
    })
    return { query, tahun, tahunAnggaran }
}

export function useSipdStatusQuery(enabled = true) {
    const akses = useAksesBidang()
    return useQuery({
        queryKey: ['sipd-service-status'],
        queryFn: fetchSipdServiceStatus,
        retry: false,
        enabled: enabled && akses.mode !== 'belum-ditugaskan',
    })
}

/** Klasifikasi error upstream SIPD — makna sama seperti halaman klasik. */
export function pesanErrorSipd(error: unknown): { judul: string; saran: string } {
    const apiError = error instanceof ApiError ? error : null
    const data = apiError?.data as { code?: string; cloudflare_error?: boolean } | undefined
    const code = data?.code
    if (data?.cloudflare_error) {
        return {
            judul: 'Server Arumanis tidak merespons ke Cloudflare (502).',
            saran: 'Periksa runtime env BFF Arumanis dan service SIPD (SIPD_SERVICE_TOKEN harus sama, SIPD_BASE_URL mengarah ke sipd-lite), lalu redeploy kedua service.',
        }
    }
    if (code === 'SIPD_SERVICE_TOKEN_MISSING') {
        return {
            judul: 'SIPD_SERVICE_TOKEN belum dikonfigurasi di server Arumanis.',
            saran: 'Tambahkan SIPD_SERVICE_TOKEN yang sama di runtime env BFF Arumanis dan service SIPD, lalu redeploy.',
        }
    }
    if (
        apiError &&
        (apiError.status === 502 ||
            code === 'SIPD_UPSTREAM_UNAUTHORIZED' ||
            code === 'SIPD_UPSTREAM_UNAVAILABLE' ||
            code === 'SIPD_UPSTREAM_ERROR' ||
            code === 'SIPD_PROXY_FAILED')
    ) {
        return {
            judul: 'Layanan SIPD tidak bisa dihubungi atau menolak akses.',
            saran: 'Pastikan service SIPD berjalan, token layanan sama di BFF dan service SIPD, dan sesi SIPD Web masih login — buka Sync di SIPD Web untuk memeriksa.',
        }
    }
    if (apiError && (apiError.status === 401 || apiError.status === 503)) {
        return {
            judul: 'Sesi tidak valid atau akses SIPD ditolak.',
            saran: 'Coba masuk ulang dan pastikan sesi Arumanis masih aktif.',
        }
    }
    return {
        judul: error instanceof Error ? error.message : 'Data SIPD gagal dimuat.',
        saran: 'Pastikan layanan SIPD berjalan, lalu muat ulang halaman ini.',
    }
}

