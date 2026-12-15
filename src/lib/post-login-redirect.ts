import { normalizeRoleNames, normalizeRoleSlug } from '@/lib/pengawas-app'

const STAFF_ROLE_SLUGS = new Set([
    'admin',
    'tfl',
    'operator',
    'pengawas',
    'konsultan_pengawas',
    'manager',
])

export const POST_LOGIN_REDIRECT_KEY = 'arumanis_post_login_redirect'

const PUBLIC_REDIRECT_PREFIXES = [
    '/publikasi',
    '/privacy-policy',
    '/terms',
    '/rancang-bangun-inovasi',
    '/tujuan-manfaat-hasil',
]

export function isPublicOnlyUser(roles: unknown): boolean {
    const names = normalizeRoleNames(roles)
    if (names.length === 0) {
        return true
    }

    return !names.some((role) => STAFF_ROLE_SLUGS.has(normalizeRoleSlug(role)))
}

export function isAllowedPublicRedirect(path: string | undefined): path is string {
    if (!path || !path.startsWith('/')) {
        return false
    }

    if (path.startsWith('/sign-in') || path.startsWith('/oauth-callback')) {
        return false
    }

    if (path === '/') {
        return true
    }

    return PUBLIC_REDIRECT_PREFIXES.some(
        (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    )
}

export function resolvePostLoginPath(roles: unknown, redirectTo?: string): string {
    if (!isPublicOnlyUser(roles)) {
        // Hanya path internal. Dulu nilai apa pun dari `?redirect=` dikembalikan, sehingga
        // `?redirect=https://evil.example` menjadi open redirect setelah login.
        if (
            redirectTo
            && redirectTo.startsWith('/')
            && !redirectTo.startsWith('//')
            && !redirectTo.startsWith('/sign-in')
        ) {
            return redirectTo
        }

        return '/lounge'
    }

    if (isAllowedPublicRedirect(redirectTo)) {
        return redirectTo
    }

    return '/'
}

export function storePostLoginRedirect(path?: string) {
    if (!path || typeof window === 'undefined') {
        return
    }

    sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, path)
}

export function consumePostLoginRedirect(): string | undefined {
    if (typeof window === 'undefined') {
        return undefined
    }

    const value = sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY) || undefined
    sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)

    return value
}

/**
 * Origin eksternal yang dipercaya menerima handoff code.
 * Handoff code = token Sanctum penuh — jangan tambah origin tanpa review.
 */
const TRUSTED_EXTERNAL_ORIGINS = new Set([
    'https://ami.cianjur.space', // AMI Asisten AI
    'https://sipd-lite.cianjur.space', // SIPD Lite
    'https://esurvey.cianjur.space', // eSurvey Air Minum & Sanitasi (Astro + Cloudflare Workers)
    'http://localhost:4321', // eSurvey dev lokal (Astro default)
    'http://127.0.0.1:4321', // eSurvey dev lokal (alternatif)
])


export function isTrustedExternalOrigin(origin: string): boolean {
    // Origin persis saja. Wildcard *.pages.dev/*.workers.dev ditolak:
    // siapa pun bisa deploy ke subdomain itu dan memanen handoff code.
    return TRUSTED_EXTERNAL_ORIGINS.has(origin)
}

export function isExternalRedirectUrl(url: string | undefined): boolean {
    if (!url || typeof window === 'undefined') {
        return false
    }

    try {
        const target = new URL(url, window.location.origin)
        return target.origin !== window.location.origin
            && isTrustedExternalOrigin(target.origin)
    } catch {
        return false
    }
}

export function buildExternalAppCallbackUrl(redirectUrl: string, handoffCode: string): string {
    const target = new URL(redirectUrl)
    const callback = new URL('/auth/callback', target.origin)
    callback.searchParams.set('code', handoffCode)
    callback.searchParams.set('redirect', `${target.pathname}${target.search}`)
    return callback.toString()
}