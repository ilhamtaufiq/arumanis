import { describe, expect, it } from 'vitest'
import {
    buildSpseBookmarkletHref,
    buildSpseCookieHeader,
    extractSpseSessionValue,
    normalizeSpseSessionValueInput,
    omitSpseBookmarkletParams,
    readSpseBookmarkletReturn,
    readSpseBookmarkletReturnWithFallback,
    readSpseSessionFromSearchParams,
    resolveSpseReturnUrl,
    spseDiagnoseMessage,
    stripSpseBookmarkletParamsFromSearch,
} from '../spse-session'

describe('buildSpseCookieHeader', () => {
    it('wraps bare value with SPSE_SESSION=', () => {
        expect(buildSpseCookieHeader('temp|abc123')).toBe('SPSE_SESSION=temp|abc123')
    })

    it('keeps named cookie as-is', () => {
        expect(buildSpseCookieHeader('SPSE_SESSION=temp|abc123')).toBe('SPSE_SESSION=temp|abc123')
    })

    it('keeps full cookie header as-is', () => {
        const header = 'SPSE_SESSION=a; XSRF-TOKEN=b'
        expect(buildSpseCookieHeader(header)).toBe(header)
    })

    it('returns empty for blank input', () => {
        expect(buildSpseCookieHeader('   ')).toBe('')
    })
})

describe('normalizeSpseSessionValueInput', () => {
    it('strips SPSE_SESSION= prefix from single cookie paste', () => {
        expect(normalizeSpseSessionValueInput('SPSE_SESSION=temp|xyz')).toBe('temp|xyz')
    })

    it('keeps full multi-cookie header for advanced paste', () => {
        const header = 'SPSE_SESSION=a; XSRF-TOKEN=b'
        expect(normalizeSpseSessionValueInput(header)).toBe(header)
    })

    it('keeps bare value', () => {
        expect(normalizeSpseSessionValueInput('temp|xyz')).toBe('temp|xyz')
    })
})

describe('extractSpseSessionValue', () => {
    it('extracts from multi-cookie header', () => {
        expect(extractSpseSessionValue('foo=1; SPSE_SESSION=secret; bar=2')).toBe('secret')
    })

    it('returns null when missing', () => {
        expect(extractSpseSessionValue('XSRF-TOKEN=abc')).toBeNull()
    })
})

describe('readSpseSessionFromSearchParams', () => {
    it('prefers spse_session', () => {
        expect(
            readSpseSessionFromSearchParams({
                spse_session: 'val',
                spse_cookie: 'SPSE_SESSION=other',
            }),
        ).toEqual({ input: 'val', source: 'spse_session' })
    })

    it('falls back to spse_cookie', () => {
        expect(readSpseSessionFromSearchParams({ spse_cookie: 'SPSE_SESSION=x' })).toEqual({
            input: 'SPSE_SESSION=x',
            source: 'spse_cookie',
        })
    })

    it('reads URLSearchParams', () => {
        const params = new URLSearchParams('spse_session=from-query')
        expect(readSpseSessionFromSearchParams(params)).toEqual({
            input: 'from-query',
            source: 'spse_session',
        })
    })

    it('returns null when empty', () => {
        expect(readSpseSessionFromSearchParams({})).toBeNull()
    })

    it('keeps session values with pipe, percent, plus and equals intact', () => {
        // Nilai palsu berbentuk cookie Play: temp|<jwt-like> dengan sisa
        // percent-encoding dari document.cookie.
        const value = 'temp|eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig%2Babc%3D%3D'
        const params = new URLSearchParams(`spse_session=${encodeURIComponent(value)}`)
        expect(readSpseSessionFromSearchParams(params)).toEqual({
            input: value,
            source: 'spse_session',
        })
    })

    it('stringifies JSON-parsed primitive router values instead of dropping them', () => {
        // defaultParseSearch TanStack mem-parse nilai berbentuk JSON:
        // "12345" menjadi number, "true" menjadi boolean. validateSearch
        // lama membuangnya karena bukan string.
        expect(readSpseSessionFromSearchParams({ spse_session: 12345 })).toEqual({
            input: '12345',
            source: 'spse_session',
        })
        expect(readSpseSessionFromSearchParams({ spse_session: true })).toEqual({
            input: 'true',
            source: 'spse_session',
        })
    })
})

