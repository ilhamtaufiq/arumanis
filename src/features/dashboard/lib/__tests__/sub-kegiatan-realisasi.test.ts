import { describe, expect, it } from 'vitest'
import type { SubKegiatanStat } from '../../types'
import {
    badgeSelisih,
    chipSubKegiatan,
    formatPersenId,
    formatRupiahRingkas,
    hitungSerapan,
    ringkasanRealisasi,
    urutkanRealisasi,
} from '../sub-kegiatan-realisasi'

function item(partial: Partial<SubKegiatanStat>): SubKegiatanStat {
    return {
        name: 'Sub Kegiatan',
        count: 0,
        paguM: 0,
        progress: 0,
        hasProgress: false,
        sp2dTotal: 0,
        kontrakTotal: 0,
        batal: 0,
        belumBerkontrak: 0,
        ...partial,
    }
}

describe('format panel realisasi sub kegiatan', () => {
    it('memformat rupiah ringkas dengan koma desimal', () => {
        expect(formatRupiahRingkas(5_400_000_000)).toBe('Rp5,4 M')
        expect(formatRupiahRingkas(714_800_000)).toBe('Rp714,8 jt')
        expect(formatRupiahRingkas(600_000_000)).toBe('Rp600,0 jt')
        expect(formatRupiahRingkas(850)).toBe('Rp850')
        expect(formatRupiahRingkas(-100_000_000)).toBe('-Rp100,0 jt')
    })

    it('memformat persen dengan koma desimal', () => {
        expect(formatPersenId(75.24)).toBe('75,2%')
        expect(formatPersenId(100)).toBe('100,0%')
    })
})

describe('hitungSerapan', () => {
    it('memakai kontrak sebagai basis bila ada', () => {
        const serapan = hitungSerapan(item({ sp2dTotal: 750, kontrakTotal: 1000, paguM: 2 }))
        expect(serapan).toEqual({ percent: 75, basis: 'kontrak', basisValue: 1000 })
    })

    it('memakai pagu bila belum berkontrak', () => {
        const serapan = hitungSerapan(item({ sp2dTotal: 500_000, paguM: 1 }))
        expect(serapan).toEqual({ percent: 50, basis: 'pagu', basisValue: 1_000_000 })
    })

    it('percent null bila tidak ada basis', () => {
        expect(hitungSerapan(item({ sp2dTotal: 10 })).percent).toBeNull()
    })
})

describe('badgeSelisih', () => {
    it('merah bila pembayaran tertinggal >= 10 poin', () => {
        const row = item({ sp2dTotal: 439, kontrakTotal: 1000, progress: 61.4, hasProgress: true })
        expect(badgeSelisih(row, hitungSerapan(row))).toEqual({
            tone: 'red',
            label: 'Pembayaran tertinggal 17,5 poin dari fisik',
        })
    })

    it('amber bila fisik di depan 3-10 poin dan hijau bila sejalan', () => {
        const depan = item({ sp2dTotal: 592, kontrakTotal: 1000, progress: 63.7, hasProgress: true })
        expect(badgeSelisih(depan, hitungSerapan(depan))?.tone).toBe('amber')
        const sejalan = item({ sp2dTotal: 752, kontrakTotal: 1000, progress: 74, hasProgress: true })
        expect(badgeSelisih(sejalan, hitungSerapan(sejalan))).toEqual({
            tone: 'green',
            label: 'SP2D dan fisik sejalan',
        })
    })

    it('amber bila SP2D di depan fisik >= 3 poin', () => {
        const row = item({ sp2dTotal: 900, kontrakTotal: 1000, progress: 80, hasProgress: true })
        expect(badgeSelisih(row, hitungSerapan(row))).toEqual({
            tone: 'amber',
            label: 'SP2D 10,0 poin di depan fisik',
        })
    })

    it('null bila progres fisik tidak tersedia', () => {
        const row = item({ sp2dTotal: 500, kontrakTotal: 1000, hasProgress: false })
        expect(badgeSelisih(row, hitungSerapan(row))).toBeNull()
    })
})

