import { Hono } from 'hono'
import { describe, expect, it, vi } from 'vitest'
import { proxyStorage } from './storage-proxy.ts'

const API_BASE = 'https://apiamis.cianjur.space/api'

function appWith(fetchImpl: typeof fetch) {
  const app = new Hono()
  app.on(['GET', 'HEAD'], '/storage/*', (c) =>
    proxyStorage(c, { apiBase: API_BASE, fetchImpl }),
  )
  return app
}

function okFetch(body = 'isi berkas', init?: ResponseInit) {
  return vi.fn(async () => new Response(body, init))
}

function upstreamCall(fetchImpl: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
  return { url, init, headers: new Headers(init.headers) }
}

describe('storage-proxy', () => {
  it('meneruskan Bearer dari cookie sesi BFF, query, Range, dan Accept utuh', async () => {
    const fetchImpl = okFetch()
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/12/uuid.pdf?exp=1893456000&sig=abc%2Bdef&api_key=kunci',
      {
        headers: {
          Cookie:
            'arumanis_session=token-sesi; arumanis_impersonator_session={"token":"token-admin"}; tema=gelap',
          Range: 'bytes=0-99',
          Accept: 'application/pdf',
          'X-Api-Key': 'kunci-header',
        },
      },
    )

    expect(res.status).toBe(200)
    expect(await res.text()).toBe('isi berkas')
    const { url, init, headers } = upstreamCall(fetchImpl)
    expect(url).toBe(
      'https://apiamis.cianjur.space/storage/12/uuid.pdf?exp=1893456000&sig=abc%2Bdef&api_key=kunci',
    )
    expect(headers.get('authorization')).toBe('Bearer token-sesi')
    expect(headers.get('range')).toBe('bytes=0-99')
    expect(headers.get('accept')).toBe('application/pdf')
    expect(headers.get('x-api-key')).toBe('kunci-header')
    // Cookie tak terkait dan token impersonator tidak boleh bocor.
    expect(headers.get('cookie')).toBeNull()
    expect(init.redirect).toBe('manual')
  })

  it('memakai cookie arumanis_token bila cookie sesi BFF tidak ada', async () => {
    const fetchImpl = okFetch()
    await appWith(fetchImpl as typeof fetch).request('/storage/3/foto.jpg', {
      headers: { Cookie: 'arumanis_token=token-apiamis' },
    })

    expect(upstreamCall(fetchImpl).headers.get('authorization')).toBe(
      'Bearer token-apiamis',
    )
  })

  it('cookie sesi BFF didahulukan dari arumanis_token (impersonasi)', async () => {
    const fetchImpl = okFetch()
    await appWith(fetchImpl as typeof fetch).request('/storage/3/foto.jpg', {
      headers: {
        Cookie: 'arumanis_token=token-admin; arumanis_session=token-target',
      },
    })

    expect(upstreamCall(fetchImpl).headers.get('authorization')).toBe(
      'Bearer token-target',
    )
  })

  it('header Authorization eksplisit diteruskan apa adanya', async () => {
    const fetchImpl = okFetch()
    await appWith(fetchImpl as typeof fetch).request('/storage/3/foto.jpg', {
      headers: {
        Authorization: 'Bearer token-klien',
        Cookie: 'arumanis_session=token-sesi',
      },
    })

    expect(upstreamCall(fetchImpl).headers.get('authorization')).toBe(
      'Bearer token-klien',
    )
  })

  it('anonim tanpa cookie tetap di-proxy tanpa Bearer', async () => {
    const fetchImpl = okFetch('logo', {
      headers: { 'Cache-Control': 'public, max-age=86400' },
    })
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/1/logo.png',
    )

    expect(res.status).toBe(200)
    expect(upstreamCall(fetchImpl).headers.get('authorization')).toBeNull()
    // Header cache publik dari upstream dihormati.
    expect(res.headers.get('cache-control')).toBe('public, max-age=86400')
  })

  it('401 upstream diteruskan apa adanya tanpa redirect ke login', async () => {
    const fetchImpl = okFetch('{"message":"Unauthenticated"}', { status: 401 })
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/12/uuid.pdf',
    )

    expect(res.status).toBe(401)
    expect(res.headers.get('location')).toBeNull()
    expect(await res.text()).toBe('{"message":"Unauthenticated"}')
    // Tanpa Cache-Control upstream, respons tidak boleh tersimpan di cache.
    expect(res.headers.get('cache-control')).toBe('private, no-store')
  })

  it('403 upstream diteruskan dengan header cache upstream', async () => {
    const fetchImpl = okFetch('Forbidden', {
      status: 403,
      headers: { 'Cache-Control': 'private, max-age=0' },
    })
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/12/uuid.pdf',
      { headers: { Cookie: 'arumanis_session=token-sesi' } },
    )

    expect(res.status).toBe(403)
    expect(res.headers.get('cache-control')).toBe('private, max-age=0')
  })

  it('206 mempertahankan Content-Range dan Content-Length', async () => {
    const fetchImpl = okFetch('x'.repeat(100), {
      status: 206,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': '100',
        'Content-Range': 'bytes 0-99/1000',
        'Accept-Ranges': 'bytes',
      },
    })
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/12/uuid.pdf',
      { headers: { Range: 'bytes=0-99' } },
    )

    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 0-99/1000')
    expect(res.headers.get('content-length')).toBe('100')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
  })

  it('redirect upstream diteruskan, tidak diikuti di server', async () => {
    const fetchImpl = okFetch(null, {
      status: 302,
      headers: { Location: 'https://apiamis.cianjur.space/storage/12/uuid.pdf?sig=x' },
    })
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/12/uuid.pdf',
    )

    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toContain('sig=x')
  })

  it('Set-Cookie upstream tidak dipasang ulang atas nama host BFF', async () => {
    const fetchImpl = okFetch('isi', {
      headers: { 'Set-Cookie': 'arumanis_token=baru; Path=/' },
    })
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/12/uuid.pdf',
    )

    expect(res.headers.get('set-cookie')).toBeNull()
  })

  it('HEAD diteruskan sebagai HEAD', async () => {
    const fetchImpl = okFetch(null)
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/storage/12/uuid.pdf',
      { method: 'HEAD' },
    )

    expect(res.status).toBe(200)
    expect(upstreamCall(fetchImpl).init.method).toBe('HEAD')
  })

  it('upstream tidak terjangkau membalas 502', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('koneksi gagal')
    })
    const res = await appWith(fetchImpl as unknown as typeof fetch).request(
      '/storage/12/uuid.pdf',
    )

    expect(res.status).toBe(502)
  })
})