describe('readSpseBookmarkletReturn', () => {
    it('reads session payload from raw query', () => {
        const result = readSpseBookmarkletReturn(
            new URLSearchParams('spse_session=temp%7Cpalsu'),
        )
        expect(result).toEqual({
            kind: 'session',
            payload: { input: 'temp|palsu', source: 'spse_session' },
            key: 'spse_session:temp|palsu',
        })
    })

    it('reads legacy spse_cookie payload from old bookmarks', () => {
        const result = readSpseBookmarkletReturn({
            spse_cookie: 'SPSE_SESSION=temp|palsu; XSRF-TOKEN=abc',
        })
        expect(result?.kind).toBe('session')
        if (result?.kind === 'session') {
            expect(result.payload.source).toBe('spse_cookie')
        }
    })

    it('treats empty diagnose as a real result, not silence', () => {
        expect(readSpseBookmarkletReturn(new URLSearchParams('spse_diagnose='))).toEqual({
            kind: 'diagnose',
            visibleCookies: [],
            key: 'diagnose:',
        })
    })

    it('lists visible cookie names from diagnose', () => {
        expect(
            readSpseBookmarkletReturn(new URLSearchParams('spse_diagnose=foo%2Cbar')),
        ).toEqual({
            kind: 'diagnose',
            visibleCookies: ['foo', 'bar'],
            key: 'diagnose:foo,bar',
        })
    })

    it('prefers session payload over diagnose when both present', () => {
        const result = readSpseBookmarkletReturn({
            spse_session: 'temp|palsu',
            spse_diagnose: 'foo',
        })
        expect(result?.kind).toBe('session')
    })

    it('returns null without bookmarklet params', () => {
        expect(readSpseBookmarkletReturn({ bidang: 'AMS' })).toBeNull()
        expect(readSpseBookmarkletReturn(new URLSearchParams('bidang=AMS'))).toBeNull()
    })

    it('falls back to raw window query when router search lost the payload', () => {
        const result = readSpseBookmarkletReturnWithFallback(
            {},
            '?spse_session=temp%7Cpalsu%2Babc%3D',
        )
        expect(result?.kind).toBe('session')
        if (result?.kind === 'session') {
            expect(result.payload.input).toBe('temp|palsu+abc=')
        }
    })

    it('uses router search when window query has no bookmarklet params', () => {
        const result = readSpseBookmarkletReturnWithFallback(
            { spse_diagnose: '' },
            '?bidang=AMS',
        )
        expect(result).toEqual({ kind: 'diagnose', visibleCookies: [], key: 'diagnose:' })
    })
})

describe('bookmarklet param cleanup', () => {
    it('omits bookmarklet params from router search, keeps the rest', () => {
        expect(
            omitSpseBookmarkletParams({
                bidang: 'AMS',
                q: 'paket',
                page: 2,
                spse_session: 'temp|palsu',
                spse_diagnose: 'foo',
            }),
        ).toEqual({ bidang: 'AMS', q: 'paket', page: 2 })
    })

    it('strips bookmarklet params from raw query, keeps the rest', () => {
        expect(
            stripSpseBookmarkletParamsFromSearch(
                '?bidang=AMS&spse_session=temp%7Cpalsu&q=paket+air',
            ),
        ).toBe('?bidang=AMS&q=paket+air')
        expect(stripSpseBookmarkletParamsFromSearch('?spse_diagnose=')).toBe('')
    })

    it('builds diagnose messages with and without visible cookies', () => {
        expect(spseDiagnoseMessage(['foo', 'bar'])).toContain('cookie terbaca: foo, bar')
        expect(spseDiagnoseMessage([])).toContain('tak terbaca JS sama sekali')
        expect(spseDiagnoseMessage([])).toContain('HttpOnly')
    })
})

describe('bookmarklet helpers', () => {
    it('resolves return URL without trailing slash', () => {
        expect(resolveSpseReturnUrl('https://app.example/', '/procurement-sync/')).toBe(
            'https://app.example/procurement-sync',
        )
    })

    it('builds javascript bookmarklet with return URL and cookie match', () => {
        const href = buildSpseBookmarkletHref('https://app.example/procurement-sync')
        expect(href.startsWith('javascript:')).toBe(true)
        expect(href).toContain('SPSE_SESSION')
        expect(href).toContain('https://app.example/procurement-sync')
        expect(href).toContain('spse_session=')
        expect(href).toContain('inaproc')
    })

    it('bookmarklet body is syntactically valid JS (drag-to-bookmark must execute)', () => {
        const href = buildSpseBookmarkletHref('https://app.example/procurement-sync')
        const body = href.replace(/^javascript:/, '')
        // Must not be React's blocked-URL placeholder
        expect(body).not.toContain('React has blocked')
        expect(() => new Function(body)).not.toThrow()
    })

    describe('bookmarklet runtime', () => {
        function runBookmarklet(hostname: string, cookie: string) {
            const href = buildSpseBookmarkletHref('https://app.example/procurement-sync')
            const body = href.replace(/^javascript:/, '')
            // Bookmarklet body references bare location/document/alert globals
            const fn = new Function('location', 'document', 'alert', body)
            let redirected = ''
            let alerted = ''
            const location = {
                hostname,
                set href(v: string) {
                    redirected = v
                },
            }
            fn(location, { cookie }, (m: string) => {
                alerted = m
            })
            return { redirected, alerted }
        }

        it('redirects with spse_session when cookie readable', () => {
            const { redirected, alerted } = runBookmarklet(
                'spse.inaproc.id',
                'a=1; SPSE_SESSION=temp|abc123; b=2',
            )
            expect(alerted).toBe('')
            expect(redirected).toContain('?spse_session=temp%7Cabc123')
        })

        it('redirects with spse_diagnose when SPSE_SESSION unreadable (HttpOnly)', () => {
            const { redirected, alerted } = runBookmarklet('spse.inaproc.id', 'foo=1; bar=2')
            expect(alerted).toBe('')
            expect(redirected).toContain('?spse_diagnose=foo%2Cbar')
        })

        it('redirects with empty spse_diagnose when no cookie visible at all', () => {
            const { redirected } = runBookmarklet('spse.inaproc.id', '')
            expect(redirected).toContain('?spse_diagnose=')
        })

        it('alerts when clicked outside SPSE host', () => {
            const { redirected, alerted } = runBookmarklet('example.com', '')
            expect(redirected).toBe('')
            expect(alerted).toContain('spse.inaproc.id')
        })
    })
})
