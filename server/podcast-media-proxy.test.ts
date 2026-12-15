import { Hono } from 'hono'
import { describe, expect, it, vi } from 'vitest'
import {
  isAllowedPodcastMediaUrl,
  proxyPodcastMedia,
} from './podcast-media-proxy.ts'

const MEDIA_URL = 'https://muse.ai/podcasts/media/episode-1.mp3'

function appWith(fetchImpl: typeof fetch) {
  const app = new Hono()
  app.get('/bff/podcast-media', (c) => proxyPodcastMedia(c, { fetchImpl }))
  return app
}

describe('podcast-media-proxy', () => {
  it('hanya menerima URL media podcast muse.ai', () => {
    expect(isAllowedPodcastMediaUrl(MEDIA_URL)).toBe(true)
    expect(isAllowedPodcastMediaUrl('https://muse.ai/podcasts/feed/abc')).toBe(false)
    expect(isAllowedPodcastMediaUrl('https://muse.ai/podcasts/media/')).toBe(false)
    expect(isAllowedPodcastMediaUrl('https://evil.example/podcasts/media/x.mp3')).toBe(false)
    expect(isAllowedPodcastMediaUrl('http://muse.ai/podcasts/media/x.mp3')).toBe(false)
    expect(isAllowedPodcastMediaUrl('https://muse.ai.evil.example/podcasts/media/x.mp3')).toBe(false)
    expect(isAllowedPodcastMediaUrl('bukan-url')).toBe(false)
    expect(isAllowedPodcastMediaUrl('')).toBe(false)
  })

  it('menolak URL di luar daftar izin tanpa memanggil upstream', async () => {
    const fetchImpl = vi.fn(async () => new Response('x'))
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/bff/podcast-media?url=' + encodeURIComponent('https://evil.example/x.mp3'),
    )
    expect(res.status).toBe(400)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('meneruskan Range dan membalas 206 dengan Content-Range', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response('partial', {
          status: 206,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Content-Length': '7',
            'Content-Range': 'bytes 100-106/1000',
            'Accept-Ranges': 'bytes',
          },
        }),
    )
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/bff/podcast-media?url=' + encodeURIComponent(MEDIA_URL),
      { headers: { Range: 'bytes=100-106' } },
    )
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 100-106/1000')
    expect(res.headers.get('content-type')).toBe('audio/mpeg')
    expect(await res.text()).toBe('partial')
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(MEDIA_URL)
    expect((init.headers as Record<string, string>).Range).toBe('bytes=100-106')
    expect(init.redirect).toBe('follow')
  })

  it('error jujur 502 bila upstream menolak', async () => {
    const fetchImpl = vi.fn(async () => new Response('Forbidden', { status: 403 }))
    const res = await appWith(fetchImpl as typeof fetch).request(
      '/bff/podcast-media?url=' + encodeURIComponent(MEDIA_URL),
    )
    expect(res.status).toBe(502)
    const body = (await res.json()) as { code: string; upstream_status: number }
    expect(body.code).toBe('PODCAST_MEDIA_UPSTREAM_ERROR')
    expect(body.upstream_status).toBe(403)
  })
})
