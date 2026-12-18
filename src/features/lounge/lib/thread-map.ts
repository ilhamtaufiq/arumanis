import type {
    Comment as ThreadComment,
    CommentFilter,
    CommentReaction,
    CommentSort,
} from '@/components/ui/comment-thread'
import type {
    LoungeComment,
    LoungeStory,
    ReactionCounts,
    StoryFilter,
    StoryListParams,
    StorySort,
} from '../api/lounge'

/**
 * Pemetaan data Lounge ke pohon CommentThread dan parameter API.
 *
 * Id node diberi awalan `s:` (cerita) / `c:` (komentar) supaya id cerita dan
 * komentar yang sama-sama numerik tidak bertabrakan di pohon.
 */

export const storyNodeId = (storyId: number) => `s:${storyId}`
export const commentNodeId = (commentId: number) => `c:${commentId}`

export type NodeRef =
    | { kind: 'story'; id: number }
    | { kind: 'comment'; id: number }

export function parseNodeId(nodeId: string): NodeRef | null {
    const cocok = nodeId.match(/^([sc]):(\d+)$/)
    if (!cocok) return null
    return {
        kind: cocok[1] === 's' ? 'story' : 'comment',
        id: Number(cocok[2]),
    }
}

const SORT_VALID: StorySort[] = ['newest', 'oldest', 'top']
const FILTER_VALID: StoryFilter[] = ['all', 'unanswered', 'mine', 'resolved']

/** Parameter query daftar cerita; nilai tak dikenal jatuh ke bawaan aman. */
export function storyQueryParams(
    sort: CommentSort,
    filter: CommentFilter,
    page: number,
    perPage: number,
): Required<StoryListParams> {
    return {
        sort: SORT_VALID.includes(sort) ? sort : 'newest',
        filter: FILTER_VALID.includes(filter) ? filter : 'all',
        page,
        per_page: perPage,
    }
}

function reaksiKeDaftar(
    reactions?: Partial<ReactionCounts> | null,
): CommentReaction[] {
    if (!reactions) return []
    return (['thumbs', 'party', 'insight'] as const)
        .map((type) => ({ type, count: reactions[type] ?? 0 }))
        .filter((r) => r.count > 0)
}

export interface ThreadMapOptions {
    currentUserId?: number
    isAdmin?: boolean
}

function komentarKeNode(
    komentar: LoungeComment,
    story: LoungeStory,
    options: ThreadMapOptions,
): ThreadComment {
    const milikSaya =
        options.currentUserId !== undefined &&
        komentar.user_id === options.currentUserId
    const bolehSelesaikan =
        options.isAdmin ||
        (options.currentUserId !== undefined &&
            story.user_id === options.currentUserId)
    return {
        id: commentNodeId(komentar.id),
        author: komentar.user_name ?? 'Seseorang',
        authorId: komentar.user_id,
        avatarUrl: komentar.user_avatar ?? undefined,
        body: komentar.body,
        createdAt: komentar.created_at ?? new Date(0).toISOString(),
        likes: komentar.likes_count ?? 0,
        likedByMe: Boolean(komentar.liked_by_me),
        reactions: reaksiKeDaftar(komentar.reactions),
        myReactions: komentar.my_reactions ?? [],
        edited: Boolean(komentar.edited),
        resolved:
            story.resolved_comment_id != null &&
            story.resolved_comment_id === komentar.id,
        canResolve: bolehSelesaikan,
        canEdit: milikSaya,
        canDelete: milikSaya || Boolean(options.isAdmin),
        badge:
            komentar.user_id === story.user_id ? 'Penulis cerita' : undefined,
        mentions: (komentar.mentions ?? []).map((m) => ({
            userId: m.user_id,
            name: m.name,
        })),
        replies: [],
    }
}

/**
 * Bangun pohon balasan dari komentar datar satu cerita.
 *
 * Komentar yang induknya hilang/terhapus (parent_id menunjuk komentar yang
 * tidak ada di daftar), menunjuk dirinya sendiri, atau membentuk siklus
 * ditampilkan sebagai balasan tingkat atas di bawah cerita — tidak
 * disembunyikan, supaya isi tidak hilang dari pandangan. Urutan tiap tingkat
 * kronologis menaik mengikuti alur percakapan.
 */
export function buildCommentTree(
    story: LoungeStory,
    options: ThreadMapOptions,
): ThreadComment[] {
    const daftar = story.comments ?? []
    const perId = new Map<number, LoungeComment>()
    for (const komentar of daftar) perId.set(komentar.id, komentar)

    // Induk sah: ada di daftar, bukan diri sendiri, dan tidak bersiklus.
    const indukSah = (komentar: LoungeComment): number | null => {
        let indukId = komentar.parent_id ?? null
        if (indukId === null || indukId === komentar.id) return null
        if (!perId.has(indukId)) return null
        const terlihat = new Set<number>([komentar.id])
        while (indukId !== null) {
            if (terlihat.has(indukId)) return null
            terlihat.add(indukId)
            const induk = perId.get(indukId)
            indukId = induk?.parent_id ?? null
            if (indukId !== null && !perId.has(indukId)) break
        }
        return komentar.parent_id ?? null
    }

    const nodePerId = new Map<number, ThreadComment>()
    for (const komentar of daftar) {
        nodePerId.set(komentar.id, komentarKeNode(komentar, story, options))
    }

    const akar: ThreadComment[] = []
    const urut = [...daftar].sort((a, b) =>
        (a.created_at ?? '').localeCompare(b.created_at ?? ''),
    )
    for (const komentar of urut) {
        const node = nodePerId.get(komentar.id)
        if (!node) continue
        const indukId = indukSah(komentar)
        const indukNode = indukId !== null ? nodePerId.get(indukId) : undefined
        if (indukNode) {
            indukNode.replies = [...(indukNode.replies ?? []), node]
        } else {
            akar.push(node)
        }
    }
    return akar
}

/** Cerita menjadi node utama utas, komentarnya menjadi balasan bersarang. */
export function storiesToThread(
    stories: LoungeStory[],
    options: ThreadMapOptions,
): ThreadComment[] {
    return stories.map((story) => {
        const milikSaya =
            options.currentUserId !== undefined &&
            story.user_id === options.currentUserId
        return {
            id: storyNodeId(story.id),
            author: story.user_name ?? 'Seseorang',
            authorId: story.user_id,
            avatarUrl: story.user_avatar ?? undefined,
            body: story.caption ?? '',
            createdAt: story.created_at ?? new Date(0).toISOString(),
            likes: story.likes_count,
            likedByMe: story.liked_by_me,
            reactions: reaksiKeDaftar(story.reactions),
            myReactions: story.my_reactions ?? [],
            edited: Boolean(story.edited),
            canEdit: milikSaya,
            canDelete: milikSaya || Boolean(options.isAdmin),
            hasAttachment: Boolean(story.foto_url || story.lampiran),
            mentions: (story.mentions ?? []).map((m) => ({
                userId: m.user_id,
                name: m.name,
            })),
            replies: buildCommentTree(story, options),
        }
    })
}

/** Peta id komentar -> id cerita pemiliknya, dari data yang termuat. */
export function commentStoryIndex(
    stories: LoungeStory[],
): Map<number, number> {
    const peta = new Map<number, number>()
    for (const story of stories) {
        for (const komentar of story.comments ?? []) {
            peta.set(komentar.id, story.id)
        }
    }
    return peta
}
