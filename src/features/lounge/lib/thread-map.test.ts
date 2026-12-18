import { describe, expect, it } from 'vitest'
import type { LoungeComment, LoungeStory } from '../api/lounge'
import {
    buildCommentTree,
    commentNodeId,
    parseNodeId,
    storiesToThread,
    storyNodeId,
    storyQueryParams,
} from './thread-map'

function komentar(
    sebagian: Partial<LoungeComment> & { id: number },
): LoungeComment {
    return {
        user_id: 2,
        user_name: 'Budi',
        user_avatar: null,
        body: `komentar ${sebagian.id}`,
        created_at: '2026-12-18T10:00:00+07:00',
        parent_id: null,
        ...sebagian,
    }
}

function cerita(sebagian: Partial<LoungeStory> = {}): LoungeStory {
    return {
        id: 10,
        user_id: 1,
        user_name: 'Ani',
        user_avatar: null,
        caption: 'Cerita lapangan',
        foto_url: null,
        likes_count: 3,
        comments_count: 0,
        liked_by_me: false,
        created_at: '2026-12-18T09:00:00+07:00',
        comments: [],
        ...sebagian,
    }
}

describe('storyQueryParams', () => {
    it('memetakan urutan/filter ke parameter API', () => {
        expect(storyQueryParams('top', 'unanswered', 2, 10)).toEqual({
            sort: 'top',
            filter: 'unanswered',
            page: 2,
            per_page: 10,
        })
        expect(storyQueryParams('oldest', 'resolved', 1, 20)).toEqual({
            sort: 'oldest',
            filter: 'resolved',
            page: 1,
            per_page: 20,
        })
    })

    it('nilai tak dikenal jatuh ke bawaan aman', () => {
        expect(
            storyQueryParams(
                'acak' as never,
                'semua' as never,
                1,
                10,
            ),
        ).toEqual({ sort: 'newest', filter: 'all', page: 1, per_page: 10 })
    })
})

describe('parseNodeId', () => {
    it('membedakan node cerita dan komentar ber-id sama', () => {
        expect(parseNodeId(storyNodeId(7))).toEqual({ kind: 'story', id: 7 })
        expect(parseNodeId(commentNodeId(7))).toEqual({
            kind: 'comment',
            id: 7,
        })
        expect(parseNodeId('lain')).toBeNull()
    })
})

describe('buildCommentTree', () => {
    it('menyusun balasan bersarang dari parent_id secara kronologis', () => {
        const story = cerita({
            comments: [
                komentar({ id: 3, parent_id: 1, created_at: '2026-12-18T11:00:00+07:00' }),
                komentar({ id: 1, created_at: '2026-12-18T10:00:00+07:00' }),
                komentar({ id: 2, parent_id: 1, created_at: '2026-12-18T10:30:00+07:00' }),
                komentar({ id: 4, created_at: '2026-12-18T12:00:00+07:00' }),
            ],
        })
        const pohon = buildCommentTree(story, { currentUserId: 9 })
        expect(pohon.map((n) => n.id)).toEqual(['c:1', 'c:4'])
        expect(pohon[0]?.replies?.map((n) => n.id)).toEqual(['c:2', 'c:3'])
    })

    it('induk hilang/terhapus tampil sebagai tingkat atas, tidak disembunyikan', () => {
        const story = cerita({
            comments: [
                komentar({ id: 1 }),
                komentar({ id: 2, parent_id: 999 }),
                komentar({ id: 3, parent_id: 3 }),
            ],
        })
        const pohon = buildCommentTree(story, { currentUserId: 9 })
        expect(pohon.map((n) => n.id)).toEqual(['c:1', 'c:2', 'c:3'])
    })

    it('siklus parent_id tidak membuat pohon tak berujung', () => {
        const story = cerita({
            comments: [
                komentar({ id: 1, parent_id: 2 }),
                komentar({ id: 2, parent_id: 1 }),
            ],
        })
        const pohon = buildCommentTree(story, { currentUserId: 9 })
        const semua = pohon.flatMap((n) => [
            n.id,
            ...(n.replies ?? []).map((r) => r.id),
        ])
        expect(semua.sort()).toEqual(['c:1', 'c:2'])
    })

    it('badge Penulis cerita, resolved, dan hak aksi berdasarkan id', () => {
        const story = cerita({
            resolved_comment_id: 2,
            comments: [
                komentar({ id: 1, user_id: 1, user_name: 'Ani' }),
                komentar({ id: 2, user_id: 2, user_name: 'Budi' }),
            ],
        })
        // Pemilik cerita (id 1) boleh menyelesaikan; edit hanya milik sendiri.
        const pohon = buildCommentTree(story, { currentUserId: 1 })
        expect(pohon[0]?.badge).toBe('Penulis cerita')
        expect(pohon[0]?.canEdit).toBe(true)
        expect(pohon[1]?.badge).toBeUndefined()
        expect(pohon[1]?.resolved).toBe(true)
        expect(pohon[1]?.canResolve).toBe(true)
        expect(pohon[1]?.canEdit).toBe(false)
        expect(pohon[1]?.canDelete).toBe(false)

        // Pengguna lain tidak boleh menyelesaikan; admin boleh hapus.
        const pohonLain = buildCommentTree(story, { currentUserId: 9 })
        expect(pohonLain[1]?.canResolve).toBe(false)
        const pohonAdmin = buildCommentTree(story, {
            currentUserId: 9,
            isAdmin: true,
        })
        expect(pohonAdmin[1]?.canResolve).toBe(true)
        expect(pohonAdmin[1]?.canDelete).toBe(true)
        expect(pohonAdmin[1]?.canEdit).toBe(false)
    })
})

describe('storiesToThread', () => {
    it('cerita jadi node utama dengan reaksi, mention, dan lampiran', () => {
        const [node] = storiesToThread(
            [
                cerita({
                    foto_url: 'https://contoh/foto.jpg',
                    edited: true,
                    reactions: { thumbs: 2, party: 0, insight: 1 },
                    my_reactions: ['insight'],
                    mentions: [{ user_id: 2, name: 'Budi' }],
                }),
            ],
            { currentUserId: 1 },
        )
        expect(node?.id).toBe('s:10')
        expect(node?.hasAttachment).toBe(true)
        expect(node?.edited).toBe(true)
        expect(node?.canEdit).toBe(true)
        expect(node?.reactions).toEqual([
            { type: 'thumbs', count: 2 },
            { type: 'insight', count: 1 },
        ])
        expect(node?.myReactions).toEqual(['insight'])
        expect(node?.mentions).toEqual([{ userId: 2, name: 'Budi' }])
    })
})
