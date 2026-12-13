import { describe, expect, it } from 'vitest'

import { daftarTahunAnggaran } from './tahun-anggaran'

describe('daftarTahunAnggaran', () => {
    it('menggabungkan tahun tersedia, terpilih, pengaturan, dan rentang ±5, menurun tanpa duplikat', () => {
        const hasil = daftarTahunAnggaran({
            terpilih: '2026',
            tahunPengaturan: '2026',
            tahunBerjalan: 2026,
            tersedia: [2024, '2026', 2023],
        })
        expect(hasil[0]).toBe('2031')
        expect(hasil.at(-1)).toBe('2021')
        expect(hasil).toContain('2023')
        expect(hasil).toContain('2024')
        expect(new Set(hasil).size).toBe(hasil.length)
        expect([...hasil].sort((a, b) => Number(b) - Number(a))).toEqual(hasil)
    })

    it('tahun terpilih di luar rentang tetap termasuk', () => {
        const hasil = daftarTahunAnggaran({ terpilih: '2019', tahunBerjalan: 2026 })
        expect(hasil).toContain('2019')
        expect(hasil.at(-1)).toBe('2019')
    })

    it('nilai tidak valid diabaikan dan tidak ada opsi Semua Tahun', () => {
        const hasil = daftarTahunAnggaran({
            terpilih: 'all',
            tahunPengaturan: '',
            tahunBerjalan: 2026,
            tersedia: ['abc', 0, 9999],
        })
        expect(hasil).not.toContain('all')
        expect(hasil.every((t) => /^\d{4}$/.test(t))).toBe(true)
    })
})
