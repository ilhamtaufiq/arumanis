import api from '@/lib/api-client'

/**
 * Adapter terpusat kontrak API Lounge.
 *
 * Semua bentuk request/response backend Lounge hanya diasumsikan di berkas
 * ini, supaya penyesuaian kontrak (mis. amplop `{ data: ... }` vs array
 * langsung) cukup diubah di satu tempat tanpa menyentuh komponen.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

/** Tipe konten yang bisa diberi like di Lounge. */
export type LikeableType = 'lounge_story' | 'lounge_comment' | 'informasi'

/** Tipe konten yang bisa diberi komentar. */
export type CommentableType = 'lounge_story' | 'informasi'

/** Reaksi tambahan selain like hati. */
export type ReactionType = 'thumbs' | 'party' | 'insight'

export type ReactionCounts = Record<ReactionType, number>

/** Mention terdaftar pada sebuah node (cerita/komentar). */
export interface LoungeMention {
    user_id: number
    name: string
}

/** Kandidat autocomplete mention. Tanpa email, sesuai kontrak backend. */
export interface MentionUser {
    id: number
    name: string
    avatar: string | null
    role?: string | null
}

/** Lampiran cerita: satu gambar atau satu dokumen. */
export interface LoungeLampiran {
    url: string
    nama: string
    mime: string
    /** Ukuran berkas dalam byte. */
    ukuran: number
    jenis: 'gambar' | 'dokumen'
}

export interface LoungeStory {
    id: number
    user_id: number
    user_name: string | null
    user_avatar: string | null
    caption: string | null
    foto_url: string | null
    lampiran?: LoungeLampiran | null
    likes_count: number
    comments_count: number
    liked_by_me: boolean
    created_at: string | null
    /** Id komentar yang ditandai menyelesaikan cerita, bila ada. */
    resolved_comment_id?: number | null
    edited?: boolean
    reactions?: Partial<ReactionCounts> | null
    my_reactions?: ReactionType[] | null
    mentions?: LoungeMention[] | null
    /** Komentar datar (flat) cerita ini; pohon dibangun dari `parent_id`. */
    comments?: LoungeComment[] | null
}

export interface LoungeComment {
    id: number
    user_id: number
    user_name: string | null
    user_avatar: string | null
    body: string
    created_at: string | null
    /** Induk balasan; null untuk komentar tingkat atas pada cerita. */
    parent_id?: number | null
    edited?: boolean
    likes_count?: number
    liked_by_me?: boolean
    reactions?: Partial<ReactionCounts> | null
    my_reactions?: ReactionType[] | null
    mentions?: LoungeMention[] | null
}

export interface LoungeListResponse {
    data: LoungeStory[]
    meta: {
        current_page: number
        last_page: number
        per_page: number
        total: number
    }
}

export interface LoungeCommentListResponse {
    data: LoungeComment[]
    meta?: {
        current_page: number
        last_page: number
        per_page: number
        total: number
    }
}

/** Urutan cerita dari server. */
export type StorySort = 'newest' | 'oldest' | 'top'

/** Filter cerita dari server. */
export type StoryFilter = 'all' | 'unanswered' | 'mine' | 'resolved'

export interface StoryListParams {
    page?: number
    per_page?: number
    sort?: StorySort
    filter?: StoryFilter
}

// ─── Story ────────────────────────────────────────────────────────────────────

export const getStories = (params?: StoryListParams) =>
    api.get<LoungeListResponse>('/lounge/story', {
        params: params as Record<string, string | number | undefined>,
    })

export const createStory = (fd: FormData) =>
    api.post<{ data: LoungeStory }>('/lounge/story', fd)

/**
 * Tambahkan mention ke FormData buat cerita.
 *
 * Backend hanya membaca field multipart bernama persis `mention_user_ids`
 * berisi JSON array (`[1,2]`) atau daftar koma (`1,2`) — field berulang
 * `mention_user_ids[]` tidak dibaca dan mention akan diam-diam hilang.
 */
export function appendMentionUserIds(fd: FormData, mentionIds: number[]): void {
    if (mentionIds.length > 0) {
        fd.append('mention_user_ids', JSON.stringify(mentionIds))
    }
}

