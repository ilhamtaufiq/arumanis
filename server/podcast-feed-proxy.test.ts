import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isPodcastFeedXml,
  PODCAST_FEED_UPSTREAM_URL,
  proxyPodcastFeed,
  resetPodcastFeedCache,
} from './podcast-feed-proxy.ts'

const SAMPLE_XML =
  '<?xml version="1.0"?><rss version="2.0"><channel><title>arumanis podcast</title></channel></rss>'

function appWith(fetchImpl: typeof fetch, now?: () => number) {
  const app = new Hono()
  app.get('/bff/podcast-feed', (c) => proxyPodcastFeed(c, { fetchImpl, now }))
  return app
}

describe('podcast-feed-proxy', () => {
  beforeEach(() => resetPodcastFeedCache())

  it('mengenali XML RSS dan menolak selain itu', () => {
    expect(isPodcastFeedXml(SAMPLE_XML)).toBe(true)
    expect(isPodcastFeedXml('<html>403</html>')).toBe(false)
  })

  it('mengambil feed dari URL resmi dengan User-Agent pembaca RSS', async () => {
    const fetchImpl = vi.fn(async () => new Response(SAMPLE_XML, { status: 200 }))
    const res = await appWith(fetchImpl as typeof fetch).request('/bff/podcast-feed')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/rss+xml')
    expect(await res.text()).toBe(SAMPLE_XML)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(PODCAST_FEED_UPSTREAM_URL)
    expect((init.headers as Record<string, string>)['User-Agent']).toContain('RSS reader')
  })

  it('memakai cache 10 menit', async () => {
    const fetchImpl = vi.fn(async () => new Response(SAMPLE_XML, { status: 200 }))
    let now = 1_000_000
    const app = appWith(fetchImpl as typeof fetch, () => now)
    await app.request('/bff/podcast-feed')
    now += 5 * 60 * 1000
    const res = await app.request('/bff/podcast-feed')
    expect(res.headers.get('x-podcast-feed-cache')).toBe('hit')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('error jujur 502 bila upstream menolak', async () => {
    const fetchImpl = vi.fn(async () => new Response('Forbidden', { status: 403 }))
    const res = await appWith(fetchImpl as typeof fetch).request('/bff/podcast-feed')
    expect(res.status).toBe(502)
    const body = (await res.json()) as { code: string; upstream_status: number }
    expect(body.code).toBe('PODCAST_FEED_UPSTREAM_ERROR')
    expect(body.upstream_status).toBe(403)
  })
})
