import { describe, expect, it } from 'vitest'
import { PODCAST_EPISODES, PODCAST_HOSTS, PODCAST_RSS_URL } from './podcast-data'

describe('data arumanis Podcast', () => {
    it('menampilkan episode pilot dan Episode 1', () => {
        expect(PODCAST_EPISODES.map((episode) => episode.label)).toEqual([
            'Episode Pilot',
            'Episode 1',
        ])
        expect(PODCAST_HOSTS).toEqual(['Sani', 'Munir'])
    })

    it('memakai URL RSS resmi arumanis Podcast', () => {
        expect(PODCAST_RSS_URL).toBe(
            'https://muse.ai/podcasts/feed/1522344414289895/29ae2412-f3be-4458-a1f4-c464a710f56e'
        )
    })
})
