import { describe, expect, it } from 'vitest'
import { parseCoverSimpanHeaders, pesanCoverKontrak } from '../cover-kontrak'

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
    it('tersimpan di semua pekerjaan: sukses dan menyebut menimpa cover sebelumnya', () => {
        expect(pesanCoverKontrak({ tersimpan: 3, gagal: false }, 3)).toEqual({
            jenis: 'sukses',
            pesan: 'Cover kontrak dibuat dan disimpan di berkas 3 pekerjaan (menimpa cover sebelumnya)',
        })
    })

    it('tersimpan sebagian: peringatan dengan jumlah tersimpan dari total', () => {
        expect(pesanCoverKontrak({ tersimpan: 1, gagal: true }, 3)).toEqual({
            jenis: 'peringatan',
            pesan: 'Cover kontrak dibuat dan diunduh, tetapi hanya tersimpan di berkas 1 dari 3 pekerjaan',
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
