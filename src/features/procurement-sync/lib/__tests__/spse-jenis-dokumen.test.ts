import { describe, expect, it } from 'vitest'
import { jenisDokumenDariSourcePage } from '../spse-jenis-dokumen'

describe('jenisDokumenDariSourcePage', () => {
    it('halaman paket nontender menjadi SPSE', () => {
        expect(jenisDokumenDariSourcePage('/nontender/11143900000')).toBe('SPSE')
        expect(jenisDokumenDariSourcePage('/nontender')).toBe('SPSE')
        expect(jenisDokumenDariSourcePage('/nontender/11143900000/pengumumanlelang')).toBe('SPSE')
    })

    it('halaman paket tender menjadi SPSE', () => {
        expect(jenisDokumenDariSourcePage('/tender/12345678')).toBe('SPSE')
        expect(jenisDokumenDariSourcePage('/tender')).toBe('SPSE')
    })

    it('penawaran, kualifikasi, dan evaluasi nontender menjadi Penawaran', () => {
        expect(jenisDokumenDariSourcePage('/pesertanontender/11143900000/penawaran')).toBe(
            'Penawaran',
        )
        expect(jenisDokumenDariSourcePage('/cianjurkab/kualifikasinontender/10940597000')).toBe(
            'Penawaran',
        )
        expect(jenisDokumenDariSourcePage('/evaluasinontender/10940597000/detail')).toBe(
            'Penawaran',
        )
    })

    it('penawaran dan evaluasi tender menjadi Penawaran', () => {
        expect(jenisDokumenDariSourcePage('/peserta/12345678/penawaran')).toBe('Penawaran')
        expect(jenisDokumenDariSourcePage('/evaluasi/12345678')).toBe('Penawaran')
    })

    it('tidak tertangkap segmen yang hanya mengandung nontender/tender', () => {
        expect(jenisDokumenDariSourcePage('/pesertanontender/1')).toBe('Penawaran')
        expect(jenisDokumenDariSourcePage('/nontenderx/1')).toBe('Penawaran')
        expect(jenisDokumenDariSourcePage('/tenderx/1')).toBe('Penawaran')
    })

    it('case-insensitive dan mengabaikan query', () => {
        expect(jenisDokumenDariSourcePage('/NonTender/11143900000')).toBe('SPSE')
        expect(jenisDokumenDariSourcePage('/TENDER/12345678?tab=dokumen')).toBe('SPSE')
    })

    it('kosong atau tidak dikenal menjadi Penawaran', () => {
        expect(jenisDokumenDariSourcePage('')).toBe('Penawaran')
        expect(jenisDokumenDariSourcePage(null)).toBe('Penawaran')
        expect(jenisDokumenDariSourcePage(undefined)).toBe('Penawaran')
        expect(jenisDokumenDariSourcePage('/beranda/nontender')).toBe('Penawaran')
    })
})
