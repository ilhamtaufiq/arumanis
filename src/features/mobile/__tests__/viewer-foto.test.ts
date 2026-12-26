import { describe, expect, it } from 'vitest'
import {
    SKALA_MAKS,
    arahSwipe,
    batasiGeser,
    batasiIndeks,
    batasiSkala,
    indeksBerikutnya,
    indeksSebelumnya,
    skalaDariPinch,
} from '../lib/viewer-foto'

describe('navigasi viewer foto', () => {
    it('berikutnya dan sebelumnya bergerak satu foto', () => {
        expect(indeksBerikutnya(2, 15)).toBe(3)
        expect(indeksSebelumnya(2, 15)).toBe(1)
    })

    it('berhenti di foto pertama dan terakhir, tidak memutar', () => {
        expect(indeksSebelumnya(0, 15)).toBe(0)
        expect(indeksBerikutnya(14, 15)).toBe(14)
        expect(indeksBerikutnya(0, 1)).toBe(0)
        expect(indeksSebelumnya(0, 1)).toBe(0)
    })

    it('indeks di luar rentang dipaksa masuk', () => {
        expect(batasiIndeks(-3, 15)).toBe(0)
        expect(batasiIndeks(99, 15)).toBe(14)
        expect(batasiIndeks(3, 0)).toBe(0)
    })
})

describe('swipe viewer foto', () => {
    it('geser ke kiri membuka foto berikutnya, ke kanan sebelumnya', () => {
        expect(arahSwipe(-80, 5)).toBe(1)
        expect(arahSwipe(80, -5)).toBe(-1)
    })

    it('geseran pendek atau dominan vertikal tidak memindah foto', () => {
        expect(arahSwipe(-20, 0)).toBe(0)
        expect(arahSwipe(-80, 120)).toBe(0)
        expect(arahSwipe(0, 0)).toBe(0)
    })
})

describe('zoom dan pan viewer foto', () => {
    it('skala dibatasi 1 sampai maksimum', () => {
        expect(batasiSkala(0.5)).toBe(1)
        expect(batasiSkala(2)).toBe(2)
        expect(batasiSkala(10)).toBe(SKALA_MAKS)
    })

    it('pinch mengikuti rasio jarak dua jari', () => {
        expect(skalaDariPinch(1, 100, 200)).toBe(2)
        expect(skalaDariPinch(2, 100, 50)).toBe(1)
        expect(skalaDariPinch(1, 0, 200)).toBe(1)
    })

    it('pan nol pada skala 1 dan dibatasi saat zoom', () => {
        expect(batasiGeser({ x: 100, y: 100 }, 1, 400, 800)).toEqual({ x: 0, y: 0 })
        // Skala 2 pada panggung 400x800: maks geser 200 x 400.
        expect(batasiGeser({ x: 999, y: -999 }, 2, 400, 800)).toEqual({ x: 200, y: -400 })
        expect(batasiGeser({ x: 50, y: -50 }, 2, 400, 800)).toEqual({ x: 50, y: -50 })
    })
})
