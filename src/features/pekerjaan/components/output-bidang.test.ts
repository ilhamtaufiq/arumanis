import { describe, expect, it } from 'vitest'

import { outputUntukBidang } from './output-bidang'

describe('output per bidang', () => {
    it('AMS mempertahankan daftar komponen lama', () => {
        const ams = outputUntukBidang('AMS')
        expect(ams.komponen).toContain('Sambungan Rumah')
        expect(ams.komponen).toContain('Tangki Septik Individu')
    })

    it('PKP dan Bangtah punya daftar berbeda dari AMS', () => {
        expect(outputUntukBidang('PKP').komponen).toContain('Rumah Layak Huni')
        expect(outputUntukBidang('PKP').komponen).not.toContain('Sambungan Rumah')
        expect(outputUntukBidang('BANGTAH').komponen).toContain('Sertifikat Tanah')
        expect(outputUntukBidang('bangtah').satuan).toContain('Bidang')
    })

    it('bidang tak dikenal/absen memakai daftar AMS lama', () => {
        expect(outputUntukBidang(null)).toBe(outputUntukBidang('AMS'))
        expect(outputUntukBidang('-')).toBe(outputUntukBidang('AMS'))
    })
})
