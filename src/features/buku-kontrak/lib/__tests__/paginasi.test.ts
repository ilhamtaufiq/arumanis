import { describe, expect, it } from 'vitest'
import {
    halamanMundur,
    jendelaNomorHalaman,
    rentangTampil,
    totalHalamanDari,
} from '../paginasi'

describe('jendelaNomorHalaman', () => {
    it('semua nomor tampil bila total halaman sedikit', () => {
        expect(jendelaNomorHalaman(1, 1)).toEqual([1])
        expect(jendelaNomorHalaman(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
        expect(jendelaNomorHalaman(1, 0)).toEqual([])
    })

    it('halaman tengah menampilkan tetangga dan elipsis dua sisi', () => {
        expect(jendelaNomorHalaman(6, 20)).toEqual([1, 'elipsis', 5, 6, 7, 'elipsis', 20])
    })

    it('halaman awal dan akhir hanya elipsis satu sisi', () => {
        expect(jendelaNomorHalaman(1, 20)).toEqual([1, 2, 'elipsis', 20])
        expect(jendelaNomorHalaman(2, 20)).toEqual([1, 2, 3, 'elipsis', 20])
        expect(jendelaNomorHalaman(19, 20)).toEqual([1, 'elipsis', 18, 19, 20])
        expect(jendelaNomorHalaman(20, 20)).toEqual([1, 'elipsis', 19, 20])
    })

    it('halaman di luar rentang dijepit ke halaman sah terdekat', () => {
        expect(jendelaNomorHalaman(99, 20)).toEqual([1, 'elipsis', 19, 20])
        expect(jendelaNomorHalaman(0, 20)).toEqual([1, 2, 'elipsis', 20])
    })
})

describe('rentangTampil', () => {
    it('rentang x–y mengikuti halaman dan ukuran halaman', () => {
        expect(rentangTampil(1, 20, 137)).toEqual({ dari: 1, sampai: 20 })
        expect(rentangTampil(2, 20, 137)).toEqual({ dari: 21, sampai: 40 })
        expect(rentangTampil(7, 20, 137)).toEqual({ dari: 121, sampai: 137 })
        expect(rentangTampil(3, 10, 25)).toEqual({ dari: 21, sampai: 25 })
    })

    it('total kosong atau halaman melewati total berarti 0–0', () => {
        expect(rentangTampil(1, 20, 0)).toEqual({ dari: 0, sampai: 0 })
        expect(rentangTampil(9, 20, 137)).toEqual({ dari: 0, sampai: 0 })
    })
})

describe('halamanMundur', () => {
    it('mundur ke halaman terakhir bila halaman saat ini sudah hilang', () => {
        expect(halamanMundur(8, 7, 137)).toBe(7)
        expect(halamanMundur(2, 1, 5)).toBe(1)
    })

    it('tetap bila halaman masih sah atau hasil kosong', () => {
        expect(halamanMundur(7, 7, 137)).toBeNull()
        expect(halamanMundur(1, 7, 137)).toBeNull()
        expect(halamanMundur(3, 0, 0)).toBeNull()
    })
})

describe('totalHalamanDari', () => {
    it('membulatkan ke atas, kosong berarti nol halaman', () => {
        expect(totalHalamanDari(137, 20)).toBe(7)
        expect(totalHalamanDari(40, 20)).toBe(2)
        expect(totalHalamanDari(0, 20)).toBe(0)
    })
})
