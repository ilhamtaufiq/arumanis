import type { Context } from 'hono'

/**
 * Proxy feed RSS Arumanis Podcast.
 *
 * Browser tidak bisa mengambil feed muse.ai langsung (CORS/403),
 * jadi BFF mengambilnya di server. URL upstream tetap satu konstanta
 * ini — tidak pernah dari query, untuk menghindari SSRF.
 */
export const PODCAST_FEED_UPSTREAM_URL =
  'https://muse.ai/podcasts/feed/1522344414289895/29ae2412-f3be-4458-a1f4-c464a710f56e'

const CACHE_MS = 10 * 60 * 1000
const TIMEOUT_MS = 10_000
const MAX_FEED_BYTES = 2 * 1024 * 1024

let cache: { xml: string; fetchedAt: number } | null = null

export function resetPodcastFeedCache(): void {
  cache = null
}

export function isPodcastFeedXml(xml: string): boolean {
  const head = xml.slice(0, 2048)
  return head.includes('<rss') || head.includes('<feed')
}

export async function proxyPodcastFeed(
  c: Context,
  options?: { fetchImpl?: typeof fetch; now?: () => number },
): Promise<Response> {
  const now = options?.now ?? Date.now
  if (cache && now() - cache.fetchedAt < CACHE_MS) {
    return c.body(cache.xml, 200, {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'X-Podcast-Feed-Cache': 'hit',
    })
  }

  try {
    const fetchImpl = options?.fetchImpl ?? fetch
    const response = await fetchImpl(PODCAST_FEED_UPSTREAM_URL, {
      headers: {
        Accept:
          'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5',
        'User-Agent':
          'ArumanisPodcast/1.0 (+https://arumanis.cianjur.space/podcast) RSS reader',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    if (!response.ok) {
      console.error('[BFF] Podcast feed upstream status:', response.status)
      return c.json(
        {
          message: 'Feed Arumanis Podcast tidak dapat diambil saat ini.',
          code: 'PODCAST_FEED_UPSTREAM_ERROR',
          upstream_status: response.status,
        },
        502,
      )
    }

    const xml = await response.text()
    if (xml.length > MAX_FEED_BYTES || !isPodcastFeedXml(xml)) {
      console.error('[BFF] Podcast feed upstream bukan XML RSS yang valid')
      return c.json(
        {
          message: 'Feed Arumanis Podcast mengembalikan data tidak valid.',
          code: 'PODCAST_FEED_BAD_RESPONSE',
        },
        502,
      )
    }

    cache = { xml, fetchedAt: now() }
    return c.body(xml, 200, {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'X-Podcast-Feed-Cache': 'miss',
    })
  } catch (error) {
    console.error('[BFF] Podcast feed proxy failed:', error)
    return c.json(
      {
        message: 'Feed Arumanis Podcast tidak dapat dihubungi dari server Arumanis.',
        code: 'PODCAST_FEED_UNAVAILABLE',
      },
      502,
    )
  }
}
