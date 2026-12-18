import type { CommentableType, LikeableType, StoryFilter, StorySort } from '../api/lounge'

/**
 * Kunci query Lounge. Semua awalan `lounge-` supaya hook real-time cukup
 * meng-invalidate satu predikat untuk menyegarkan feed, hitungan, dan komentar.
 * Invalidasi `['lounge-story']` mengenai semua varian urutan/filter karena
 * React Query mencocokkan awalan kunci.
 */
export const loungeKeys = {
    stories: (sort: StorySort, filter: StoryFilter) =>
        ['lounge-story', sort, filter] as string[],
    /** Awalan semua query cerita, untuk invalidasi menyeluruh. */
    storiesPrefix: ['lounge-story'] as string[],
    informasi: ['lounge-informasi'] as string[],
    counts: (type: LikeableType, ids: number[]) =>
        ['lounge-counts', type, ids.join(',')] as string[],
    comments: (type: CommentableType, id: number) =>
        ['lounge-comment', type, id] as string[],
} as const

/** True untuk semua query milik fitur Lounge. */
export function isLoungeQuery(queryKey: readonly unknown[]): boolean {
    const head = queryKey[0]
    return typeof head === 'string' && head.startsWith('lounge')
}
