import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api-client.types'
import {
    buatAntreanUpload,
    buatPenyimpananMemori,
    layakDiantrekan,
    type ItemAntrean,
    type ItemAntreanBaru,
} from '../lib/antrean-upload'

function itemBaru(label = 'Foto Pekerjaan — Paket A'): ItemAntreanBaru {
    return {
        jenis: 'foto-pekerjaan',
        label,
        berkas: new Blob(['isi-foto'], { type: 'image/jpeg' }),
        namaBerkas: 'foto.jpg',
        tipeBerkas: 'image/jpeg',
        fields: { pekerjaan_id: '7', koordinat: '-6.800000, 107.100000', caption: 'Kondisi lapangan' },
    }
}

describe('antrean upload offline', () => {
    it('simpan saat offline/gagal: item tersimpan menunggu dengan berkas dan koordinat', async () => {
        const penyimpanan = buatPenyimpananMemori()
        const antrean = buatAntreanUpload({ penyimpanan, kirim: vi.fn(async () => {}) })

        const item = await antrean.tambah(itemBaru())

        const daftar = await antrean.daftar()
        expect(daftar).toHaveLength(1)
        expect(daftar[0].id).toBe(item.id)
        expect(daftar[0].status).toBe('menunggu')
        expect(daftar[0].fields.koordinat).toBe('-6.800000, 107.100000')
        expect(daftar[0].namaBerkas).toBe('foto.jpg')
        expect(daftar[0].berkas.size).toBe('isi-foto'.length)
        expect(daftar[0].berkas.type).toBe('image/jpeg')
    })

    it('retry sukses menghapus item dari antrean', async () => {
        const kirim = vi.fn(async (_item: ItemAntrean) => {})
        const antrean = buatAntreanUpload({ penyimpanan: buatPenyimpananMemori(), kirim })
        await antrean.tambah(itemBaru())

        await antrean.proses()

        expect(kirim).toHaveBeenCalledTimes(1)
        expect(kirim.mock.calls[0][0].fields.pekerjaan_id).toBe('7')
        expect(await antrean.daftar()).toHaveLength(0)
    })

    it('gagal tetap tersimpan berstatus gagal, lalu kirim ulang manual berhasil', async () => {
        let gagal = true
        const kirim = vi.fn(async () => {
            if (gagal) throw new Error('Jaringan putus')
        })
        const antrean = buatAntreanUpload({ penyimpanan: buatPenyimpananMemori(), kirim })
        const item = await antrean.tambah(itemBaru())

        await antrean.proses()
        let daftar = await antrean.daftar()
        expect(daftar).toHaveLength(1)
        expect(daftar[0].status).toBe('gagal')
        expect(daftar[0].galatTerakhir).toBe('Jaringan putus')
        expect(daftar[0].percobaan).toBe(1)

        gagal = false
        await antrean.kirimUlang(item.id)
        daftar = await antrean.daftar()
        expect(daftar).toHaveLength(0)
        expect(kirim).toHaveBeenCalledTimes(2)
    })

    it('tidak dobel: proses bersamaan hanya mengirim satu kali', async () => {
        let lepaskan: () => void = () => {}
        const kirim = vi.fn(
            () => new Promise<void>((resolve) => { lepaskan = resolve }),
        )
        const antrean = buatAntreanUpload({ penyimpanan: buatPenyimpananMemori(), kirim })
        const item = await antrean.tambah(itemBaru())

        const a = antrean.proses()
        const b = antrean.proses()
        const c = antrean.kirimUlang(item.id)
        // Beri kesempatan proses pertama mencapai pengiriman.
        await vi.waitFor(() => expect(kirim).toHaveBeenCalledTimes(1))
        // Selama mengirim, status tersimpan adalah `mengirim`.
        expect((await antrean.daftar())[0].status).toBe('mengirim')

        lepaskan()
        await Promise.all([a, b, c])

        expect(kirim).toHaveBeenCalledTimes(1)
        expect(await antrean.daftar()).toHaveLength(0)
    })

    it('item mengirim sisa sesi sebelumnya tidak dikirim ulang otomatis', async () => {
        const penyimpanan = buatPenyimpananMemori()
        const kirim = vi.fn(async () => {})
        const antrean = buatAntreanUpload({ penyimpanan, kirim })
        const item = await antrean.tambah(itemBaru())
        // Simulasikan aplikasi tertutup di tengah pengiriman.
        await penyimpanan.simpan({ ...item, status: 'mengirim', percobaan: 1 })

        await antrean.pulihkan()
        await antrean.proses()

        expect(kirim).not.toHaveBeenCalled()
        const daftar = await antrean.daftar()
        expect(daftar).toHaveLength(1)
        expect(daftar[0].status).toBe('gagal')
        expect(daftar[0].perluKonfirmasi).toBe(true)

        // Keputusan manual pengguna tetap bisa mengirim ulang.
        await antrean.kirimUlang(item.id)
        expect(kirim).toHaveBeenCalledTimes(1)
        expect(await antrean.daftar()).toHaveLength(0)
    })

    it('hapus manual membuang item tanpa mengirim', async () => {
        const kirim = vi.fn(async () => {})
        const antrean = buatAntreanUpload({ penyimpanan: buatPenyimpananMemori(), kirim })
        const item = await antrean.tambah(itemBaru())

        await antrean.hapus(item.id)
        await antrean.proses()

        expect(kirim).not.toHaveBeenCalled()
        expect(await antrean.daftar()).toHaveLength(0)
    })

    it('galat jaringan dan 5xx layak diantrekan, penolakan 4xx tidak', () => {
        expect(layakDiantrekan(new TypeError('Failed to fetch'))).toBe(true)
        expect(layakDiantrekan(new ApiError('Server bermasalah', 500))).toBe(true)
        expect(layakDiantrekan(new ApiError('Sesi kedaluwarsa', 401))).toBe(true)
        expect(layakDiantrekan(new ApiError('Koordinat tidak valid', 422))).toBe(false)
    })
})
