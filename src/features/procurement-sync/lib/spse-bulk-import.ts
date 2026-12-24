import { isSpseDocAutoSelected } from './spse-document-kinds'
import { jenisDokumenDariSourcePage } from './spse-jenis-dokumen'
import type { ProcurementStagingPaket, SpsePackageDocument } from '../types'

/**
 * Logika murni import berkas SPSE massal (semua baris staging tercentang).
 *
 * Import dijalankan frontend-only memakai endpoint import per pekerjaan
 * yang sama dengan dialog import single. Dedupe di sini mencegah
 * pekerjaan/paket yang sama diimport dua kali dalam satu batch; import
 * ulang di batch lain dilewati dedupe backend per berkas (hasilnya
 * dilaporkan sebagai berkas dilewati, bukan berkas baru).
 */

export type SpseBulkImportStatus =
    | 'menunggu'
    | 'memproses'
    | 'berhasil'
    | 'gagal'
    | 'dilewati'

export interface SpseBulkImportPlanEntry {
    row: ProcurementStagingPaket
    /** Pekerjaan tujuan import; null bila baris belum terpetakan. */
    pekerjaanId: number | null
    /** true = masuk antrean import; false = dilewati sejak awal. */
    queued: boolean
    /** Alasan dilewati (belum cocok / tidak ada pekerjaan / duplikat). */
    skipReason: string | null
}

export interface SpseBulkImportResultEntry {
    status: SpseBulkImportStatus
    imported: number
    failed: number
    /** Berkas dilewati dedupe backend karena sudah ada. */
    skippedFiles?: number
    /** Berkas hasil import yang tidak terikat kontrak (tidak shared). */
    tidakShared?: number
}

export interface SpseBulkImportSummary {
    berhasil: number
    gagal: number
    dilewati: number
    berkasImported: number
    berkasFailed: number
    berkasDilewati: number
    berkasTidakShared: number
}

/** Pekerjaan tujuan satu baris staging, sama seperti dialog import single. */
export function pekerjaanIdDariRow(row: ProcurementStagingPaket): number | null {
    return row.matched_pekerjaan_id ?? row.pekerjaan?.id ?? null
}

/**
 * Baris bisa diimport massal bila sudah cocok (bukan `unmatched`) dan
 * punya pekerjaan tujuan — syarat yang sama dengan tombol Import per baris.
 */
export function isSpseRowImportable(row: ProcurementStagingPaket): boolean {
    return row.match_status !== 'unmatched' && pekerjaanIdDariRow(row) !== null
}

export function countSpseImportableRows(rows: ProcurementStagingPaket[]): number {
    return rows.filter(isSpseRowImportable).length
}

/**
 * Susun antrean import dari baris tercentang, urutan dipertahankan.
 *
 * Baris yang belum cocok / tidak punya pekerjaan dilewati. Dalam satu
 * batch, paket yang sama hanya diimport sekali untuk:
 * - pekerjaan yang sama (`kode_paket` + `pekerjaan_id` sama), dan
 * - kontrak yang sama (`kode_paket` + `matched_kontrak_id` sama) —
 *   berkas kontrak mirror satu sumber, jadi import kedua hanya membuat
 *   berkas duplikat di kontrak yang sama.
 * Kode paket berbeda tetap masing-masing diimport walau kontraknya sama.
 */
export function planSpseBulkImport(
    rows: ProcurementStagingPaket[],
): SpseBulkImportPlanEntry[] {
    const seenPekerjaan = new Set<string>()
    const seenKontrak = new Set<string>()
    return rows.map((row) => {
        const pekerjaanId = pekerjaanIdDariRow(row)
        if (row.match_status === 'unmatched' || pekerjaanId === null) {
            return {
                row,
                pekerjaanId,
                queued: false,
                skipReason:
                    row.match_status === 'unmatched'
                        ? 'Belum cocok dengan pekerjaan arumanis'
                        : 'Tidak ada pekerjaan tujuan',
            }
        }
        const kunciPekerjaan = `${row.kode_paket}::pekerjaan::${pekerjaanId}`
        if (seenPekerjaan.has(kunciPekerjaan)) {
            return {
                row,
                pekerjaanId,
                queued: false,
                skipReason: 'Duplikat — paket dan pekerjaan yang sama sudah masuk antrean',
            }
        }
        const kunciKontrak =
            row.matched_kontrak_id !== null
                ? `${row.kode_paket}::kontrak::${row.matched_kontrak_id}`
                : null
        if (kunciKontrak !== null && seenKontrak.has(kunciKontrak)) {
            return {
                row,
                pekerjaanId,
                queued: false,
                skipReason:
                    'Duplikat — paket yang sama sudah diimport untuk kontrak yang sama (berkas kontrak satu sumber)',
            }
        }
        seenPekerjaan.add(kunciPekerjaan)
        if (kunciKontrak !== null) seenKontrak.add(kunciKontrak)
        return { row, pekerjaanId, queued: true, skipReason: null }
    })
}

/**
 * Dokumen yang ikut import massal: sama seperti pilihan otomatis dialog
 * import single (file asli + halaman HTML rincian yang dikonversi PDF;
 * endpoint lama tidak ikut), jenis dokumen dari halaman sumber, label
 * tetap nama file.
 */
export function buildSpseBulkImportDocuments(documents: SpsePackageDocument[]) {
    return documents
        .filter((doc) => isSpseDocAutoSelected(doc.kind))
        .map((doc) => ({
            url: doc.url,
            jenis_dokumen: jenisDokumenDariSourcePage(doc.source_page),
            label: doc.label,
        }))
}

export function summarizeSpseBulkImport(
    entries: SpseBulkImportResultEntry[],
): SpseBulkImportSummary {
    const summary: SpseBulkImportSummary = {
        berhasil: 0,
        gagal: 0,
        dilewati: 0,
        berkasImported: 0,
        berkasFailed: 0,
        berkasDilewati: 0,
        berkasTidakShared: 0,
    }
    for (const entry of entries) {
        if (entry.status === 'berhasil') summary.berhasil += 1
        else if (entry.status === 'gagal') summary.gagal += 1
        else if (entry.status === 'dilewati') summary.dilewati += 1
        summary.berkasImported += entry.imported
        summary.berkasFailed += entry.failed
        summary.berkasDilewati += entry.skippedFiles ?? 0
        summary.berkasTidakShared += entry.tidakShared ?? 0
    }
    return summary
}

export function formatSpseBulkImportSummary(summary: SpseBulkImportSummary): string {
    const dasar =
        `${summary.berhasil} pekerjaan berhasil, ${summary.gagal} gagal, ` +
        `${summary.dilewati} dilewati — ${summary.berkasImported} berkas terimport, ` +
        `${summary.berkasFailed} berkas gagal`
    const tambahan: string[] = []
    if (summary.berkasDilewati > 0) {
        tambahan.push(`${summary.berkasDilewati} berkas dilewati (sudah ada)`)
    }
    if (summary.berkasTidakShared > 0) {
        tambahan.push(`${summary.berkasTidakShared} berkas tidak shared ke konsolidasi`)
    }
    return tambahan.length > 0 ? `${dasar}, ${tambahan.join(', ')}` : dasar
}
