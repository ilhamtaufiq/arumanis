import type { NavGroup } from './layout/type'

/**
 * Pencarian Alt+A hanya untuk dua hal: menu dan paket pekerjaan.
 *
 * Hasil data dari GET /search berisi banyak kategori (Kontrak, Penyedia,
 * Kegiatan, Desa, Dokumentasi, Penerima Manfaat, Output, Progress, ...).
 * Di Alt+A hanya kategori Pekerjaan yang ditampilkan; pencarian lengkap
 * semua kategori tetap tersedia di halaman /search, dan endpoint /search
 * tidak berubah.
 */
export type HasilPencarian = {
    id: number | string
    type: string
    title: string
    subtitle?: string
    url?: string
}

export const TIPE_PAKET_PEKERJAAN = 'Pekerjaan'

/** Grup atau menu yang tidak ditampilkan di pencarian Alt+A (sidebar tidak terpengaruh). */
export const MENU_DISEMBUNYIKAN_DARI_ALT_A = new Set([
    'Dokumentasi',
    'Desa',
    'Output',
    'Penerima',
    'Progres Pekerjaan',
    'Peta Progress',
    'Kontrak',
])

/** Ambil hanya paket pekerjaan dari hasil GET /search. */
export function saringPaketPekerjaan<T extends { type: string }>(
    hasil: readonly T[] | null | undefined,
): T[] {
    if (!hasil) return []
    return hasil.filter((item) => item.type === TIPE_PAKET_PEKERJAAN)
}

/** Buang grup/menu yang disembunyikan dari Alt+A, termasuk sub-menu di dalamnya. */
export function saringMenuAltA(navGroups: NavGroup[]): NavGroup[] {
    return navGroups
        .filter((group) => !MENU_DISEMBUNYIKAN_DARI_ALT_A.has(group.title))
        .map((group) => ({
            ...group,
            items: group.items
                .filter((item) => !MENU_DISEMBUNYIKAN_DARI_ALT_A.has(item.title))
                .map((item) =>
                    item.items
                        ? {
                              ...item,
                              items: item.items.filter(
                                  (sub) => !MENU_DISEMBUNYIKAN_DARI_ALT_A.has(sub.title),
                              ),
                          }
                        : item,
                )
                .filter((item) => item.url || (item.items && item.items.length > 0)),
        }))
        .filter((group) => group.items.length > 0)
}

/** Saring menu dengan kata kunci ketikan (judul, judul induk, dan keywords menu). */
export function saringMenuDenganQuery(navGroups: NavGroup[], query: string): NavGroup[] {
    const q = query.trim().toLowerCase()
    if (!q) return navGroups
    return navGroups
        .map((group) => ({
            ...group,
            items: group.items
                .map((item) => ({
                    ...item,
                    items: item.items?.filter((sub) =>
                        `${item.title} ${sub.title} ${(sub.keywords ?? []).join(' ')}`
                            .toLowerCase()
                            .includes(q),
                    ),
                }))
                .filter(
                    (item) =>
                        item.title.toLowerCase().includes(q) ||
                        (item.keywords ?? []).some((keyword) =>
                            keyword.toLowerCase().includes(q),
                        ) ||
                        (item.items && item.items.length > 0),
                ),
        }))
        .filter((group) => group.items.length > 0)
}
