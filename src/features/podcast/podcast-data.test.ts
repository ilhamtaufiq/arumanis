import { describe, expect, it } from 'vitest'
import { PODCAST_EPISODES, PODCAST_HOSTS, PODCAST_RSS_URL } from './podcast-data'

describe('data Arumanis Podcast', () => {
    it('menampilkan episode pilot dan Episode 1', () => {
        expect(PODCAST_EPISODES.map((episode) => episode.label)).toEqual([
            'Episode Pilot',
            'Episode 1',
        ])
        expect(PODCAST_HOSTS).toEqual(['Sani', 'Munir'])
    })

    it('tidak mengarang URL RSS sebelum alamat resmi tersedia', () => {
        expect(PODCAST_RSS_URL).toBe('')
    })
})
