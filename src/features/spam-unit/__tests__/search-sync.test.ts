import { describe, expect, it } from 'vitest'
import { isSpamUnitSearchInSync } from '../lib/search-sync'

describe('isSpamUnitSearchInSync', () => {
    it('sama persis: sinkronisasi URL harus berhenti (direct load ?tab=spm)', () => {
        expect(
            isSpamUnitSearchInSync(
                { tab: 'spm' },
                { tab: 'spm', kecamatan_id: '', desa_id: '', tahun: '' },
            ),
        ).toBe(true)
    })

    it('filter terisi sama: berhenti juga', () => {
        expect(
            isSpamUnitSearchInSync(
                { tab: 'spm', kecamatan_id: 12, desa_id: 34, tahun: '2026' },
                { tab: 'spm', kecamatan_id: 12, desa_id: 34, tahun: '2026' },
            ),
        ).toBe(true)
    })

    it('tab berubah: URL perlu ditulis', () => {
        expect(
            isSpamUnitSearchInSync(
                { tab: 'spm' },
                { tab: 'master', kecamatan_id: '', desa_id: '', tahun: '' },
            ),
        ).toBe(false)
    })

    it('filter berubah atau dibersihkan: URL perlu ditulis', () => {
        expect(
            isSpamUnitSearchInSync(
                { tab: 'spm', kecamatan_id: 12 },
                { tab: 'spm', kecamatan_id: '', desa_id: '', tahun: '' },
            ),
        ).toBe(false)
        expect(
            isSpamUnitSearchInSync(
                { tab: 'spm' },
                { tab: 'spm', kecamatan_id: '', desa_id: '', tahun: '2026' },
            ),
        ).toBe(false)
    })

    it('tanpa search awal (masuk sidebar tanpa query): URL perlu ditulis sekali', () => {
        expect(
            isSpamUnitSearchInSync(undefined, {
                tab: 'spm',
                kecamatan_id: '',
                desa_id: '',
                tahun: '',
            }),
        ).toBe(false)
        expect(
            isSpamUnitSearchInSync(
                {},
                { tab: 'spm', kecamatan_id: '', desa_id: '', tahun: '' },
            ),
        ).toBe(false)
    })
})
