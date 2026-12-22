import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/auth-session', () => ({
    fetchSession: vi.fn(async () => null),
    invalidateSessionCache: vi.fn(),
}))

import { requireAuthenticatedSession } from '@/lib/route-auth'

afterEach(() => {
    window.history.replaceState(null, '', '/')
})

describe('requireAuthenticatedSession', () => {
    it('preserves query string in sign-in redirect so bookmarklet params survive login', async () => {
        window.history.replaceState(null, '', '/procurement-sync?spse_diagnose=foo')
        await expect(requireAuthenticatedSession()).rejects.toMatchObject({
            options: {
                to: '/sign-in',
                search: { redirect: '/procurement-sync?spse_diagnose=foo' },
            },
        })
    })

    it('redirects plain path without query as before', async () => {
        window.history.replaceState(null, '', '/dashboard')
        await expect(requireAuthenticatedSession()).rejects.toMatchObject({
            options: {
                to: '/sign-in',
                search: { redirect: '/dashboard' },
            },
        })
    })
})
