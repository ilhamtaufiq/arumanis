import { describe, expect, it } from 'vitest'
import { hitungRingkasanPaket, statusPaket } from '../lib/ringkasan-paket'

describe('statusPaket', () => {
    it('fisik 100% adalah selesai walau deviasi negatif', () => {
        expect(statusPaket({ fisik: 100, deviasi: -2 })).toBe('selesai')
        expect(statusPaket({ fisik: 120, deviasi: 0 })).toBe('selesai')
    })

    it('deviasi negatif dan belum selesai adalah tertinggal', () => {
        expect(statusPaket({ fisik: 40, deviasi: -0.1 })).toBe('tertinggal')
    })

    it('deviasi nol atau positif adalah sesuai target', () => {
        expect(statusPaket({ fisik: 40, deviasi: 0 })).toBe('sesuai')
        expect(statusPaket({ fisik: 40, deviasi: 3 })).toBe('sesuai')
    })
})

describe('hitungRingkasanPaket', () => {
    it('daftar kosong menghasilkan nol semua', () => {
        const r = hitungRingkasanPaket([])
        expect(r.total).toBe(0)
        expect(r.rataFisik).toBe(0)
        expect(r.serapanPersen).toBe(0)
        expect(r.selesai + r.sesuai + r.tertinggal).toBe(0)
    })

    it('status saling lepas dan jumlahnya sama dengan total', () => {
        const r = hitungRingkasanPaket([
            { fisik: 100, deviasi: -5, keuangan: 90 },
            { fisik: 80, deviasi: 2, keuangan: 70 },
            { fisik: 50, deviasi: -10, keuangan: 40 },
            { fisik: 60, deviasi: 0, keuangan: 55 },
        ])
        expect(r).toMatchObject({ total: 4, selesai: 1, sesuai: 2, tertinggal: 1 })
    })

    it('rata-rata fisik, rencana, dan deviasi konsisten', () => {
        const r = hitungRingkasanPaket([
            { fisik: 80, deviasi: 10, keuangan: 60 },
            { fisik: 40, deviasi: -10, keuangan: 20 },
        ])
        expect(r.rataFisik).toBe(60)
        expect(r.rataRencana).toBe(60)
        expect(r.deviasiRata).toBe(0)
        expect(r.rataKeuangan).toBe(40)
    })

    it('serapan tertimbang pagu memakai nilai rupiah bila ada', () => {
        const r = hitungRingkasanPaket([
            { fisik: 50, deviasi: 0, keuangan: 50, pagu: 300, keuanganNilai: 150 },
            { fisik: 50, deviasi: 0, keuangan: 100, pagu: 100, keuanganNilai: 100 },
        ])
        expect(r.paguDimuat).toBe(400)
        expect(r.terserapDimuat).toBe(250)
        expect(r.serapanPersen).toBe(62.5)
        expect(r.selisihFisikKeuangan).toBe(-12.5)
    })

    it('tanpa nilai rupiah, serapan diturunkan dari persen x pagu', () => {
        const r = hitungRingkasanPaket([
            { fisik: 60, deviasi: 0, keuangan: 50, pagu: 200 },
            { fisik: 60, deviasi: 0, keuangan: 25, pagu: 200 },
        ])
        expect(r.terserapDimuat).toBe(150)
        expect(r.serapanPersen).toBe(37.5)
    })

    it('tanpa pagu, serapan persen jatuh ke rata-rata keuangan', () => {
        const r = hitungRingkasanPaket([
            { fisik: 60, deviasi: 0, keuangan: 50 },
            { fisik: 60, deviasi: 0, keuangan: 30 },
        ])
        expect(r.serapanPersen).toBe(40)
        expect(r.selisihFisikKeuangan).toBe(20)
    })
})
