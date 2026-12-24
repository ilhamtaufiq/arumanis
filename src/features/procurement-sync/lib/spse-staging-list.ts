import { isSpseRowImportable } from './spse-bulk-import'
import type { ProcurementStagingPaket, StagingPaginated } from '../types'

/**
 * Logika murni daftar staging SPSE: paginasi, seleksi lintas halaman,
 * dan ambil-semua hasil filter untuk centang semua.
 */

export const SPSE_STAGING_PER_PAGE_OPTIONS = [20, 50, 100] as const

/** Ukuran halaman saat mengambil semua hasil filter (batas backend 200). */
export const SPSE_SELECT_ALL_PER_PAGE = 200

/**
 * Batas wajar centang semua. Di atas ini user diminta mempersempit
 * filter — import massal sekuensial dan Apply untuk ribuan baris tidak
 * masuk akal dalam satu aksi.
 */
export const SPSE_SELECT_ALL_MAX = 2000

export type SpsePageItem = number | 'ellipsis'

/** Nomor halaman dengan elipsis: 1 … 4 5 [6] 7 8 … 20. */
export function spsePageNumbers(currentPage: number, lastPage: number): SpsePageItem[] {
    const last = Math.max(1, Math.floor(lastPage) || 1)
    const current = Math.min(Math.max(1, Math.floor(currentPage) || 1), last)
    if (last <= 7) {
        return Array.from({ length: last }, (_, i) => i + 1)
    }
    const pages = new Set<number>([1, 2, last - 1, last, current - 1, current, current + 1])
    const sorted = [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b)
    const items: SpsePageItem[] = []
    let prev = 0
    for (const page of sorted) {
        if (prev > 0 && page - prev > 1) items.push('ellipsis')
        items.push(page)
        prev = page
    }
    return items
}

/** Rentang baris tampil "a–b dari N" untuk halaman aktif. */
export function spseStagingRange(
    currentPage: number,
    perPage: number,
    total: number,
    shown: number,
): { dari: number; sampai: number } {
    if (total <= 0 || shown <= 0) return { dari: 0, sampai: 0 }
    const dari = (Math.max(1, currentPage) - 1) * perPage + 1
    return { dari, sampai: Math.min(total, dari + shown - 1) }
}

/**
 * Seleksi disimpan sebagai Map id -> baris supaya centang bertahan saat
 * pindah halaman dan hitungan aksi (Apply/Promote/Import ke Berkas)
 * tetap benar untuk baris di luar halaman aktif.
 */
export type SpseSelection = Map<number, ProcurementStagingPaket>

export function toggleSpseSelection(
    selection: SpseSelection,
    row: ProcurementStagingPaket,
    checked: boolean,
): SpseSelection {
    const next = new Map(selection)
    if (checked) next.set(row.id, row)
    else next.delete(row.id)
    return next
}

/** Centang/lepas baris halaman aktif saja; pilihan halaman lain utuh. */
export function setSpsePageSelection(
    selection: SpseSelection,
    pageRows: ProcurementStagingPaket[],
    checked: boolean,
): SpseSelection {
    const next = new Map(selection)
    for (const row of pageRows) {
        if (checked) next.set(row.id, row)
        else next.delete(row.id)
    }
    return next
}

/** Gabungkan hasil centang-semua ke seleksi yang sudah ada. */
export function mergeSpseSelection(
    selection: SpseSelection,
    rows: ProcurementStagingPaket[],
): SpseSelection {
    const next = new Map(selection)
    for (const row of rows) next.set(row.id, row)
    return next
}

export interface SpseSelectionCounts {
    total: number
    /** Baris cocok (bukan unmatched) — sasaran Apply. */
    matched: number
    /** Baris belum cocok — sasaran Promote Draft. */
    unmatched: number
    /** Baris yang bisa diimport ke berkas (cocok + ada pekerjaan). */
    importable: number
}

export function countSpseSelection(rows: ProcurementStagingPaket[]): SpseSelectionCounts {
    const counts: SpseSelectionCounts = { total: rows.length, matched: 0, unmatched: 0, importable: 0 }
    for (const row of rows) {
        if (row.match_status === 'unmatched') counts.unmatched += 1
        else counts.matched += 1
        if (isSpseRowImportable(row)) counts.importable += 1
    }
    return counts
}

/**
 * Ambil semua baris hasil filter lintas halaman untuk centang semua.
 * Gagal di tengah jalan atau total melebihi batas = lempar error;
 * pemanggil tidak menerapkan seleksi sebagian secara diam-diam.
 */
export async function fetchAllSpseStagingRows(
    fetchPage: (page: number, perPage: number) => Promise<StagingPaginated>,
    maxRows: number = SPSE_SELECT_ALL_MAX,
): Promise<ProcurementStagingPaket[]> {
    const rows: ProcurementStagingPaket[] = []
    let page = 1
    let total = Number.POSITIVE_INFINITY
    while (rows.length < total) {
        const res = await fetchPage(page, SPSE_SELECT_ALL_PER_PAGE)
        total = res.total
        if (total > maxRows) {
            throw new Error(
                `Hasil filter ${total} paket melebihi batas centang semua (${maxRows}). ` +
                    'Persempit pencarian/filter dulu.',
            )
        }
        if (res.data.length === 0) break
        rows.push(...res.data)
        page += 1
    }
    if (rows.length < total) {
        throw new Error(
            `Hanya ${rows.length} dari ${total} paket hasil filter yang berhasil diambil. ` +
                'Centang semua dibatalkan, coba lagi.',
        )
    }
    return rows.slice(0, total)
}
