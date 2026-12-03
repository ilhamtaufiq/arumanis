import type { LikeableType } from '../api/lounge'

/**
 * Kunci query Lounge. Semua awalan `lounge-` supaya hook real-time cukup
 * meng-invalidate satu predikat untuk menyegarkan feed, hitungan, dan komentar.
 */
export const loungeKeys = {
    stories: ['lounge-story'] as string[],
    informasi: ['lounge-informasi'] as string[],
    counts: (type: LikeableType, ids: number[]) =>
        ['lounge-counts', type, ids.join(',')] as string[],
    comments: (type: LikeableType, id: number) =>
        ['lounge-comment', type, id] as string[],
} as const

/** True untuk semua query milik fitur Lounge. */
export function isLoungeQuery(queryKey: readonly unknown[]): boolean {
    const head = queryKey[0]
    return typeof head === 'string' && head.startsWith('lounge')
}
