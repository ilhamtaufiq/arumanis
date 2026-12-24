import { describe, expect, it } from 'vitest'
import {
    buildSpseBulkImportDocuments,
    countSpseImportableRows,
    formatSpseBulkImportSummary,
    isSpseRowImportable,
    planSpseBulkImport,
    summarizeSpseBulkImport,
} from '../spse-bulk-import'
import type { ProcurementStagingPaket, SpsePackageDocument } from '../../types'

function row(overrides: Partial<ProcurementStagingPaket> = {}): ProcurementStagingPaket {
    return {
        id: 1,
        sync_run_id: 1,
        sumber: 'spse',
        kode_paket: '1001',
        nama_paket: 'Paket uji',
        status_paket: null,
        metode_pengadaan: null,
        jenis_paket: 'nontender',
        matched_pekerjaan_id: 10,
        matched_kontrak_id: null,
        match_status: 'exact_kode_paket',
        pekerjaan: { id: 10, nama_paket: 'Pekerjaan uji' },
        kontrak: null,
        ...overrides,
    }
}

describe('baris staging yang bisa diimport massal', () => {
    it('baris cocok dengan pekerjaan bisa diimport', () => {
        expect(isSpseRowImportable(row())).toBe(true)
        expect(isSpseRowImportable(row({ match_status: 'manual_map' }))).toBe(true)
        expect(isSpseRowImportable(row({ match_status: 'promoted_draft' }))).toBe(true)
    })

    it('baris belum cocok tidak bisa diimport walau ada pekerjaan', () => {
        expect(isSpseRowImportable(row({ match_status: 'unmatched' }))).toBe(false)
    })

    it('baris cocok tanpa pekerjaan tujuan tidak bisa diimport', () => {
        expect(
            isSpseRowImportable(row({ matched_pekerjaan_id: null, pekerjaan: null })),
        ).toBe(false)
    })

    it('pekerjaan dari relasi dipakai bila matched_pekerjaan_id kosong', () => {
        expect(isSpseRowImportable(row({ matched_pekerjaan_id: null }))).toBe(true)
    })

    it('count hanya menghitung baris yang bisa diimport', () => {
        const rows = [
            row({ id: 1 }),
            row({ id: 2, match_status: 'unmatched' }),
            row({ id: 3, matched_pekerjaan_id: null, pekerjaan: null }),
            row({ id: 4, kode_paket: '1002' }),
        ]
        expect(countSpseImportableRows(rows)).toBe(2)
    })
})

describe('antrean import massal', () => {
    it('baris belum cocok dan tanpa pekerjaan dilewati dengan alasan', () => {
        const plan = planSpseBulkImport([
            row({ id: 1, match_status: 'unmatched' }),
            row({ id: 2, matched_pekerjaan_id: null, pekerjaan: null }),
            row({ id: 3, kode_paket: '1002' }),
        ])
        expect(plan.map((e) => e.queued)).toEqual([false, false, true])
        expect(plan[0].skipReason).toContain('Belum cocok')
        expect(plan[1].skipReason).toContain('Tidak ada pekerjaan')
        expect(plan[2].skipReason).toBeNull()
    })

    it('kode paket dan pekerjaan yang sama hanya diimport sekali', () => {
        const plan = planSpseBulkImport([row({ id: 1 }), row({ id: 2 })])
        expect(plan.map((e) => e.queued)).toEqual([true, false])
        expect(plan[1].skipReason).toContain('Duplikat')
    })

    it('kode paket sama untuk kontrak yang sama hanya diimport sekali (konsolidasi)', () => {
        const plan = planSpseBulkImport([
            row({ id: 1, matched_pekerjaan_id: 10, matched_kontrak_id: 99 }),
            row({
                id: 2,
                matched_pekerjaan_id: 11,
                matched_kontrak_id: 99,
                pekerjaan: { id: 11, nama_paket: 'Pekerjaan konsolidasi' },
            }),
        ])
        expect(plan.map((e) => e.queued)).toEqual([true, false])
        expect(plan[1].skipReason).toContain('kontrak yang sama')
    })

    it('kode paket berbeda tetap diimport walau kontraknya sama', () => {
        const plan = planSpseBulkImport([
            row({ id: 1, kode_paket: '1001', matched_kontrak_id: 99 }),
            row({ id: 2, kode_paket: '1002', matched_kontrak_id: 99 }),
        ])
        expect(plan.map((e) => e.queued)).toEqual([true, true])
    })

    it('kode paket sama ke pekerjaan dan kontrak berbeda tetap diimport masing-masing', () => {
        const plan = planSpseBulkImport([
            row({ id: 1, matched_pekerjaan_id: 10, matched_kontrak_id: 98 }),
            row({
                id: 2,
                matched_pekerjaan_id: 11,
                matched_kontrak_id: 99,
                pekerjaan: { id: 11, nama_paket: 'Pekerjaan lain' },
            }),
            row({
                id: 3,
                matched_pekerjaan_id: 12,
                matched_kontrak_id: null,
                pekerjaan: { id: 12, nama_paket: 'Pekerjaan tanpa kontrak' },
            }),
        ])
        expect(plan.map((e) => e.queued)).toEqual([true, true, true])
    })

    it('baris duplikat tidak menghalangi baris lain sesudahnya', () => {
        const plan = planSpseBulkImport([
            row({ id: 1 }),
            row({ id: 2 }),
            row({ id: 3, kode_paket: '1002' }),
        ])
        expect(plan.map((e) => e.queued)).toEqual([true, false, true])
    })
})

