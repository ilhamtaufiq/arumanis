import type { Context } from 'hono'

/**
 * Proxy media audio Arumanis Podcast.
 *
 * Enclosure feed menunjuk langsung ke muse.ai yang membalas redirect
 * 302 lintas origin; browser menolak memutarnya
 * (ERR_BLOCKED_BY_RESPONSE.NotSameOrigin). BFF meneruskan audio sebagai
 * same-origin. Agar tidak menjadi proxy terbuka, hanya URL media
 * podcast muse.ai yang diterima.
 */
export function isAllowedPodcastMediaUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      url.hostname === 'muse.ai' &&
      url.pathname.startsWith('/podcasts/media/') &&
      url.pathname.length > '/podcasts/media/'.length &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}

const FORWARDED_HEADERS = [
  'content-type',
  'content-length',
  'content-range',
  'accept-ranges',
  'etag',
  'last-modified',
] as const

export async function proxyPodcastMedia(
  c: Context,
  options?: { fetchImpl?: typeof fetch },
): Promise<Response> {
  const target = c.req.query('url') ?? ''
  if (!isAllowedPodcastMediaUrl(target)) {
    return c.json(
      {
        message: 'URL media podcast tidak valid.',
        code: 'PODCAST_MEDIA_URL_INVALID',
      },
      400,
    )
  }

  try {
    const fetchImpl = options?.fetchImpl ?? fetch
    const headers: Record<string, string> = {
      Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.5',
      'User-Agent':
        'ArumanisPodcast/1.0 (+https://arumanis.cianjur.space/podcast) RSS reader',
    }
    const range = c.req.header('range')
    if (range) headers.Range = range
    const ifRange = c.req.header('if-range')
    if (ifRange) headers['If-Range'] = ifRange

    // Redirect 302 upstream diikuti di server; body diteruskan sebagai
    // stream agar MP3 tidak ditampung utuh di memori dan Range/seek
    // tetap bekerja (status 206 + Content-Range diteruskan apa adanya).
    const upstream = await fetchImpl(target, { headers, redirect: 'follow' })

    if (upstream.status !== 200 && upstream.status !== 206) {
      console.error('[BFF] Podcast media upstream status:', upstream.status)
      return c.json(
        {
          message: 'Audio episode tidak dapat diambil saat ini.',
          code: 'PODCAST_MEDIA_UPSTREAM_ERROR',
          upstream_status: upstream.status,
        },
        502,
      )
    }

    const responseHeaders = new Headers()
    for (const name of FORWARDED_HEADERS) {
      const value = upstream.headers.get(name)
      if (value) responseHeaders.set(name, value)
    }
    if (!responseHeaders.has('content-type')) {
      responseHeaders.set('content-type', 'audio/mpeg')
    }
    if (!responseHeaders.has('accept-ranges')) {
      responseHeaders.set('accept-ranges', 'bytes')
    }
    responseHeaders.set('Cache-Control', 'public, max-age=3600')

    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    })
  } catch (error) {
    console.error('[BFF] Podcast media proxy failed:', error)
    return c.json(
      {
        message: 'Audio episode tidak dapat dihubungi dari server Arumanis.',
        code: 'PODCAST_MEDIA_UNAVAILABLE',
      },
      502,
    )
  }
}
