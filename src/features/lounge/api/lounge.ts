import api from '@/lib/api-client'

// ─── Types ───────────────────────────────────────────────────────────────────

/** Tipe konten yang bisa diberi like/komentar di Lounge. */
export type LikeableType = 'lounge_story' | 'informasi'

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
}

export interface LoungeComment {
    id: number
    user_id: number
    user_name: string | null
    user_avatar: string | null
    body: string
    created_at: string | null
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

// ─── Story ────────────────────────────────────────────────────────────────────

export const getStories = (params?: { page?: number; per_page?: number }) =>
    api.get<LoungeListResponse>('/lounge/story', {
        params: params as Record<string, string | number | undefined>,
    })

export const createStory = (fd: FormData) =>
    api.post<{ data: LoungeStory }>('/lounge/story', fd)

export const deleteStory = (id: number) =>
    api.delete<{ message: string }>(`/lounge/story/${id}`)

// ─── Like ─────────────────────────────────────────────────────────────────────

export const toggleLike = (
    likeableType: 'lounge_story' | 'informasi',
    likeableId: number,
) =>
    api.post<{ liked: boolean; likes_count: number }>('/lounge/like', {
        likeable_type: likeableType,
        likeable_id: likeableId,
    })

// ─── Comment ─────────────────────────────────────────────────────────────────

export const getComments = (
    commentableType: 'lounge_story' | 'informasi',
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

export const createComment = (
    commentableType: 'lounge_story' | 'informasi',
    commentableId: number,
    body: string,
) =>
    api.post<{ data: LoungeComment }>('/lounge/comment', {
        commentable_type: commentableType,
        commentable_id: commentableId,
        body,
    })

export const deleteComment = (id: number) =>
    api.delete<{ message: string }>(`/lounge/comment/${id}`)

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
