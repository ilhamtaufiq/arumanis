import { describe, expect, it } from 'vitest'
import { jenisUntuk, perihalNomor, perihalUntukJenis } from '../nomor-surat'

describe('perihalNomor', () => {
    it('menambah nama penyedia setelah judul', () => {
        expect(perihalNomor('SPK', 'CV Maju Jaya')).toBe('Surat Perjanjian Kontrak — CV Maju Jaya')
    })

    it('memakai judul saja bila nama penyedia kosong', () => {
        expect(perihalNomor('SPMK', '   ')).toBe('Surat Perintah Mulai Kerja')
        expect(perihalNomor('SPPBJ', null)).toBe('Surat Penunjukan Penyedia Barang/Jasa')
    })
})

describe('jenisUntuk', () => {
    const daftar = [
        { id: 1, code: 'BASTP' },
        { id: 2, code: ' spk ' },
        { id: 3, code: 'SPK-KONTRAK-2026' },
        { id: 4, code: 'SPK-ADDENDUM' },
        { id: 5, code: 'SPPBJ-DESA' },
        { id: 6, code: 'SPKX' },
        { id: 7, code: null },
    ]

    it('mengambil kode persis dan kode dengan akhiran, tanpa kode yang hanya mirip', () => {
        expect(jenisUntuk(daftar, 'SPK').map((j) => j.id)).toEqual([2, 4, 3])
    })

    it('kosong bila tidak ada jenis yang cocok', () => {
        expect(jenisUntuk(daftar, 'SPMK')).toEqual([])
    })

    it('kolom SPK ikut mengambil SP dan SP-*, tanpa menarik SPPBJ/SPMK', () => {
        const campuran = [
            { id: 1, code: 'SP' },
            { id: 2, code: 'SPK-PL' },
            { id: 3, code: 'SPPBJ-PL' },
            { id: 4, code: 'SPPBJ-T' },
            { id: 5, code: 'SPMK-PL' },
            { id: 6, code: 'SPMK-T' },
            { id: 7, code: 'SP-TENDER' },
            { id: 8, code: 'SPX' },
        ]
        // SPK-PL (kode utama) dulu, lalu SP dan SP-TENDER (alias).
        expect(jenisUntuk(campuran, 'SPK').map((j) => j.id)).toEqual([2, 1, 7])
        expect(jenisUntuk(campuran, 'SPPBJ').map((j) => j.id)).toEqual([4, 3])
        expect(jenisUntuk(campuran, 'SPMK').map((j) => j.id)).toEqual([6, 5])
    })
})

describe('perihalUntukJenis', () => {
    it('jenis SP di kolom kontrak berperihal Surat Perjanjian', () => {
        expect(perihalUntukJenis('SPK', 'SP', 'CV Maju Jaya')).toBe('Surat Perjanjian — CV Maju Jaya')
        expect(perihalUntukJenis('SPK', ' sp-tender ', null)).toBe('Surat Perjanjian')
    })

    it('jenis lain mengikuti perihal kolomnya', () => {
        expect(perihalUntukJenis('SPK', 'SPK-PL', 'CV Maju Jaya')).toBe('Surat Perjanjian Kontrak — CV Maju Jaya')
        expect(perihalUntukJenis('SPPBJ', 'SPPBJ-T', null)).toBe('Surat Penunjukan Penyedia Barang/Jasa')
    })
})

