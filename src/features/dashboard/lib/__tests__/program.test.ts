import { describe, expect, it } from 'vitest'
import type { ProgramKegiatan } from '../../types'
import { hitungSerapanProgram, kegiatanKeCsv, saringKegiatan, statusKegiatan } from '../program'

function item(partial: Partial<ProgramKegiatan>): ProgramKegiatan {
    return {
        id: 1,
        nama_program: 'PROGRAM AIR MINUM',
        nama_kegiatan: 'Pengelolaan SPAM',
        nama_sub_kegiatan: 'Operasi SPAM',
        sumber_dana: 'DAU',
        tahun_anggaran: '2026',
        pagu_kegiatan: 0,
        pekerjaan_aktif: 0,
        pekerjaan_batal: 0,
        belum_berkontrak: 0,
        berjalan: 0,
        selesai: 0,
        output: 0,
        penerima: 0,
        jiwa: 0,
        penerima_individu: 0,
        penerima_komunal: 0,
        progres_fisik_rata: null,
        progres_paket_tercatat: 0,
        nilai_kontrak: 0,
        sp2d_total: 0,
        pagu_pekerjaan_aktif: 0,
        output_teratas: [],
        per_kecamatan: [],
        ...partial,
    }
}

const items = [
    item({ id: 1, pekerjaan_aktif: 10, berjalan: 10, progres_fisik_rata: 60 }),
    item({
        id: 2,
        nama_sub_kegiatan: 'Pembangunan SPALD',
        sumber_dana: 'PAD',
        pekerjaan_aktif: 4,
        belum_berkontrak: 4,
        pekerjaan_batal: 2,
    }),
    item({ id: 3, nama_sub_kegiatan: 'Rehabilitasi SPAM', pekerjaan_aktif: 3, selesai: 3, progres_fisik_rata: 100 }),
]

describe('program', () => {
    it('serapan terhadap kontrak, pagu bila belum ada kontrak, null bila tanpa basis', () => {
        expect(hitungSerapanProgram(item({ sp2d_total: 750, nilai_kontrak: 1000, pagu_pekerjaan_aktif: 2000 }))).toEqual({
            percent: 75,
            basis: 'kontrak',
            basisValue: 1000,
        })
        expect(hitungSerapanProgram(item({ sp2d_total: 500, pagu_pekerjaan_aktif: 1000 }))).toEqual({
            percent: 50,
            basis: 'pagu',
            basisValue: 1000,
        })
        expect(hitungSerapanProgram(item({ sp2d_total: 500 })).percent).toBeNull()
    })

    it('label status ringkas dari partisi paket', () => {
        expect(statusKegiatan(items[0])).toBe('Berjalan')
        expect(statusKegiatan(items[1])).toBe('Belum berkontrak')
        expect(statusKegiatan(items[2])).toBe('Selesai')
        expect(statusKegiatan(item({}))).toBe('Tanpa pekerjaan aktif')
    })

    it('saring cari, sumber dana, dan status termasuk batal', () => {
        const dasar = { cari: '', sumberDana: 'semua', status: null, urutan: 'pekerjaan' } as const
        expect(saringKegiatan(items, dasar).map((row) => row.id)).toEqual([1, 2, 3])
        expect(saringKegiatan(items, { ...dasar, cari: 'spald' }).map((row) => row.id)).toEqual([2])
        expect(saringKegiatan(items, { ...dasar, sumberDana: 'PAD' }).map((row) => row.id)).toEqual([2])
        expect(saringKegiatan(items, { ...dasar, status: 'batal' }).map((row) => row.id)).toEqual([2])
        expect(saringKegiatan(items, { ...dasar, status: 'selesai' }).map((row) => row.id)).toEqual([3])
    })

    it('urutan progres menaruh item tanpa data di belakang', () => {
        const hasil = saringKegiatan(items, { cari: '', sumberDana: 'semua', status: null, urutan: 'progres' })
        expect(hasil.map((row) => row.id)).toEqual([3, 1, 2])
    })

    it('CSV memakai pemisah titik koma dan desimal koma', () => {
        const csv = kegiatanKeCsv([item({ progres_fisik_rata: 61.4, sp2d_total: 500, nilai_kontrak: 1000 })])
        expect(csv).toContain('Kegiatan;Program;Sumber dana')
        expect(csv).toContain('Operasi SPAM;PROGRAM AIR MINUM;DAU')
        expect(csv).toContain('61,4')
        expect(csv).toContain('50,0;kontrak')
    })
})
