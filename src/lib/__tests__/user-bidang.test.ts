import { describe, expect, it } from 'vitest'
import {
    bidangEfektif,
    bolehAksesBidang,
    normalisasiBidangs,
    resolveAksesBidang,
    saringBidangDiizinkan,
    tandaTanganBidangs,
} from '@/lib/user-bidang'

const AMS = { id: 1, kode: 'AMS', nama: 'Air Minum dan Sanitasi' }
const PKP = { id: 2, kode: 'PKP', nama: 'Perumahan dan Permukiman' }
const BANGTAH = { id: 3, kode: 'BANGTAH', nama: 'Bangunan Gedung dan Pertanahan' }

describe('resolveAksesBidang', () => {
    it('bidangs absen (API lama) = perilaku lama semua bidang, bukan gerbang', () => {
        const akses = resolveAksesBidang({ roles: ['user'] })
        expect(akses.mode).toBe('semua')
        expect(akses.kodeDiizinkan).toBeNull()
        expect(bolehAksesBidang(akses, 'PKP')).toBe(true)
    })

    it('bidangs null juga diperlakukan sebagai absen', () => {
        expect(resolveAksesBidang({ roles: ['user'], bidangs: null }).mode).toBe('semua')
    })

    it('bidangs [] eksplisit + bukan admin = belum ditugaskan', () => {
        const akses = resolveAksesBidang({ roles: ['user'], bidangs: [] })
        expect(akses.mode).toBe('belum-ditugaskan')
        expect(bolehAksesBidang(akses, 'AMS')).toBe(false)
        expect(bidangEfektif(akses, 'AMS')).toBeNull()
    })

    it('admin selalu semua bidang, termasuk bidangs absen atau []', () => {
        expect(resolveAksesBidang({ roles: ['admin'] }).mode).toBe('semua')
        expect(resolveAksesBidang({ roles: [{ name: 'admin' }], bidangs: [] }).mode).toBe('semua')
        const akses = resolveAksesBidang({ roles: ['admin'], bidangs: [AMS, PKP, BANGTAH] })
        expect(akses.mode).toBe('semua')
        expect(akses.satuBidang).toBe(false)
    })

    it('satu bidang: terkunci ke bidangnya, permintaan lain diabaikan', () => {
        const akses = resolveAksesBidang({ roles: ['user'], bidangs: [AMS] })
        expect(akses.mode).toBe('terbatas')
        expect(akses.satuBidang).toBe(true)
        expect(bidangEfektif(akses, null)).toBe('AMS')
        expect(bidangEfektif(akses, 'PKP')).toBe('AMS')
        expect(bolehAksesBidang(akses, 'pkp')).toBe(false)
        expect(bolehAksesBidang(akses, 'AMS')).toBe(true)
    })

    it('multi-bidang: gabungan miliknya, ?bidang= luar izin diabaikan', () => {
        const akses = resolveAksesBidang({ roles: ['user'], bidangs: [PKP, AMS] })
        expect(akses.kodeDiizinkan).toEqual(['AMS', 'PKP'])
        expect(bidangEfektif(akses, null)).toBeNull()
        expect(bidangEfektif(akses, 'PKP')).toBe('PKP')
        expect(bidangEfektif(akses, 'BANGTAH')).toBeNull()
    })

    it('kode bidang tidak diketahui tidak ditolak dari frontend', () => {
        const akses = resolveAksesBidang({ roles: ['user'], bidangs: [AMS] })
        expect(bolehAksesBidang(akses, null)).toBe(true)
        expect(bolehAksesBidang(akses, '-')).toBe(true)
    })
})

describe('normalisasiBidangs & tandaTanganBidangs', () => {
    it('membedakan absen, kosong, dan terisi', () => {
        expect(normalisasiBidangs(undefined)).toBeUndefined()
        expect(normalisasiBidangs(null)).toBeUndefined()
        expect(normalisasiBidangs([])).toEqual([])
        expect(tandaTanganBidangs(undefined)).not.toBe(tandaTanganBidangs([]))
        expect(tandaTanganBidangs([])).not.toBe(tandaTanganBidangs([AMS]))
    })

    it('menormalkan kode kapital, membuang duplikat dan entri rusak', () => {
        const hasil = normalisasiBidangs([
            { id: 3, kode: 'bangtah', nama: 'Bangunan Gedung dan Pertanahan' },
            { id: 3, kode: 'BANGTAH', nama: 'duplikat' },
            { kode: 'AMS' },
            'bukan objek',
            { id: 1, kode: 'AMS', nama: '' },
        ])
        expect(hasil).toEqual([
            { id: 1, kode: 'AMS', nama: 'AMS' },
            { id: 3, kode: 'BANGTAH', nama: 'Bangunan Gedung dan Pertanahan' },
        ])
    })
})

describe('saringBidangDiizinkan', () => {
    const semua = [{ kode: 'AMS' }, { kode: 'PKP' }, { kode: 'BANGTAH' }]

    it('mode semua tidak menyaring, terbatas hanya milik user, belum ditugaskan kosong', () => {
        expect(saringBidangDiizinkan(semua, resolveAksesBidang({ roles: ['user'] }))).toHaveLength(3)
        expect(
            saringBidangDiizinkan(semua, resolveAksesBidang({ roles: ['user'], bidangs: [AMS, BANGTAH] })),
        ).toEqual([{ kode: 'AMS' }, { kode: 'BANGTAH' }])
        expect(saringBidangDiizinkan(semua, resolveAksesBidang({ roles: ['user'], bidangs: [] }))).toEqual([])
    })
})
