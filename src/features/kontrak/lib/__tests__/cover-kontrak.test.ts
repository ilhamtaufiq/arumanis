import { describe, expect, it } from 'vitest'
import { parseCoverSimpanHeaders, pesanCoverKontrak, pesanCoverSemua } from '../cover-kontrak'

function headers(values: Record<string, string>) {
    return { get: (name: string) => values[name] ?? null }
}

describe('parseCoverSimpanHeaders', () => {
    it('membaca jumlah tersimpan dan tanda gagal', () => {
        expect(
            parseCoverSimpanHeaders(
                headers({ 'x-cover-berkas-tersimpan': '3', 'x-cover-berkas-gagal': '1' }),
            ),
        ).toEqual({ tersimpan: 3, gagal: true })
    })

    it('tanpa tanda gagal berarti simpan penuh', () => {
        expect(parseCoverSimpanHeaders(headers({ 'x-cover-berkas-tersimpan': '2' }))).toEqual({
            tersimpan: 2,
            gagal: false,
        })
    })

    it('header tidak ada (backend lama) berarti jumlah tidak diketahui', () => {
        expect(parseCoverSimpanHeaders(headers({}))).toEqual({ tersimpan: null, gagal: false })
    })

    it('nilai header tidak valid diperlakukan sebagai tidak diketahui', () => {
        expect(
            parseCoverSimpanHeaders(headers({ 'x-cover-berkas-tersimpan': 'bukan-angka' })),
        ).toEqual({ tersimpan: null, gagal: false })
        expect(parseCoverSimpanHeaders(headers({ 'x-cover-berkas-tersimpan': '-1' }))).toEqual({
            tersimpan: null,
            gagal: false,
        })
    })
})

describe('pesanCoverKontrak', () => {
    it('tampil di semua pekerjaan: sukses, satu file bersama, menimpa cover sebelumnya', () => {
        expect(pesanCoverKontrak({ tersimpan: 3, gagal: false }, 3)).toEqual({
            jenis: 'sukses',
            pesan: 'Cover kontrak dibuat sebagai satu file bersama dan tampil di berkas 3 pekerjaan (menimpa cover sebelumnya)',
        })
    })

    it('hanya sebagian: peringatan dengan jumlah tampil dari total', () => {
        expect(pesanCoverKontrak({ tersimpan: 1, gagal: true }, 3)).toEqual({
            jenis: 'peringatan',
            pesan: 'Cover kontrak dibuat dan diunduh, tetapi hanya tampil di berkas 1 dari 3 pekerjaan',
        })
    })

    it('gagal total: peringatan 0 dari total', () => {
        expect(pesanCoverKontrak({ tersimpan: 0, gagal: true }, 2).jenis).toBe('peringatan')
    })

    it('jumlah di bawah total tetap peringatan walau tanpa tanda gagal', () => {
        expect(pesanCoverKontrak({ tersimpan: 1, gagal: false }, 2).jenis).toBe('peringatan')
    })

    it('backend lama tanpa header: netral tanpa klaim jumlah', () => {
        expect(pesanCoverKontrak({ tersimpan: null, gagal: false }, 2)).toEqual({
            jenis: 'netral',
            pesan: 'Cover kontrak dibuat',
        })
    })
})

describe('pesanCoverSemua', () => {
    const dasar = {
        tahun: 2026,
        total_kontrak: 10,
        berhasil: 10,
        sebagian: 0,
        gagal: 0,
        dilewati_tanpa_pekerjaan: 0,
        total_pekerjaan_tersimpan: 14,
        errors: [],
        errors_dipotong: 0,
    }

    it('semua berhasil: sukses dan menyebut jumlah kontrak serta berkas pekerjaan', () => {
        const pesan = pesanCoverSemua(dasar)
        expect(pesan.jenis).toBe('sukses')
        expect(pesan.pesan).toContain('10 dari 10 kontrak berhasil')
        expect(pesan.pesan).toContain('berkas 14 pekerjaan')
    })

    it('ada sebagian, gagal, dan dilewati: peringatan dengan rincian', () => {
        const pesan = pesanCoverSemua({
            ...dasar,
            berhasil: 7,
            sebagian: 1,
            gagal: 1,
            dilewati_tanpa_pekerjaan: 1,
            total_pekerjaan_tersimpan: 9,
        })
        expect(pesan.jenis).toBe('peringatan')
        expect(pesan.pesan).toContain('7 dari 10 kontrak berhasil')
        expect(pesan.pesan).toContain('1 hanya sebagian')
        expect(pesan.pesan).toContain('1 gagal')
        expect(pesan.pesan).toContain('1 dilewati tanpa pekerjaan')
    })
})
