/**
 * Sumber unduhan APK halaman /mobile.
 *
 * Utama: rilis terbaru GitHub lewat BFF (`GET /bff/mobile-apk`).
 * Cadangan: URL APK di Pengaturan aplikasi (app-settings
 * `mobile_apk_url`), dipakai bila GitHub tidak terjangkau, belum ada
 * rilis stabil, atau rilisnya tidak memuat asset APK.
 */

export interface MobileApkGithubInfo {
    available: boolean
    source: 'github-release' | null
    version: string | null
    file_name: string | null
    download_url: string | null
    size_bytes: number | null
    published_at: string | null
    release_url: string | null
}

export type MobileApkDownload =
    | {
          source: 'github-release'
          url: string
          version: string | null
          sizeBytes: number | null
          publishedAt: string | null
      }
    | { source: 'pengaturan'; url: string }

export function isValidHttpsUrl(value: string | null | undefined): boolean {
    if (!value?.trim()) return false
    try {
        return new URL(value.trim()).protocol === 'https:'
    } catch {
        return false
    }
}

export function resolveMobileApkDownload(
    github: MobileApkGithubInfo | null,
    fallbackUrl: string | null | undefined,
): MobileApkDownload | null {
    if (github?.available && isValidHttpsUrl(github.download_url)) {
        return {
            source: 'github-release',
            url: github.download_url as string,
            version: github.version,
            sizeBytes: github.size_bytes,
            publishedAt: github.published_at,
        }
    }
    if (isValidHttpsUrl(fallbackUrl)) {
        return { source: 'pengaturan', url: (fallbackUrl as string).trim() }
    }
    return null
}

export async function fetchMobileApkGithubInfo(): Promise<MobileApkGithubInfo | null> {
    try {
        const response = await fetch('/bff/mobile-apk')
        if (!response.ok) return null
        return (await response.json()) as MobileApkGithubInfo
    } catch {
        return null
    }
}

export function formatApkSize(sizeBytes: number | null): string | null {
    if (!sizeBytes || sizeBytes <= 0) return null
    const mb = sizeBytes / (1024 * 1024)
    return `${mb.toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`
}

export function formatReleaseDate(publishedAt: string | null): string | null {
    if (!publishedAt) return null
    const date = new Date(publishedAt)
    if (Number.isNaN(date.getTime())) return null
    return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })
}
