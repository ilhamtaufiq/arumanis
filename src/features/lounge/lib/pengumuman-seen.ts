import type { Informasi } from '../api/informasi'

/**
 * Penanda pengumuman yang sudah dilihat/ditutup di perangkat ini.
 *
 * Disimpan per id pengumuman beserta cap `updated_at`-nya (jatuh ke
 * `created_at` bila tidak ada), sehingga pengumuman yang diperbarui server
 * kembali dianggap belum dilihat. Ini murni penanda lokal — tidak ada
 * read-tracking di server.
 */

export type SeenMap = Record<string, string>

export const SEEN_STORAGE_KEY = 'lounge-pengumuman-dilihat-v1'

/** Cap versi pengumuman yang menentukan status terlihat. */
export function stampOf(info: Pick<Informasi, 'updated_at' | 'created_at'>): string {
    return info.updated_at ?? info.created_at ?? ''
}

export function isSeen(info: Informasi, seen: SeenMap): boolean {
    const cap = stampOf(info)
    return cap !== '' && seen[String(info.id)] === cap
}

/** Pengumuman terbit yang belum dilihat, urutan daftar dipertahankan. */
export function unseenItems(items: Informasi[], seen: SeenMap): Informasi[] {
    return items.filter((info) => !isSeen(info, seen))
}

/** Tandai satu/beberapa pengumuman terlihat; mengembalikan peta baru. */
export function markSeen(
    seen: SeenMap,
    items: Informasi | Informasi[],
): SeenMap {
    const daftar = Array.isArray(items) ? items : [items]
    const next = { ...seen }
    for (const info of daftar) {
        const cap = stampOf(info)
        if (cap !== '') next[String(info.id)] = cap
    }
    return next
}

export function loadSeen(
    storage: Pick<Storage, 'getItem'> | undefined = typeof window !==
    'undefined'
        ? window.localStorage
        : undefined,
): SeenMap {
    if (!storage) return {}
    try {
        const mentah = storage.getItem(SEEN_STORAGE_KEY)
        if (!mentah) return {}
        const parsed: unknown = JSON.parse(mentah)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return {}
        }
        const seen: SeenMap = {}
        for (const [kunci, nilai] of Object.entries(parsed)) {
            if (typeof nilai === 'string') seen[kunci] = nilai
        }
        return seen
    } catch {
        return {}
    }
}

export function saveSeen(
    seen: SeenMap,
    storage: Pick<Storage, 'setItem'> | undefined = typeof window !==
    'undefined'
        ? window.localStorage
        : undefined,
): void {
    if (!storage) return
    try {
        storage.setItem(SEEN_STORAGE_KEY, JSON.stringify(seen))
    } catch {
        // Penyimpanan penuh/diblokir: penanda lokal bersifat best-effort.
    }
}
