/**
 * SPSE session helpers — cookie header build, bookmarklet, URL import.
 *
 * @see docs/runbooks/spse.md
 */

/**
 * Build cookie_header for the SPSE session API.
 *
 * Accepts:
 * - bare SPSE_SESSION value (preferred UX)
 * - "SPSE_SESSION=..."
 * - full document.cookie / multi-cookie header that already includes SPSE_SESSION
 */
export function buildSpseCookieHeader(input: string): string {
    const raw = input.trim()
    if (!raw) return ''

    // Full header or already named cookie — keep as-is
    if (/SPSE_SESSION\s*=/i.test(raw)) {
        return raw
    }

    // User only pasted the cookie value
    return `SPSE_SESSION=${raw}`
}

/** Strip accidental "SPSE_SESSION=" prefix when showing value-only field. */
export function normalizeSpseSessionValueInput(input: string): string {
    const raw = input.trim()
    if (!raw) return ''

    // Single cookie line only — strip name so the field stays value-only
    if (/^SPSE_SESSION\s*=/i.test(raw) && !raw.includes(';')) {
        return raw.replace(/^SPSE_SESSION\s*=/i, '').trim()
    }

    return raw
}

/** Extract SPSE_SESSION value from a cookie header string. */
export function extractSpseSessionValue(cookieHeader: string): string | null {
    const raw = cookieHeader.trim()
    if (!raw) return null

    const match = raw.match(/(?:^|;\s*)SPSE_SESSION=([^;]*)/i)
    if (!match) return null

    // Jangan di-decode: SPSE (Play) menandatangani nilai cookie apa adanya,
    // sehingga nilai yang berubah membuat session ditolak.
    const value = match[1]?.trim() ?? ''

    return value || null
}

export type SpseSessionUrlPayload = {
    /** Bare session value or full cookie header */
    input: string
    /** Which query key was used */
    source: 'spse_session' | 'spse_cookie'
}

/** Parameter query yang dibawa bookmarklet saat kembali ke arumanis. */
export const SPSE_BOOKMARKLET_PARAMS = ['spse_session', 'spse_cookie', 'spse_diagnose'] as const

export type SpseBookmarkletReturn =
    | {
          kind: 'session'
          payload: SpseSessionUrlPayload
          /** Kunci anti-proses-ganda; memuat nilai session, jangan ditampilkan/dicatat. */
          key: string
      }
    | {
          kind: 'diagnose'
          /** Nama cookie yang terbaca JS di tab SPSE (bukan nilainya). */
          visibleCookies: string[]
          key: string
      }

/**
 * Baca nilai parameter dari search router maupun URLSearchParams mentah.
 *
 * Search router TanStack mem-parse nilai yang berbentuk JSON (angka,
 * boolean, dst.) menjadi bukan-string; validateSearch lama membuangnya
 * diam-diam. Nilai primitif dikembalikan ke string apa adanya, sedangkan
 * objek/array dianggap tidak terbaca dan pemanggil memakai fallback
 * window.location.search yang mentah.
 */
function rawSearchValue(
    search: URLSearchParams | Record<string, unknown>,
    key: string,
): string | undefined {
    if (search instanceof URLSearchParams) {
        return search.get(key) ?? undefined
    }
    const value = search[key]
    if (typeof value === 'string') return value
    if (typeof value === 'number' || typeof value === 'boolean') return String(value)
    return undefined
}

/**
 * Read session payload from URL search params (bookmarklet redirect).
 * Prefers bare `spse_session`, falls back to full `spse_cookie`.
 */
export function readSpseSessionFromSearchParams(
    search: URLSearchParams | Record<string, unknown>,
): SpseSessionUrlPayload | null {
    const session = rawSearchValue(search, 'spse_session')
    if (session) {
        return { input: session, source: 'spse_session' }
    }

    const cookie = rawSearchValue(search, 'spse_cookie')
    if (cookie) {
        return { input: cookie, source: 'spse_cookie' }
    }

    return null
}

/**
 * Baca seluruh hasil balik bookmarklet: payload session, atau diagnose
 * (SPSE_SESSION tak terbaca JS). Diagnose kosong (`?spse_diagnose=`)
 * tetap hasil yang sah dan harus ditangani, bukan diabaikan.
 */
