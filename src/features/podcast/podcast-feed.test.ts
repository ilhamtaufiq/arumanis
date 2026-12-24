import { describe, expect, it } from 'vitest'
import {
    formatDurasi,
    parsePodcastFeed,
    podcastMediaProxyUrl,
} from './podcast-feed'

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
<channel><title>arumanis podcast</title>
<item><title>Episode 1: Berkenalan</title><guid>ep1</guid>
<pubDate>Mon, 14 Dec 2026 00:06:14 GMT</pubDate>
<description><![CDATA[<p>Mengenal <b>arumanis</b>.</p>]]></description>
<itunes:duration>450</itunes:duration>
<enclosure url="https://example.com/ep1.mp3" type="audio/mpeg"/></item>
<item><title>Pilot</title><guid>pilot</guid>
<pubDate>Mon, 14 Dec 2026 00:00:00 GMT</pubDate>
<description>Selamat datang.</description>
<itunes:duration>7:06</itunes:duration>
<enclosure url="https://example.com/pilot.mp3" type="audio/mpeg"/></item>
</channel></rss>`

describe('parser feed arumanis Podcast', () => {
    it('mem-parsing episode beserta audio, tanggal, dan durasi', () => {
        const episodes = parsePodcastFeed(XML)
        expect(episodes).toHaveLength(2)
        expect(episodes[0]).toMatchObject({
            title: 'Episode 1: Berkenalan',
            description: 'Mengenal arumanis.',
            publishedAt: '14 Desember 2026',
            duration: '7:30',
            audioUrl: 'https://example.com/ep1.mp3',
        })
        expect(episodes[1].duration).toBe('7:06')
    })

    it('membuat URL pemutar same-origin lewat proxy BFF', () => {
        expect(
            podcastMediaProxyUrl('https://muse.ai/podcasts/media/ep1.mp3')
        ).toBe(
            '/bff/podcast-media?url=https%3A%2F%2Fmuse.ai%2Fpodcasts%2Fmedia%2Fep1.mp3'
        )
    })

    it('mengembalikan daftar kosong untuk XML rusak', () => {
        expect(parsePodcastFeed('<bukan-xml')).toEqual([])
    })

    it('memformat durasi detik dan menolak nilai kosong', () => {
        expect(formatDurasi('426')).toBe('7:06')
        expect(formatDurasi('')).toBeNull()
        expect(formatDurasi(null)).toBeNull()
    })
})
