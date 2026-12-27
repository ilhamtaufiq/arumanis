import { describe, expect, it } from 'vitest'

import { kodeBidangDariKegiatan, outputUntukBidang } from './output-bidang'

describe('output per bidang', () => {
    it('AMS memuat komponen baku tanpa label generik MCK', () => {
        const ams = outputUntukBidang('AMS')
        expect(ams.komponen).toContain('Sambungan Rumah')
        expect(ams.komponen).toContain('Tangki Septik Individu')
        expect(ams.komponen).toContain('MCK Individu')
        expect(ams.komponen).toContain('MCK Komunal')
        expect(ams.komponen).not.toContain('MCK')
    })

    it('AMS memuat komponen sah Jamban, Bilik Toilet, dan IPAL', () => {
        const ams = outputUntukBidang('AMS')
        expect(ams.komponen).toContain('Jamban')
        expect(ams.komponen).toContain('Bilik Toilet')
        expect(ams.komponen).toContain('IPAL')
    })

    it('satuan SR dan Liter/Detik hanya ada di AMS, bukan PKP/Bangtah', () => {
        expect(outputUntukBidang('AMS').satuan).toContain('SR')
        expect(outputUntukBidang('AMS').satuan).toContain('Liter/Detik')
        expect(outputUntukBidang('PKP').satuan).not.toContain('SR')
        expect(outputUntukBidang('PKP').satuan).not.toContain('Liter/Detik')
        expect(outputUntukBidang('BANGTAH').satuan).not.toContain('SR')
        expect(outputUntukBidang('BANGTAH').satuan).not.toContain('Liter/Detik')
        expect(outputUntukBidang('PKP').satuan).toContain('Kilometer')
        expect(outputUntukBidang('BANGTAH').satuan).toContain('Bidang')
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

describe('kode bidang dari kegiatan', () => {
    it('memetakan kode sub kegiatan PKP dan Bangtah', () => {
        expect(kodeBidangDariKegiatan({ kode_sub_giat: '1.04.02.2.01.0001' })).toBe('PKP')
        expect(kodeBidangDariKegiatan({ kode_sub_giat: '2.10.11.2.01.0001' })).toBe('BANGTAH')
    })

    it('sub bidang air minum/sanitasi adalah AMS', () => {
        expect(kodeBidangDariKegiatan({ sub_bidang: 'Air Minum' })).toBe('AMS')
        expect(kodeBidangDariKegiatan({ sub_bidang: 'sanitasi' })).toBe('AMS')
        expect(kodeBidangDariKegiatan({ kode_sub_giat: '1.03.03.2.01.0022', sub_bidang: 'Air Minum' })).toBe('AMS')
    })

    it('tanpa sinyal bidang hasilnya null (belum terpetakan)', () => {
        expect(kodeBidangDariKegiatan(null)).toBeNull()
        expect(kodeBidangDariKegiatan({})).toBeNull()
        expect(kodeBidangDariKegiatan({ kode_sub_giat: '1.03.10.2.01.0001', sub_bidang: 'Jalan' })).toBeNull()
    })
})
