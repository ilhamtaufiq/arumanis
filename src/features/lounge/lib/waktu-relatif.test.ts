import { describe, expect, it } from 'vitest'
import { waktuRelatif } from './waktu-relatif'

const sekarang = new Date('2026-12-14T00:00:00+07:00')
const lalu = (detik: number) => new Date(sekarang.getTime() - detik * 1000).toISOString()

describe('waktuRelatif', () => {
    it('menit, jam, dan hari ringkas', () => {
        expect(waktuRelatif(lalu(30), sekarang)).toBe('baru saja')
        expect(waktuRelatif(lalu(5 * 60), sekarang)).toBe('5 mnt')
        expect(waktuRelatif(lalu(3 * 3600), sekarang)).toBe('3 jam')
        expect(waktuRelatif(lalu(2 * 86400), sekarang)).toBe('2 hari')
    })

    it('lebih dari seminggu menjadi tanggal singkat', () => {
        expect(waktuRelatif(lalu(30 * 86400), sekarang)).toMatch(/\d{2} \w{3}/)
    })

    it('kosong untuk masukan tidak valid', () => {
        expect(waktuRelatif(null, sekarang)).toBe('')
        expect(waktuRelatif('bukan-tanggal', sekarang)).toBe('')
    })
})