export function readSpseBookmarkletReturn(
    search: URLSearchParams | Record<string, unknown>,
): SpseBookmarkletReturn | null {
    const payload = readSpseSessionFromSearchParams(search)
    if (payload) {
        return { kind: 'session', payload, key: `${payload.source}:${payload.input}` }
    }

    const diagnose = rawSearchValue(search, 'spse_diagnose')
    if (diagnose !== undefined) {
        return {
            kind: 'diagnose',
            visibleCookies: diagnose
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            key: `diagnose:${diagnose}`,
        }
    }

    return null
}

/**
 * Baca hasil balik bookmarklet dengan fallback query mentah browser.
 *
 * Query mentah (`window.location.search`) didahulukan karena tidak
 * melewati parsing JSON router maupun validateSearch, sehingga nilai
 * session apa pun terbaca persis seperti dikirim bookmarklet. Search
 * router dipakai bila query mentah tidak membawa parameter bookmarklet
 * (mis. sesudah navigasi internal).
 */
export function readSpseBookmarkletReturnWithFallback(
    routerSearch: Record<string, unknown>,
    windowSearch?: string | null,
): SpseBookmarkletReturn | null {
    if (windowSearch) {
        const fromWindow = readSpseBookmarkletReturn(new URLSearchParams(windowSearch))
        if (fromWindow) return fromWindow
    }
    return readSpseBookmarkletReturn(routerSearch)
}

/** Pesan diagnose untuk pemberitahuan inline + toast. */
export function spseDiagnoseMessage(visibleCookies: string[]): string {
    return visibleCookies.length > 0
        ? `SPSE_SESSION tak terbaca JS; cookie terbaca: ${visibleCookies.join(', ')}. Kemungkinan SPSE_SESSION HttpOnly — salin manual via DevTools di bawah.`
        : 'SPSE_SESSION tak terbaca JS sama sekali (kemungkinan HttpOnly) — salin manual via DevTools di bawah.'
}

/** Salin objek search router tanpa parameter bookmarklet (parameter lain utuh). */
export function omitSpseBookmarkletParams<T extends Record<string, unknown>>(search: T): T {
    const next = { ...search }
    for (const key of SPSE_BOOKMARKLET_PARAMS) {
        delete next[key]
    }
    return next
}

/** Buang parameter bookmarklet dari string query mentah, parameter lain utuh. */
export function stripSpseBookmarkletParamsFromSearch(search: string): string {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
    for (const key of SPSE_BOOKMARKLET_PARAMS) {
        params.delete(key)
    }
    const rest = params.toString()
    return rest ? `?${rest}` : ''
}

/** Absolute return URL for bookmarklet (no trailing slash, no query). */
export function resolveSpseReturnUrl(origin: string, path = '/procurement-sync'): string {
    const base = origin.replace(/\/$/, '')
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    return `${base}${normalizedPath.replace(/\/$/, '')}`
}

/**
 * Build a drag-to-bookmarks `javascript:` URL.
 *
 * When clicked on a SPSE tab (after login), reads `SPSE_SESSION` from
 * `document.cookie` and redirects to arumanis with `?spse_session=...`.
 *
 * Jika cookie tidak terbaca (umumnya karena flag HttpOnly — JS memang
 * tidak bisa membacanya walau user sudah login), bookmarklet redirect ke
 * arumanis dengan `?spse_diagnose=<nama-cookie-terbaca>` agar halaman
 * otomatis membuka panduan tempel manual, bukan berhenti di alert.
 */
export function buildSpseBookmarkletHref(returnUrl: string): string {
    const target = returnUrl.replace(/\/$/, '')

    // Keep the body compact — bookmarklet length limits exist in some browsers.
    const code = `(function(){try{var T=${JSON.stringify(target)};var h=location.hostname||'';if(!/inaproc\\.id$/i.test(h)&&h!=='localhost'){alert('Buka tab SPSE (spse.inaproc.id), login dulu, lalu klik bookmark ini.');return;}var ck=document.cookie||'';var m=ck.match(/(?:^|;\\s*)SPSE_SESSION=([^;]+)/i);if(m&&m[1]){var v=m[1];location.href=T+'?spse_session='+encodeURIComponent(v);return;}var n=ck.split(';').map(function(s){return (s.split('=')[0]||'').trim();}).filter(function(x){return !!x;});location.href=T+'?spse_diagnose='+encodeURIComponent(n.join(','));}catch(err){alert('Gagal ambil session SPSE: '+(err&&err.message?err.message:err));}})();`

    return `javascript:${code}`
}

export const SPSE_BOOKMARKLET_TITLE = 'Kirim Session → arumanis'
