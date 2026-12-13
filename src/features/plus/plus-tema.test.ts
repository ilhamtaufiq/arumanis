import { describe, expect, it } from 'vitest'

import { bacaTemaPlus, modeEfektif, simpanTemaPlus, TEMA_PLUS_BAWAAN } from '@/features/plus/plus-tema'

describe('tema arumanis+', () => {
    it('bawaan pink-ungu terang bila belum ada simpanan', () => {
        expect(bacaTemaPlus(null)).toEqual(TEMA_PLUS_BAWAAN)
        expect(bacaTemaPlus({ getItem: () => null })).toEqual({ mode: 'terang', preset: 'arumanis' })
    })

    it('membaca pilihan tersimpan dan menolak nilai rusak', () => {
        expect(bacaTemaPlus({ getItem: () => '{"mode":"gelap","preset":"tangerine"}' })).toEqual({
            mode: 'gelap',
            preset: 'tangerine',
        })
        expect(bacaTemaPlus({ getItem: () => '{"mode":"ungu","preset":"neon"}' })).toEqual(TEMA_PLUS_BAWAAN)
        expect(bacaTemaPlus({ getItem: () => 'bukan json' })).toEqual(TEMA_PLUS_BAWAAN)
    })

    it('menyimpan pilihan sebagai JSON', () => {
        let tersimpan = ''
        simpanTemaPlus({ setItem: (_k, v) => { tersimpan = v } }, { mode: 'sistem', preset: 'soft-pop' })
        expect(JSON.parse(tersimpan)).toEqual({ mode: 'sistem', preset: 'soft-pop' })
    })

    it('mode sistem mengikuti preferensi sistem operasi', () => {
        expect(modeEfektif('sistem', true)).toBe('gelap')
        expect(modeEfektif('sistem', false)).toBe('terang')
        expect(modeEfektif('gelap', false)).toBe('gelap')
        expect(modeEfektif('terang', true)).toBe('terang')
    })
})