describe('dokumen yang ikut import massal', () => {
    const doc = (overrides: Partial<SpsePackageDocument>): SpsePackageDocument => ({
        id: 'd1',
        url: 'https://spse.example/dokumen/1',
        label: 'dokumen.pdf',
        source_page: '/nontender/1001',
        kind: 'download',
        doc_type: 'pdf',
        ...overrides,
    })

    it('file asli dan halaman HTML ikut, endpoint lama tidak', () => {
        const payload = buildSpseBulkImportDocuments([
            doc({ id: 'a', kind: 'download' }),
            doc({ id: 'b', kind: 'generated' }),
            doc({ id: 'c', kind: 'html_page', source_page: '/pesertanontender/rincian' }),
            doc({ id: 'd', kind: 'endpoint' }),
        ])
        expect(payload).toHaveLength(3)
        expect(payload.map((d) => d.jenis_dokumen)).toEqual(['SPSE', 'SPSE', 'Penawaran'])
        expect(payload[0].label).toBe('dokumen.pdf')
    })

    it('tanpa dokumen terpilih otomatis hasilnya kosong', () => {
        expect(buildSpseBulkImportDocuments([doc({ kind: 'endpoint' })])).toEqual([])
        expect(buildSpseBulkImportDocuments([])).toEqual([])
    })
})

describe('ringkasan import massal', () => {
    it('menghitung pekerjaan dan berkas per status akhir', () => {
        const summary = summarizeSpseBulkImport([
            { status: 'berhasil', imported: 5, failed: 1 },
            { status: 'berhasil', imported: 3, failed: 0 },
            { status: 'gagal', imported: 0, failed: 2 },
            { status: 'dilewati', imported: 0, failed: 0 },
            { status: 'dilewati', imported: 0, failed: 0 },
        ])
        expect(summary).toEqual({
            berhasil: 2,
            gagal: 1,
            dilewati: 2,
            berkasImported: 8,
            berkasFailed: 3,
            berkasDilewati: 0,
            berkasTidakShared: 0,
        })
        expect(formatSpseBulkImportSummary(summary)).toBe(
            '2 pekerjaan berhasil, 1 gagal, 2 dilewati — 8 berkas terimport, 3 berkas gagal',
        )
    })

    it('berkas dilewati dedupe dan tidak shared dihitung terpisah dari terimport/gagal', () => {
        const summary = summarizeSpseBulkImport([
            { status: 'berhasil', imported: 3, failed: 0, skippedFiles: 2, tidakShared: 1 },
            { status: 'dilewati', imported: 0, failed: 0, skippedFiles: 4, tidakShared: 0 },
            { status: 'gagal', imported: 0, failed: 2 },
        ])
        expect(summary.berkasImported).toBe(3)
        expect(summary.berkasDilewati).toBe(6)
        expect(summary.berkasTidakShared).toBe(1)
        expect(formatSpseBulkImportSummary(summary)).toBe(
            '1 pekerjaan berhasil, 1 gagal, 1 dilewati — 3 berkas terimport, 2 berkas gagal, ' +
                '6 berkas dilewati (sudah ada), 1 berkas tidak shared ke konsolidasi',
        )
    })
})
