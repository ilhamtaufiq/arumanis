import api from '@/lib/api-client'

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Informasi {
    id: number
    judul: string
    isi: string
    kategori: 'fitur-baru' | 'pemeliharaan' | 'pengumuman' | 'lainnya'
    terbit: boolean
    tampil_dari: string | null
    tampil_sampai: string | null
    created_by: number | null
    created_at: string | null
    updated_at: string | null
    likes_count?: number
    comments_count?: number
    liked_by_me?: boolean
}

export interface InformasiListResponse {
    data: Informasi[]
    meta?: {
        current_page: number
        last_page: number
        per_page: number
        total: number
    }
    links?: {
        first: string
        last: string
        prev: string | null
        next: string | null
    }
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const getInformasi = (params?: { page?: number; per_page?: number; kategori?: string }) =>
    api.get<InformasiListResponse>('/informasi', {
        params: params as Record<string, string | number | undefined>,
    })

export const getInformasiById = (id: number) =>
    api.get<{ data: Informasi }>(`/informasi/${id}`)
