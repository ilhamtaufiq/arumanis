import { describe, expect, it } from 'vitest'
import type { Informasi } from '../api/informasi'
import {
    isSeen,
    loadSeen,
    markSeen,
    saveSeen,
    unseenItems,
} from './pengumuman-seen'

function info(sebagian: Partial<Informasi> & { id: number }): Informasi {
    return {
        judul: `Pengumuman ${sebagian.id}`,
        isi: 'Isi',
        kategori: 'pengumuman',
        terbit: true,
        tampil_dari: null,
        tampil_sampai: null,
        created_by: null,
        created_at: '2026-12-18T08:00:00+07:00',
        updated_at: '2026-12-18T08:00:00+07:00',
        ...sebagian,
    }
}

describe('penanda pengumuman dilihat', () => {
    it('belum dilihat sampai ditandai, lalu badge/strip berkurang', () => {
        const daftar = [info({ id: 1 }), info({ id: 2 })]
        let seen = {}
        expect(unseenItems(daftar, seen)).toHaveLength(2)

        seen = markSeen(seen, daftar[0]!)
        expect(isSeen(daftar[0]!, seen)).toBe(true)
        expect(unseenItems(daftar, seen).map((i) => i.id)).toEqual([2])

        // Membuka sheet menandai semua yang tampil.
        seen = markSeen(seen, daftar)
        expect(unseenItems(daftar, seen)).toHaveLength(0)
    })

    it('pengumuman yang diperbarui server kembali belum dilihat', () => {
        const awal = info({ id: 1 })
        const seen = markSeen({}, awal)
        const diperbarui = info({
            id: 1,
            updated_at: '2026-12-19T08:00:00+07:00',
        })
        expect(isSeen(awal, seen)).toBe(true)
        expect(isSeen(diperbarui, seen)).toBe(false)
    })

    it('jatuh ke created_at bila updated_at kosong', () => {
        const tanpaUpdate = info({ id: 3, updated_at: null })
        const seen = markSeen({}, tanpaUpdate)
        expect(isSeen(tanpaUpdate, seen)).toBe(true)
    })

    it('simpan dan muat dari penyimpanan lokal', () => {
        const gudang = new Map<string, string>()
        const storage = {
            getItem: (k: string) => gudang.get(k) ?? null,
            setItem: (k: string, v: string) => void gudang.set(k, v),
        }
        const seen = markSeen({}, info({ id: 5 }))
        saveSeen(seen, storage)
        expect(loadSeen(storage)).toEqual(seen)
    })

    it('data rusak di penyimpanan dianggap kosong', () => {
        const storage = { getItem: () => '{bukan json' }
        expect(loadSeen(storage)).toEqual({})
        const storageArray = { getItem: () => '[1,2]' }
        expect(loadSeen(storageArray)).toEqual({})
    })
})
