import { describe, expect, it } from 'vitest'
import {
    formatApkSize,
    isValidHttpsUrl,
    resolveMobileApkDownload,
    type MobileApkGithubInfo,
} from './mobile-apk'

const GITHUB: MobileApkGithubInfo = {
    available: true,
    source: 'github-release',
    version: 'v1.2.0',
    file_name: 'arumanis-1.2.0-universal.apk',
    download_url:
        'https://github.com/ilhamtaufiq/arumanis/releases/download/v1.2.0/arumanis-1.2.0-universal.apk',
    size_bytes: 12_500_000,
    published_at: '2026-12-26T05:00:00Z',
    release_url: 'https://github.com/ilhamtaufiq/arumanis/releases/tag/v1.2.0',
}

const FALLBACK = 'https://contoh.test/arumanis.apk'

describe('resolveMobileApkDownload', () => {
    it('mengutamakan GitHub Release di atas URL pengaturan', () => {
        const download = resolveMobileApkDownload(GITHUB, FALLBACK)
        expect(download?.source).toBe('github-release')
        expect(download?.url).toBe(GITHUB.download_url)
    })

    it('jatuh ke URL pengaturan bila GitHub belum ada rilis', () => {
        const download = resolveMobileApkDownload(
            { ...GITHUB, available: false, download_url: null },
            FALLBACK,
        )
        expect(download).toEqual({ source: 'pengaturan', url: FALLBACK })
    })

    it('jatuh ke URL pengaturan bila BFF GitHub gagal dihubungi', () => {
        expect(resolveMobileApkDownload(null, FALLBACK)?.source).toBe('pengaturan')
    })

    it('dua-duanya kosong berarti APK belum tersedia', () => {
        expect(resolveMobileApkDownload(null, '')).toBeNull()
        expect(resolveMobileApkDownload(null, undefined)).toBeNull()
        expect(
            resolveMobileApkDownload({ ...GITHUB, available: false }, '  '),
        ).toBeNull()
    })

    it('menolak URL cadangan bukan https', () => {
        expect(resolveMobileApkDownload(null, 'http://contoh.test/a.apk')).toBeNull()
        expect(resolveMobileApkDownload(null, 'bukan-url')).toBeNull()
    })
})

describe('isValidHttpsUrl dan formatApkSize', () => {
    it('memvalidasi URL https', () => {
        expect(isValidHttpsUrl(FALLBACK)).toBe(true)
        expect(isValidHttpsUrl('')).toBe(false)
        expect(isValidHttpsUrl(null)).toBe(false)
    })

    it('memformat ukuran MB Bahasa Indonesia', () => {
        expect(formatApkSize(12_500_000)).toContain('MB')
        expect(formatApkSize(null)).toBeNull()
        expect(formatApkSize(0)).toBeNull()
    })
})
