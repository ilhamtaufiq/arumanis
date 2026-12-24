import { describe, expect, it, vi } from 'vitest'
import {
    countSpseSelection,
    fetchAllSpseStagingRows,
    mergeSpseSelection,
    setSpsePageSelection,
    spsePageNumbers,
    spseStagingRange,
    toggleSpseSelection,
    type SpseSelection,
} from '../spse-staging-list'
import type { ProcurementStagingPaket, StagingPaginated } from '../../types'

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

describe('nomor halaman paginasi', () => {
    it('halaman sedikit tampil semua tanpa elipsis', () => {
        expect(spsePageNumbers(1, 1)).toEqual([1])
        expect(spsePageNumbers(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    it('halaman banyak memakai elipsis di kedua sisi', () => {
        expect(spsePageNumbers(10, 20)).toEqual([1, 2, 'ellipsis', 9, 10, 11, 'ellipsis', 19, 20])
    })

    it('di awal dan akhir tidak ada elipsis menggantung', () => {
        expect(spsePageNumbers(1, 20)).toEqual([1, 2, 'ellipsis', 19, 20])
        expect(spsePageNumbers(20, 20)).toEqual([1, 2, 'ellipsis', 19, 20])
        expect(spsePageNumbers(4, 20)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 19, 20])
    })

    it('halaman aktif di luar rentang dijepit', () => {
        expect(spsePageNumbers(99, 5)).toEqual([1, 2, 3, 4, 5])
        expect(spsePageNumbers(0, 0)).toEqual([1])
    })
})

describe('rentang baris tampil', () => {
    it('menghitung a–b dari total', () => {
        expect(spseStagingRange(1, 20, 55, 20)).toEqual({ dari: 1, sampai: 20 })
        expect(spseStagingRange(3, 20, 55, 15)).toEqual({ dari: 41, sampai: 55 })
        expect(spseStagingRange(2, 50, 120, 50)).toEqual({ dari: 51, sampai: 100 })
    })

    it('daftar kosong rentangnya nol', () => {
        expect(spseStagingRange(1, 20, 0, 0)).toEqual({ dari: 0, sampai: 0 })
    })
})

describe('seleksi lintas halaman', () => {
    it('centang halaman lain bertahan saat halaman aktif dicentang/dilepas', () => {
        const halaman1 = [row({ id: 1 }), row({ id: 2, kode_paket: '1002' })]
        const halaman2 = [row({ id: 3, kode_paket: '1003' })]
        let selection: SpseSelection = new Map()
        selection = setSpsePageSelection(selection, halaman1, true)
        selection = setSpsePageSelection(selection, halaman2, true)
        expect([...selection.keys()].sort()).toEqual([1, 2, 3])
        // Lepas halaman 1 saja: pilihan halaman 2 utuh.
        selection = setSpsePageSelection(selection, halaman1, false)
        expect([...selection.keys()]).toEqual([3])
    })

    it('toggle satu baris tidak mengubah seleksi asal', () => {
        const asal: SpseSelection = new Map([[1, row({ id: 1 })]])
        const berikut = toggleSpseSelection(asal, row({ id: 2, kode_paket: '1002' }), true)
        expect(asal.size).toBe(1)
        expect(berikut.size).toBe(2)
        expect(toggleSpseSelection(berikut, row({ id: 1 }), false).has(1)).toBe(false)
    })

    it('gabung centang semua memperbarui baris lama dan menambah yang baru', () => {
        const asal: SpseSelection = new Map([[1, row({ id: 1, nama_paket: 'Lama' })]])
        const gabung = mergeSpseSelection(asal, [
            row({ id: 1, nama_paket: 'Baru' }),
            row({ id: 2, kode_paket: '1002' }),
        ])
        expect(gabung.size).toBe(2)
        expect(gabung.get(1)?.nama_paket).toBe('Baru')
    })

    it('hitungan aksi diturunkan dari baris terpilih, bukan halaman aktif', () => {
        const counts = countSpseSelection([
            row({ id: 1 }),
            row({ id: 2, match_status: 'manual_map', kode_paket: '1002' }),
            row({ id: 3, match_status: 'unmatched', kode_paket: '1003' }),
            row({
                id: 4,
                kode_paket: '1004',
                matched_pekerjaan_id: null,
                pekerjaan: null,
            }),
        ])
        expect(counts).toEqual({ total: 4, matched: 3, unmatched: 1, importable: 2 })
    })
})

describe('ambil semua hasil filter', () => {
    const page = (data: ProcurementStagingPaket[], total: number): StagingPaginated => ({
        data,
        current_page: 1,
        last_page: Math.ceil(total / 200) || 1,
        per_page: 200,
        total,
    })

    it('mengumpulkan semua halaman sampai total tercapai', async () => {
        const fetchPage = vi
            .fn<(p: number, per: number) => Promise<StagingPaginated>>()
            .mockResolvedValueOnce(page([row({ id: 1 }), row({ id: 2 })], 3))
            .mockResolvedValueOnce(page([row({ id: 3 })], 3))
        const rows = await fetchAllSpseStagingRows(fetchPage)
        expect(rows.map((r) => r.id)).toEqual([1, 2, 3])
        expect(fetchPage).toHaveBeenCalledWith(1, 200)
        expect(fetchPage).toHaveBeenCalledWith(2, 200)
    })

    it('hasil kosong selesai tanpa halaman tambahan', async () => {
        const fetchPage = vi.fn(async () => page([], 0))
        await expect(fetchAllSpseStagingRows(fetchPage)).resolves.toEqual([])
        expect(fetchPage).toHaveBeenCalledTimes(1)
    })

    it('total melebihi batas ditolak, bukan diambil sebagian', async () => {
        const fetchPage = vi.fn(async () => page([row({ id: 1 })], 5000))
        await expect(fetchAllSpseStagingRows(fetchPage, 2000)).rejects.toThrow('melebihi batas')
    })

    it('gagal di tengah jalan diteruskan sebagai error', async () => {
        const fetchPage = vi
            .fn<(p: number, per: number) => Promise<StagingPaginated>>()
            .mockResolvedValueOnce(page([row({ id: 1 })], 3))
            .mockRejectedValueOnce(new Error('session SPSE kadaluarsa'))
        await expect(fetchAllSpseStagingRows(fetchPage)).rejects.toThrow('kadaluarsa')
    })

    it('halaman kosong sebelum total tercapai dianggap tidak lengkap', async () => {
        const fetchPage = vi
            .fn<(p: number, per: number) => Promise<StagingPaginated>>()
            .mockResolvedValueOnce(page([row({ id: 1 })], 3))
            .mockResolvedValueOnce(page([], 3))
        await expect(fetchAllSpseStagingRows(fetchPage)).rejects.toThrow('dibatalkan')
    })
})
