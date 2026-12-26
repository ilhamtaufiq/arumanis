import { redirect } from '@tanstack/react-router'
import { fetchSession, invalidateSessionCache } from '@/lib/auth-session'
import { isAdminUser } from '@/lib/auth-utils'
import { isPublicOnlyUser } from '@/lib/post-login-redirect'

/**
 * Guard for authenticated routes.
 * Uses the session cache (default 30s) so preload/hover and child navigations
 * do not hammer GET /api/auth/me. Pass force only after login/logout/401.
 */
export async function requireAuthenticatedSession(options?: { force?: boolean }) {
    const session = await fetchSession({ force: options?.force === true })

    if (!session?.user) {
        invalidateSessionCache()
        // Area mobile (/m) memakai login mobile agar tidak tampil layar desktop.
        // Query ikut dibawa agar parameter tujuan (mis. hasil balik
        // bookmarklet session SPSE) tidak hilang diam-diam saat login ulang;
        // halaman tujuan membersihkannya sesudah ditangani.
        const path =
            typeof window !== 'undefined'
                ? `${window.location.pathname}${window.location.search}`
                : undefined
        if (path?.startsWith('/m')) {
            throw redirect({ to: '/masuk', search: { redirect: path } })
        }
        throw redirect({
            to: '/sign-in',
            search: {
                redirect: path,
            },
        })
    }

    if (isPublicOnlyUser(session.user.roles)) {
        throw redirect({ to: '/' })
    }

    return session
}

/**
 * Guard area arumanis mobile (/m): hanya role admin yang bisa membuka.
 * Belum masuk diarahkan ke login mobile (/masuk) seperti sebelumnya;
 * sudah masuk tetapi bukan admin diarahkan ke halaman akses dibatasi
 * (/m-dibatasi, di luar /m agar tidak berputar). Ini gerbang tampilan
 * mobile saja; izin API tetap mengikuti aturan web yang existing.
 */
export async function requireAdminMobileSession() {
    const session = await fetchSession()

    if (!session?.user) {
        invalidateSessionCache()
        const path =
            typeof window !== 'undefined'
                ? `${window.location.pathname}${window.location.search}`
                : '/m'
        throw redirect({ to: '/masuk', search: { redirect: path } })
    }

    if (!isAdminUser(session.user.roles)) {
        throw redirect({ to: '/m-dibatasi', replace: true })
    }

    return session
}

export async function requireAnySession() {
    const session = await fetchSession()

    if (!session?.user) {
        throw redirect({ to: '/sign-in' })
    }

    return session
}
