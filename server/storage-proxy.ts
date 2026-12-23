import { getCookie } from 'hono/cookie'
import type { Context } from 'hono'

/**
 * Proxy `/storage/*` dari BFF ke apiamis (guard storage tahap 2).
 *
 * Klasifikasi publik/privat dan otorisasi per scope diputuskan apiamis
 * (tahap 1); tugas BFF hanya memastikan konsumen siap sebelum penegakan:
 *
 * - Kredensial diteruskan sebagai `Authorization: Bearer <token>` dari
 *   cookie sesi BFF (`arumanis_session`, host-only) atau, bila cookie itu
 *   tidak ada (login frontend langsung ke apiamis), dari cookie
 *   `arumanis_token` milik apiamis yang sampai ke BFF. Header
 *   `Authorization` eksplisit dari klien diteruskan apa adanya dan
 *   didahulukan. Cookie lain (termasuk cookie impersonator yang memuat
 *   token admin) tidak pernah diteruskan.
 * - Query string diteruskan utuh (signed URL `exp`/`sig`, API key di
 *   query), begitu pula `Range`/`If-Range`, `Accept`, header kondisional,
 *   dan `X-Api-Key`.
 * - Respons upstream diteruskan apa adanya, termasuk 401/403, tanpa
 *   redirect ke halaman login (pemanggilnya `<img>`/iframe/unduhan).
 *   Redirect upstream pun diteruskan, tidak diikuti di server, agar
 *   status penolakan tidak tertutup halaman login.
 * - Body diteruskan sebagai stream; berkas besar tidak ditampung utuh
 *   di memori BFF.
 * - Header cache upstream dihormati. Bila upstream tidak mengirim
 *   `Cache-Control`, respons ditandai `private, no-store` agar berkas
 *   privat tidak tersimpan di cache bersama.
 */

/** Cookie token yang diterbitkan apiamis untuk frontend. */
export const APIAMIS_TOKEN_COOKIE = 'arumanis_token'

const FORWARDED_REQUEST_HEADERS = [
  'range',
  'if-range',
  'accept',
  'accept-language',
  'if-none-match',
  'if-modified-since',
  'x-api-key',
] as const

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  // Cookie dari upstream tidak boleh dipasang ulang atas nama host BFF.
  'set-cookie',
])

export type StorageProxyOptions = {
  /** Base API apiamis, mis. `https://apiamis.cianjur.space/api`. */
  apiBase: string
  /** Nama cookie sesi BFF; default `arumanis_session`. */
  sessionCookieName?: string
  fetchImpl?: typeof fetch
}

/**
 * Nilai header `Authorization` untuk upstream, atau `null` untuk anonim.
 * Urutan: header eksplisit klien, cookie sesi BFF (mencerminkan
 * impersonasi), lalu cookie token apiamis.
 */
export function resolveStorageAuthorization(
  c: Context,
  sessionCookieName = 'arumanis_session',
): string | null {
  const explicit = c.req.header('authorization')?.trim()
  if (explicit) return explicit

  const token =
    getCookie(c, sessionCookieName)?.trim() ||
    getCookie(c, APIAMIS_TOKEN_COOKIE)?.trim()
  return token ? `Bearer ${token}` : null
}

export async function proxyStorage(
  c: Context,
  options: StorageProxyOptions,
): Promise<Response> {
  const url = new URL(c.req.url)
  const apiHostBase = options.apiBase.replace(/\/$/, '').replace(/\/api$/, '')
  const target = `${apiHostBase}${url.pathname}${url.search}`

  const headers = new Headers()
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = c.req.header(name)
    if (value) headers.set(name, value)
  }
  // Byte Range harus persis; encoding terkompresi membuat Content-Length
  // upstream tidak lagi cocok setelah fetch mendekompresi body.
  headers.set('accept-encoding', 'identity')

  const authorization = resolveStorageAuthorization(
    c,
    options.sessionCookieName ?? 'arumanis_session',
  )
  if (authorization) headers.set('authorization', authorization)

  try {
    const fetchImpl = options.fetchImpl ?? fetch
    const upstream = await fetchImpl(target, {
      method: c.req.method,
      headers,
      redirect: 'manual',
    })

    const responseHeaders = new Headers()
    const hasContentEncoding = Boolean(upstream.headers.get('content-encoding'))
    for (const [name, value] of upstream.headers.entries()) {
      const lower = name.toLowerCase()
      if (HOP_BY_HOP_RESPONSE_HEADERS.has(lower)) continue
      if (lower === 'content-encoding') continue
      // Content-Length hanya sah bila body tidak didekompresi fetch.
      if (lower === 'content-length' && hasContentEncoding) continue
      responseHeaders.set(name, value)
    }
    if (!responseHeaders.has('cache-control')) {
      responseHeaders.set('cache-control', 'private, no-store')
    }
    if (!responseHeaders.has('x-accel-buffering')) {
      responseHeaders.set('x-accel-buffering', 'no')
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    })
  } catch {
    return c.text('Berkas storage tidak dapat diakses dari backend', 502)
  }
}
