import { describe, expect, it } from 'vitest'
import { isSpamUnitSearchInSync, spamUnitUrlTab } from '../lib/search-sync'

const spmPolos = { tab: 'spm', kecamatan_id: '', desa_id: '', tahun: '' } as const

describe('spamUnitUrlTab', () => {
    it('tab default spm tidak ditulis ke URL', () => {
        expect(spamUnitUrlTab({ tab: 'spm', desa_id: '' })).toBeUndefined()
        expect(spamUnitUrlTab({ tab: 'spm' })).toBeUndefined()
    })

    it('spm dengan filter desa tetap ditulis agar refresh tidak pindah ke master', () => {
        expect(spamUnitUrlTab({ tab: 'spm', desa_id: 34 })).toBe('spm')
    })

    it('tab lain selalu ditulis', () => {
        expect(spamUnitUrlTab({ tab: 'master', desa_id: '' })).toBe('master')
        expect(spamUnitUrlTab({ tab: 'kelembagaan', desa_id: '' })).toBe('kelembagaan')
        expect(spamUnitUrlTab({ tab: 'integration', desa_id: '' })).toBe('integration')
    })
})

describe('isSpamUnitSearchInSync', () => {
    it('URL bersih /spam-unit sudah sinkron dengan tab default: tidak navigate', () => {
        expect(isSpamUnitSearchInSync({}, spmPolos)).toBe(true)
        expect(isSpamUnitSearchInSync(undefined, spmPolos)).toBe(true)
    })

    it('link lama ?tab=spm dibersihkan sekali', () => {
        expect(isSpamUnitSearchInSync({ tab: 'spm' }, spmPolos)).toBe(false)
    })

    it('filter kecamatan/tahun tanpa tab sudah sinkron', () => {
        expect(
            isSpamUnitSearchInSync(
                { kecamatan_id: 12, tahun: '2026' },
                { tab: 'spm', kecamatan_id: 12, desa_id: '', tahun: '2026' },
            ),
        ).toBe(true)
    })

    it('spm + desa: tab=spm di URL sudah sinkron, tanpa tab belum', () => {
        const state = { tab: 'spm', kecamatan_id: '', desa_id: 34, tahun: '' } as const
        expect(isSpamUnitSearchInSync({ tab: 'spm', desa_id: 34 }, state)).toBe(true)
        expect(isSpamUnitSearchInSync({ desa_id: 34 }, state)).toBe(false)
    })

    it('tab berubah: URL perlu ditulis', () => {
        expect(
            isSpamUnitSearchInSync(
                {},
                { tab: 'master', kecamatan_id: '', desa_id: '', tahun: '' },
            ),
        ).toBe(false)
        expect(
            isSpamUnitSearchInSync(
                { tab: 'master' },
                { tab: 'master', kecamatan_id: '', desa_id: '', tahun: '' },
            ),
        ).toBe(true)
    })

    it('filter berubah atau dibersihkan: URL perlu ditulis', () => {
        expect(
            isSpamUnitSearchInSync(
                { kecamatan_id: 12 },
                spmPolos,
            ),
        ).toBe(false)
        expect(
            isSpamUnitSearchInSync(
                {},
                { tab: 'spm', kecamatan_id: '', desa_id: '', tahun: '2026' },
            ),
        ).toBe(false)
    })
})