describe('chipSubKegiatan', () => {
    it('hanya dari akronim di nama', () => {
        expect(chipSubKegiatan('Pembangunan Sistem Penyediaan Air Minum (SPAM) Jaringan Perpipaan')).toBe('SPAM')
        expect(chipSubKegiatan('Pembangunan Sistem Pengelolaan Air Limbah Domestik (SPALD) Terpusat')).toBe('SPALD')
        expect(chipSubKegiatan('Penyediaan Unit Pengolahan Setempat')).toBeNull()
    })
})

describe('ringkasanRealisasi', () => {
    it('menjumlah SP2D, basis, paket, dan batal dari item tampil', () => {
        const ringkasan = ringkasanRealisasi([
            item({ sp2dTotal: 750, kontrakTotal: 1000, count: 10, batal: 2 }),
            item({ sp2dTotal: 250, kontrakTotal: 500, count: 5, batal: 1 }),
        ])
        expect(ringkasan.totalSp2d).toBe(1000)
        expect(ringkasan.totalBasis).toBe(1500)
        expect(ringkasan.basisLabel).toBe('kontrak')
        expect(ringkasan.serapanPercent).toBeCloseTo(66.67, 1)
        expect(ringkasan.sisa).toBe(500)
        expect(ringkasan.totalPaket).toBe(15)
        expect(ringkasan.totalBatal).toBe(3)
        expect(ringkasan.jumlahSubKegiatan).toBe(2)
    })

    it('label campuran bila ada basis kontrak dan pagu', () => {
        const ringkasan = ringkasanRealisasi([
            item({ sp2dTotal: 10, kontrakTotal: 100 }),
            item({ sp2dTotal: 10, paguM: 1 }),
        ])
        expect(ringkasan.basisLabel).toBe('kontrak/pagu')
    })

    it('total batal dari respons stats mengalahkan jumlah batal item tampil', () => {
        const ringkasan = ringkasanRealisasi(
            [item({ sp2dTotal: 750, kontrakTotal: 1000, count: 10, batal: 2 })],
            21,
        )
        expect(ringkasan.totalBatal).toBe(21)
        expect(ringkasan.totalPaket).toBe(10)
    })

    it('sisa negatif bila SP2D melebihi basis', () => {
        const ringkasan = ringkasanRealisasi([item({ sp2dTotal: 1200, kontrakTotal: 1000 })])
        expect(ringkasan.sisa).toBe(-200)
        expect(ringkasan.serapanPercent).toBe(120)
    })
})

describe('urutkanRealisasi', () => {
    const rows = [
        item({ name: 'Sejalan', sp2dTotal: 752, kontrakTotal: 1000, progress: 74, hasProgress: true }),
        item({ name: 'Tertinggal', sp2dTotal: 439, kontrakTotal: 1000, progress: 61.4, hasProgress: true }),
        item({ name: 'Tanpa fisik', sp2dTotal: 100, kontrakTotal: 5000, hasProgress: false }),
    ]

    it('perhatian: selisih terbesar dulu, tanpa fisik di belakang', () => {
        expect(urutkanRealisasi(rows, 'perhatian').map((r) => r.name)).toEqual(['Tertinggal', 'Sejalan', 'Tanpa fisik'])
    })

    it('serapan: terendah dulu', () => {
        expect(urutkanRealisasi(rows, 'serapan').map((r) => r.name)).toEqual(['Tanpa fisik', 'Tertinggal', 'Sejalan'])
    })

    it('basis: nilai terbesar dulu dan tidak mengubah array asal', () => {
        expect(urutkanRealisasi(rows, 'basis')[0].name).toBe('Tanpa fisik')
        expect(rows[0].name).toBe('Sejalan')
    })
})
