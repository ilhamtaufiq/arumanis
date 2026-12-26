import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/auth-session', () => ({
    fetchSession: vi.fn(async () => null),
    invalidateSessionCache: vi.fn(),
}))

import { fetchSession } from '@/lib/auth-session'
import { requireAdminMobileSession, requireAuthenticatedSession } from '@/lib/route-auth'

const fetchSessionMock = vi.mocked(fetchSession)

function sesiDenganRoles(roles: unknown) {
    return {
        user: { id: 1, name: 'Uji', email: 'uji@example.com', roles },
    } as never
}

afterEach(() => {
    window.history.replaceState(null, '', '/')
    fetchSessionMock.mockReset()
    fetchSessionMock.mockResolvedValue(null)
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

describe('requireAdminMobileSession', () => {
    it('admin bisa membuka arumanis mobile', async () => {
        fetchSessionMock.mockResolvedValue(sesiDenganRoles(['admin']))
        await expect(requireAdminMobileSession()).resolves.toMatchObject({
            user: { email: 'uji@example.com' },
        })
    })

    it('admin dalam bentuk objek role juga bisa membuka', async () => {
        fetchSessionMock.mockResolvedValue(sesiDenganRoles([{ name: 'admin' }]))
        await expect(requireAdminMobileSession()).resolves.toBeTruthy()
    })

    it('selain admin diarahkan ke halaman akses dibatasi', async () => {
        for (const roles of [['operator'], ['pengawas'], ['user'], []]) {
            fetchSessionMock.mockResolvedValue(sesiDenganRoles(roles))
            await expect(requireAdminMobileSession()).rejects.toMatchObject({
                options: { to: '/m-dibatasi', replace: true },
            })
        }
    })

    it('belum masuk diarahkan ke login mobile dengan tujuan semula', async () => {
        window.history.replaceState(null, '', '/m/proyek')
        fetchSessionMock.mockResolvedValue(null)
        await expect(requireAdminMobileSession()).rejects.toMatchObject({
            options: {
                to: '/masuk',
                search: { redirect: '/m/proyek' },
            },
        })
    })
})
