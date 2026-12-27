import { describe, expect, it } from 'vitest'

import { outputUntukBidang } from '@/features/pekerjaan/components/output-bidang'
import { jarakLevenshtein, saranKomponenBaku } from './kemiripan-komponen'

const BAKU_AMS = outputUntukBidang('AMS').komponen

describe('saran komponen baku', () => {
    it('beda kapital disarankan ke nama baku', () => {
        expect(saranKomponenBaku('sambungan Rumah', BAKU_AMS)).toBe('Sambungan Rumah')
        expect(saranKomponenBaku('mck komunal', BAKU_AMS)).toBe('MCK Komunal')
        expect(saranKomponenBaku('  Sumur   Bor ', BAKU_AMS)).toBe('Sumur Bor')
    })

    it('salah ketik satu-dua huruf disarankan ke nama baku', () => {
        expect(saranKomponenBaku('Sumur Bur', BAKU_AMS)).toBe('Sumur Bor')
        expect(saranKomponenBaku('Tangki Septik Inividu', BAKU_AMS)).toBe('Tangki Septik Individu')
        expect(saranKomponenBaku('Sambungan Rumha', BAKU_AMS)).toBe('Sambungan Rumah')
        expect(saranKomponenBaku('Jambann', BAKU_AMS)).toBe('Jamban')
    })

    it('nama baku persis tidak diberi saran', () => {
        expect(saranKomponenBaku('Sambungan Rumah', BAKU_AMS)).toBeNull()
        expect(saranKomponenBaku('IPAL', BAKU_AMS)).toBeNull()
        expect(saranKomponenBaku('', BAKU_AMS)).toBeNull()
    })

    it('nama manual yang memang baru tidak dipaksa mirip', () => {
        expect(saranKomponenBaku('MCK', BAKU_AMS)).toBeNull()
        expect(saranKomponenBaku('MCK 3 Pintu', BAKU_AMS)).toBeNull()
        expect(saranKomponenBaku('Tempat Wudhu', BAKU_AMS)).toBeNull()
        expect(saranKomponenBaku('Sumur Bor 6 Inch', BAKU_AMS)).toBeNull()
        expect(saranKomponenBaku('Pipa', BAKU_AMS)).toBeNull()
    })
})

describe('jarak Levenshtein', () => {
    it('menghitung sisip/hapus/ganti huruf', () => {
        expect(jarakLevenshtein('bor', 'bur')).toBe(1)
        expect(jarakLevenshtein('inividu', 'individu')).toBe(1)
        expect(jarakLevenshtein('pipa', 'pipa')).toBe(0)
        expect(jarakLevenshtein('', 'pipa')).toBe(4)
    })
})
