import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    buildRecoveryUrl,
    clearReloadPendingOnBoot,
    hasNewBuildAvailable,
    isAssetLoadError,
    isChunkLoadError,
    isReloadPending,
    isValidBuildId,
    markReloadPending,
    MAX_AUTO_RELOAD_ATTEMPTS,
    RELOAD_ATTEMPT_KEY,
    RELOAD_PENDING_KEY,
    RELOAD_PENDING_TTL_MS,
    shouldShowBuildUpdate,
} from '../app-cache'

describe('app-cache', () => {
    beforeEach(() => {
        sessionStorage.clear()
    })

    afterEach(() => {
        sessionStorage.clear()
        vi.unstubAllEnvs()
    })

    it('detects chunk load errors', () => {
        expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module'))).toBe(true)
        expect(isChunkLoadError(new Error('Importing a module script failed'))).toBe(true)
        expect(isChunkLoadError(new Error('Something else'))).toBe(false)
    })

    it('detects broader asset load errors', () => {
        expect(isAssetLoadError(new Error('Failed to fetch dynamically imported module'))).toBe(true)
        expect(isAssetLoadError(new Error('Expected a JavaScript module script but the server responded with a MIME type of text/html'))).toBe(true)
        expect(isAssetLoadError(new Error('Network down'))).toBe(false)
    })

    it('detects new builds from remote manifest', () => {
        vi.stubEnv('DEV', false)

        const embedded = { version: '0.4.0', buildId: 'abc123', builtAt: '' }
        const remote = { version: '0.4.0', buildId: 'xyz789', builtAt: '' }

        expect(hasNewBuildAvailable(embedded, remote)).toBe(true)
        expect(hasNewBuildAvailable(embedded, embedded)).toBe(false)
        expect(hasNewBuildAvailable(embedded, { ...remote, buildId: 'dev' })).toBe(false)
    })

    it('shows refresh action only for a new build that was not dismissed', () => {
        vi.stubEnv('DEV', false)

        const embedded = { version: '0.4.0', buildId: 'abc123', builtAt: '' }
        const remote = { version: '0.4.0', buildId: 'xyz789', builtAt: '' }
        const deployBerikutnya = { version: '0.4.0', buildId: 'def456', builtAt: '' }

        // Build baru dan belum ditunda: action Refresh dimunculkan.
        expect(shouldShowBuildUpdate(embedded, remote, null)).toBe(true)
        // Build yang sama sudah ditunda lewat Nanti: tidak dimunculkan lagi.
        expect(shouldShowBuildUpdate(embedded, remote, 'xyz789')).toBe(false)
        // Deploy berikutnya buildId-nya beda: dimunculkan lagi.
        expect(shouldShowBuildUpdate(embedded, deployBerikutnya, 'xyz789')).toBe(true)
        // Build sama dengan yang berjalan: tidak ada action.
        expect(shouldShowBuildUpdate(embedded, embedded, null)).toBe(false)
    })

    it('never shows refresh action in dev mode', () => {
        vi.stubEnv('DEV', true)

        const embedded = { version: '0.4.0', buildId: 'abc123', builtAt: '' }
        const remote = { version: '0.4.0', buildId: 'xyz789', builtAt: '' }

        expect(shouldShowBuildUpdate(embedded, remote, null)).toBe(false)
    })

    it('limits automatic reload attempts', () => {
        expect(MAX_AUTO_RELOAD_ATTEMPTS).toBeGreaterThan(0)
    })

    it('reads a fresh reload pending flag as pending', () => {
        markReloadPending()

        expect(isReloadPending()).toBe(true)
        expect(Number(sessionStorage.getItem(RELOAD_PENDING_KEY))).toBeGreaterThan(1)
    })

    it('expires and clears a reload pending flag older than its TTL', () => {
        sessionStorage.setItem(RELOAD_PENDING_KEY, String(Date.now() - RELOAD_PENDING_TTL_MS - 1))

        expect(isReloadPending()).toBe(false)
        expect(sessionStorage.getItem(RELOAD_PENDING_KEY)).toBeNull()
    })

    it('expires and clears the legacy reload pending flag without a timestamp', () => {
        sessionStorage.setItem(RELOAD_PENDING_KEY, '1')

        expect(isReloadPending()).toBe(false)
        expect(sessionStorage.getItem(RELOAD_PENDING_KEY)).toBeNull()
    })

    it('clears only the pending flag on boot and keeps the attempt counter', () => {
        markReloadPending()
        sessionStorage.setItem(RELOAD_ATTEMPT_KEY, '2')

        clearReloadPendingOnBoot()

        expect(sessionStorage.getItem(RELOAD_PENDING_KEY)).toBeNull()
        expect(sessionStorage.getItem(RELOAD_ATTEMPT_KEY)).toBe('2')
    })

    it('mengarahkan pemulihan reload shell native dari rute dalam /m ke /m', () => {
        // Muat ulang main-frame ke rute dalam bisa jatuh ke halaman
        // offline shell Capacitor; /m adalah URL awal shell.
        expect(buildRecoveryUrl('https://arumanis.cianjur.space/m/proyek', true, 'abc'))
            .toBe('https://arumanis.cianjur.space/m?_cb=abc')
        expect(buildRecoveryUrl('https://arumanis.cianjur.space/m/lounge?x=1#y', true, 'abc'))
            .toBe('https://arumanis.cianjur.space/m?_cb=abc')
        expect(buildRecoveryUrl('https://arumanis.cianjur.space/m/proyek/123', true, 'abc'))
            .toBe('https://arumanis.cianjur.space/m?_cb=abc')
    })

    it('mempertahankan URL saat ini di browser biasa dan di beranda /m', () => {
        expect(buildRecoveryUrl('https://arumanis.cianjur.space/m/proyek', false, 'abc'))
            .toBe('https://arumanis.cianjur.space/m/proyek?_cb=abc')
        expect(buildRecoveryUrl('https://arumanis.cianjur.space/m', true, 'abc'))
            .toBe('https://arumanis.cianjur.space/m?_cb=abc')
        expect(buildRecoveryUrl('https://arumanis.cianjur.space/dashboard?_reload=1', true, 'abc'))
            .toBe('https://arumanis.cianjur.space/dashboard?_cb=abc')
    })

    it('rejects placeholder build ids', () => {
        expect(isValidBuildId('dev')).toBe(false)
        expect(isValidBuildId('abc123')).toBe(true)
    })
})