export const updateStory = (
    id: number,
    payload: { caption: string; mention_user_ids?: number[] },
) => api.patch<{ data: LoungeStory }>(`/lounge/story/${id}`, payload)

export const deleteStory = (id: number) =>
    api.delete<{ message: string }>(`/lounge/story/${id}`)

export const restoreStory = (id: number) =>
    api.post<{ message: string }>(`/lounge/story/${id}/restore`, {})

/** Tandai/batalkan komentar penyelesai cerita (pemilik cerita/admin). */
export const setResolvedComment = (storyId: number, commentId: number | null) =>
    api.put<{ message: string }>(`/lounge/story/${storyId}/resolved`, {
        comment_id: commentId,
    })

// ─── Like ─────────────────────────────────────────────────────────────────────

export const toggleLike = (likeableType: LikeableType, likeableId: number) =>
    api.post<{ liked: boolean; likes_count: number }>('/lounge/like', {
        likeable_type: likeableType,
        likeable_id: likeableId,
    })

// ─── Reaksi ───────────────────────────────────────────────────────────────────

export interface ReactionResult {
    active: boolean
    counts: ReactionCounts
}

const REACTION_TYPES: ReactionType[] = ['thumbs', 'party', 'insight']

function normalisasiCounts(raw: unknown): ReactionCounts {
    const sumber = (raw ?? {}) as Partial<Record<ReactionType, unknown>>
    const counts = {} as ReactionCounts
    for (const tipe of REACTION_TYPES) {
        const nilai = Number(sumber[tipe])
        counts[tipe] = Number.isFinite(nilai) ? nilai : 0
    }
    return counts
}

/** Toggle reaksi pada cerita/komentar; respons dinormalisasi di sini. */
export async function toggleReaction(
    targetType: 'lounge_story' | 'lounge_comment',
    targetId: number,
    reaction: ReactionType,
): Promise<ReactionResult> {
    const res = await api.post<unknown>('/lounge/reaction', {
        target_type: targetType,
        target_id: targetId,
        reaction,
    })
    const isi = (
        res && typeof res === 'object' && 'data' in res
            ? (res as { data: unknown }).data
            : res
    ) as { active?: unknown; counts?: unknown } | null
    return {
        active: Boolean(isi?.active),
        counts: normalisasiCounts(isi?.counts),
    }
}

// ─── Comment ─────────────────────────────────────────────────────────────────

export const getComments = (
    commentableType: CommentableType,
    commentableId: number,
    params?: { page?: number; per_page?: number },
) =>
    api.get<LoungeCommentListResponse>('/lounge/comment', {
        params: {
            commentable_type: commentableType,
            commentable_id: commentableId,
            ...(params?.page !== undefined && { page: params.page }),
            ...(params?.per_page !== undefined && { per_page: params.per_page }),
        } as Record<string, string | number | undefined>,
    })

export interface CreateCommentOptions {
    parentId?: number | null
    mentionUserIds?: number[]
}

export const createComment = (
    commentableType: CommentableType,
    commentableId: number,
    body: string,
    options: CreateCommentOptions = {},
) =>
    api.post<{ data: LoungeComment }>('/lounge/comment', {
        commentable_type: commentableType,
        commentable_id: commentableId,
        body,
        ...(options.parentId ? { parent_id: options.parentId } : {}),
        ...(options.mentionUserIds && options.mentionUserIds.length > 0
            ? { mention_user_ids: options.mentionUserIds }
            : {}),
    })

export const updateComment = (
    id: number,
    payload: { body: string; mention_user_ids?: number[] },
) => api.patch<{ data: LoungeComment }>(`/lounge/comment/${id}`, payload)

export const deleteComment = (id: number) =>
    api.delete<{ message: string }>(`/lounge/comment/${id}`)

export const restoreComment = (id: number) =>
    api.post<{ message: string }>(`/lounge/comment/${id}/restore`, {})

// ─── Mention ──────────────────────────────────────────────────────────────────

/**
 * Kandidat mention untuk autocomplete (maks 8, diri sendiri dikecualikan
 * server). Amplop respons dinormalisasi: array langsung atau `{ data: [] }`.
 */
