export type PodcastEpisodeFeed = {
    id: string
    title: string
    description: string
    publishedAt: string | null
    duration: string | null
    audioUrl: string | null
}

function textOf(item: Element, selector: string): string {
    return item.querySelector(selector)?.textContent?.trim() ?? ''
}

function stripHtml(value: string): string {
    const doc = new DOMParser().parseFromString(value, 'text/html')
    return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function formatTanggalIndonesia(value: string | null): string | null {
    if (!value) return null
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return null
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date)
}

export function formatDurasi(value: string | null): string | null {
    if (!value) return null
    const raw = value.trim()
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(raw)) return raw
    const seconds = Number(raw)
    if (!Number.isFinite(seconds) || seconds <= 0) return null
    const menit = Math.floor(seconds / 60)
    const detik = Math.round(seconds % 60)
    return `${menit}:${String(detik).padStart(2, '0')}`
}

/** Parsing RSS podcast menjadi daftar episode, terbaru dulu. */
export function parsePodcastFeed(xml: string): PodcastEpisodeFeed[] {
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror')) return []
    const episodes = Array.from(doc.querySelectorAll('item')).map((item) => {
        const enclosure = item.querySelector('enclosure')
        const durationEl = Array.from(item.children).find(
            (child) => child.localName === 'duration'
        )
        const description =
            textOf(item, 'description') ||
            Array.from(item.children).find(
                (child) => child.localName === 'summary'
            )?.textContent?.trim() ||
            ''
        return {
            id: textOf(item, 'guid') || textOf(item, 'link') || textOf(item, 'title'),
            title: textOf(item, 'title'),
            description: stripHtml(description),
            publishedAt: formatTanggalIndonesia(textOf(item, 'pubDate') || null),
            duration: formatDurasi(durationEl?.textContent ?? null),
            audioUrl: enclosure?.getAttribute('url') ?? null,
        }
    })
    return episodes.filter((episode) => episode.title)
}

/**
 * URL pemutar audio same-origin lewat proxy BFF. Enclosure muse.ai
 * membalas redirect lintas origin yang ditolak browser, jadi audio
 * tidak bisa diputar langsung dari URL aslinya.
 */
export function podcastMediaProxyUrl(audioUrl: string): string {
    return `/bff/podcast-media?url=${encodeURIComponent(audioUrl)}`
}
