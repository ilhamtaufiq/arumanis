import { describe, expect, it } from 'vitest'
import { labelJenisDokumen, waktuIndonesia } from './detail-helpers'

describe('labelJenisDokumen', () => {
    it('memisahkan akronim yang menyatu dengan kata berikutnya', () => {
        expect(labelJenisDokumen('SPSEDokumen')).toBe('SPSE Dokumen')
    })

    it('tidak mengubah label yang sudah benar', () => {
        for (const label of [
            'SPSE Dokumen',
            'RAB',
            'Gambar',
            'Nego',
            'Uji Kualitas Air',
            'Kwitansi Uji Kualitas Air',
            'SUKET DESA',
            'Lainnya',
            'NPHD',
            'Upload BKAD',
            'SPK',
            'Buku Kontrak',
        ]) {
            expect(labelJenisDokumen(label)).toBe(label)
        }
    })

    it('merapikan spasi berlebih', () => {
        expect(labelJenisDokumen('  Buku   Kontrak ')).toBe('Buku Kontrak')
    })
})

describe('waktuIndonesia', () => {
    it('memformat tanggal dan jam dalam Bahasa Indonesia', () => {
        expect(waktuIndonesia('2026-12-14T15:30:00')).toBe('14 Desember 2026 pukul 15.30')
    })

    it('kosong menjadi tanda hubung, string tak terbaca apa adanya', () => {
        expect(waktuIndonesia(null)).toBe('—')
        expect(waktuIndonesia(undefined)).toBe('—')
        expect(waktuIndonesia('')).toBe('—')
        expect(waktuIndonesia('bukan-tanggal')).toBe('bukan-tanggal')
    })
})
