import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    hasNewBuildAvailable,
    isAssetLoadError,
    isChunkLoadError,
    isValidBuildId,
    MAX_AUTO_RELOAD_ATTEMPTS,
    shouldShowBuildUpdate,
} from '../app-cache'

describe('app-cache', () => {
    afterEach(() => {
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

    it('rejects placeholder build ids', () => {
        expect(isValidBuildId('dev')).toBe(false)
        expect(isValidBuildId('abc123')).toBe(true)
    })
})