export async function getMentionUsers(q: string): Promise<MentionUser[]> {
    const res = await api.get<unknown>('/lounge/mention-users', {
        params: { q },
    })
    const daftar = Array.isArray(res)
        ? res
        : ((res as { data?: unknown } | null)?.data ?? [])
    if (!Array.isArray(daftar)) return []
    return daftar
        .filter(
            (u): u is { id: number; name: string; avatar?: unknown; role?: unknown } =>
                Boolean(u) &&
                typeof u === 'object' &&
                typeof (u as { id?: unknown }).id === 'number' &&
                typeof (u as { name?: unknown }).name === 'string',
        )
        .slice(0, 8)
        .map((u) => ({
            id: u.id,
            name: u.name,
            avatar: typeof u.avatar === 'string' ? u.avatar : null,
            role: typeof u.role === 'string' ? u.role : null,
        }))
}

// ─── Reaksi (hitungan) ───────────────────────────────────────────────────────

export interface LoungeCount {
    id: number
    likes_count: number
    comments_count: number
    liked_by_me: boolean
}

/** Hitungan like/komentar untuk sekumpulan id (dipakai pengumuman). */
export const getCounts = (likeableType: LikeableType, ids: number[]) =>
    api.get<{ data: LoungeCount[] }>('/lounge/counts', {
        params: { likeable_type: likeableType, ids: ids.join(',') },
    })

// ─── Real-time ───────────────────────────────────────────────────────────────

export interface LoungeEvent {
    type: string
    target_type: 'lounge_story' | 'informasi'
    target_id: number
    actor_id: number
}

export interface LoungeEventResponse {
    seq: number
    events: LoungeEvent[]
}

/** Long-poll event Lounge. Tertahan di server sampai `wait` detik. */
export const getLoungeEvents = (since: number, wait = 20, signal?: AbortSignal) =>
    api.get<LoungeEventResponse>('/lounge/events', {
        params: { since, wait },
        signal,
    })

// ─── Presence: online dan terakhir terlihat ──────────────────────────────────

/**
 * Satu pengguna pada daftar presence. Tanpa email/telepon, sesuai kontrak
 * backend. `is_online` dihitung server (heartbeat terakhir dalam 2 menit).
 */
export interface PresenceUser {
    id: number
    name: string
    avatar: string | null
    role: string | null
    /** ISO UTC waktu heartbeat terakhir. */
    last_seen_at: string
    is_online: boolean
    is_me: boolean
}

export interface PresenceResponse {
    /** Paling baru terlihat dulu, maks 100 baris dari server. */
    data: PresenceUser[]
    /** Jumlah pengguna online saat ini (seluruhnya, bukan hanya `data`). */
    online_count: number
}

/**
 * Heartbeat presence: memberi tahu server pengguna sedang membuka arumanis.
 * Tanpa keterangan halaman/aktivitas apa pun. Server membatasi penulisan
 * paling sering sekitar 30 detik sekali per pengguna.
 */
export const sendPresenceHeartbeat = () =>
    api.post<{ data: { last_seen_at: string | null; is_online: boolean } }>(
        '/lounge/presence',
        {},
    )

/** Daftar online/terakhir terlihat; amplop respons dinormalisasi di sini. */
export async function getPresence(): Promise<PresenceResponse> {
    const res = await api.get<unknown>('/lounge/presence')
    const isi = (res ?? {}) as { data?: unknown; online_count?: unknown }
    const daftar = Array.isArray(isi.data) ? isi.data : []
    const data = daftar
        .filter(
            (u): u is Record<string, unknown> =>
                Boolean(u) &&
                typeof u === 'object' &&
                typeof (u as { id?: unknown }).id === 'number' &&
                typeof (u as { name?: unknown }).name === 'string' &&
                typeof (u as { last_seen_at?: unknown }).last_seen_at ===
                    'string',
        )
        .map((u) => ({
            id: u.id as number,
            name: u.name as string,
            avatar: typeof u.avatar === 'string' ? u.avatar : null,
            role: typeof u.role === 'string' ? u.role : null,
            last_seen_at: u.last_seen_at as string,
            is_online: u.is_online === true,
            is_me: u.is_me === true,
        }))
    const onlineCount = Number(isi.online_count)
    return {
        data,
        online_count: Number.isFinite(onlineCount)
            ? onlineCount
            : data.filter((u) => u.is_online).length,
    }
}
