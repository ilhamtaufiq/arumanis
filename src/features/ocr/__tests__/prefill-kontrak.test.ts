import { describe, expect, it } from 'vitest'
import {
    bacaPrefillKontrak,
    buatPrefillKontrak,
    parseNilaiRupiah,
    parseTanggalKeIso,
} from '../lib/prefill-kontrak'

describe('parseTanggalKeIso', () => {
    it('menerima format ISO dan numerik Indonesia', () => {
        expect(parseTanggalKeIso('2026-12-12')).toBe('2026-12-12')
        expect(parseTanggalKeIso('12-12-2026')).toBe('2026-12-12')
        expect(parseTanggalKeIso('5/3/2026')).toBe('2026-03-05')
        expect(parseTanggalKeIso('05.03.2026')).toBe('2026-03-05')
    })

    it('menerima nama bulan Indonesia, singkatan, dan awalan hari', () => {
        expect(parseTanggalKeIso('12 Desember 2026')).toBe('2026-12-12')
        expect(parseTanggalKeIso('12 Des 2026')).toBe('2026-12-12')
        expect(parseTanggalKeIso('Senin, 5 Januari 2026')).toBe('2026-01-05')
        expect(parseTanggalKeIso('17 agustus 2026')).toBe('2026-08-17')
    })

    it('menolak tanggal mustahil dan format tak dikenal', () => {
        expect(parseTanggalKeIso('31 Februari 2026')).toBeNull()
        expect(parseTanggalKeIso('29 Februari 2026')).toBeNull()
        expect(parseTanggalKeIso('29 Februari 2028')).toBe('2028-02-29')
        expect(parseTanggalKeIso('12/13/2026')).toBeNull()
        expect(parseTanggalKeIso('Desember 2026')).toBeNull()
        expect(parseTanggalKeIso('')).toBeNull()
        expect(parseTanggalKeIso(null)).toBeNull()
        expect(parseTanggalKeIso(undefined)).toBeNull()
    })
})

describe('parseNilaiRupiah', () => {
    it('memparse format Rupiah Indonesia', () => {
        expect(parseNilaiRupiah('Rp150.000.000,00')).toBe(150_000_000)
        expect(parseNilaiRupiah('Rp 150.000.000,-')).toBe(150_000_000)
        expect(parseNilaiRupiah('150.000.000')).toBe(150_000_000)
        expect(parseNilaiRupiah('150000000')).toBe(150_000_000)
        expect(parseNilaiRupiah('Rp. 1.250.500,50')).toBe(1_250_500.5)
    })

    it('menolak kata, format US, dan nilai kosong/nol', () => {
        expect(parseNilaiRupiah('150 juta')).toBeNull()
        expect(parseNilaiRupiah('150,000,000')).toBeNull()
        expect(parseNilaiRupiah('seratus juta rupiah')).toBeNull()
        expect(parseNilaiRupiah('Rp0')).toBeNull()
        expect(parseNilaiRupiah('')).toBeNull()
        expect(parseNilaiRupiah(null)).toBeNull()
    })
})

describe('buatPrefillKontrak + bacaPrefillKontrak', () => {
    it('menyusun params hanya dari field yang ternormalisasi', () => {
        const prefill = buatPrefillKontrak({
            nomor_spk: ' 027/SPK/AMS/2026 ',
            tanggal_spk: '12 Desember 2026',
            nilai_kontrak: 'Rp150.000.000,00',
            pelaksana: 'CV Contoh',
        })
        expect(prefill).toEqual({
            spk: '027/SPK/AMS/2026',
            tgl_spk: '2026-12-12',
            nilai_kontrak: '150000000',
        })
        expect(bacaPrefillKontrak(prefill)).toEqual({
            spk: '027/SPK/AMS/2026',
            tgl_spk: '2026-12-12',
            nilai_kontrak: 150_000_000,
        })
    })

    it('field null/tak terbaca tidak ikut prefill', () => {
        expect(buatPrefillKontrak({ nomor_spk: null, tanggal_spk: 'tidak terbaca', nilai_kontrak: null }))
            .toEqual({})
        expect(buatPrefillKontrak(null)).toEqual({})
    })

    it('params hasil ubahan manual divalidasi ulang', () => {
        expect(bacaPrefillKontrak({ tgl_spk: '2026-02-31', nilai_kontrak: '-5', spk: '  ' })).toEqual({})
        expect(bacaPrefillKontrak({ nilai_kontrak: 'bukan-angka' })).toEqual({})
        expect(bacaPrefillKontrak({})).toEqual({})
    })
})
