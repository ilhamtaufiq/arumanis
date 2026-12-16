import { describe, expect, it } from 'vitest'
import { formatPersenPdf } from '../pdf-generator'

describe('formatPersenPdf', () => {
    it('mempertahankan dua desimal bobot/persen, tidak dibulatkan ke bulat', () => {
        expect(formatPersenPdf(12.345)).toBe('12.35')
        expect(formatPersenPdf(0.84)).toBe('0.84')
        expect(formatPersenPdf(100)).toBe('100.00')
    })

    it('nilai kosong/tidak valid menjadi 0.00', () => {
        expect(formatPersenPdf(null)).toBe('0.00')
        expect(formatPersenPdf(undefined)).toBe('0.00')
        expect(formatPersenPdf(Number.NaN)).toBe('0.00')
    })
})
