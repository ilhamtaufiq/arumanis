import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }))

vi.mock('@/lib/api-client', () => ({
    default: { get: getMock },
}))

import {
    getKontrakKonsolidasi,
    getPekerjaanBukuKontrak,
    labelJumlahBerkasSpk,
    judulKontrakKonsolidasi,
    labelBerkasSpk,
    memuatPekerjaanTerpilih,
    namaPekerjaanAnggota,
    type KontrakKonsolidasi,
} from '../konsolidasi'

function kontrak(sebagian: Partial<KontrakKonsolidasi> = {}): KontrakKonsolidasi {
    return {
        id: 9,
        kode_paket: '100123456',
        kode_rup: '50012345',
        spk: '027/001/SPK/2026',
        tgl_spk: '2026-03-01',
        penyedia_nama: 'CV Contoh',
        jumlah_paket: 3,
        jumlah_berkas_spk: 1,
        ada_berkas_spk: true,
        pekerjaans: [
            { id: 11, nama_paket: 'Paket A', kode_rekening: '1.03.01' },
            { id: 12, nama_paket: 'Paket B', kode_rekening: null },
            { id: 13, nama_paket: null, kode_rekening: null },
        ],
        ...sebagian,
    }
}

describe('getKontrakKonsolidasi', () => {
    beforeEach(() => {
        getMock.mockReset()
        getMock.mockResolvedValue({ data: [], meta: { total: 0, limit: 50, hanya_spk: true, terpotong: false } })
    })

    it('default hanya yang sudah ada berkas SPK', async () => {
        await getKontrakKonsolidasi({ tahun: '2026' })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/konsolidasi', {
            params: { tahun: '2026', search: undefined, hanya_spk: 1, limit: undefined },
        })
    })

    it('filter SPK bisa dimatikan dan pencarian diteruskan', async () => {
        await getKontrakKonsolidasi({ tahun: '2026', search: 'paket a', hanyaSpk: false, limit: 20 })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/konsolidasi', {
            params: { tahun: '2026', search: 'paket a', hanya_spk: 0, limit: 20 },
        })
    })
})

describe('getPekerjaanBukuKontrak', () => {
    beforeEach(() => {
        getMock.mockReset()
        getMock.mockResolvedValue({ data: [], meta: { total: 0, terpotong: false } })
    })

    it('mode Pekerjaan default hanya yang sudah ada berkas SPK, limit awal', async () => {
        await getPekerjaanBukuKontrak({ tahun: '2026', limit: 10 })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/pekerjaan', {
            params: { tahun: '2026', search: undefined, hanya_spk: 1, limit: 10 },
        })
    })

    it('filter SPK bisa dimatikan, pencarian dan limit cari diteruskan', async () => {
        getMock.mockResolvedValue({
            data: [{ id: 3, nama_paket: 'Paket C', kode_rekening: null, jumlah_berkas_spk: 0 }],
            meta: { total: 80, terpotong: true },
        })
        const hasil = await getPekerjaanBukuKontrak({
            tahun: '2026',
            search: 'paket c',
            hanyaSpk: false,
            limit: 50,
        })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/pekerjaan', {
            params: { tahun: '2026', search: 'paket c', hanya_spk: 0, limit: 50 },
        })
        expect(hasil.meta.terpotong).toBe(true)
        expect(labelJumlahBerkasSpk(hasil.data[0].jumlah_berkas_spk)).toBe('Belum ada SPK')
        expect(labelJumlahBerkasSpk(2)).toBe('Ada SPK · 2 berkas')
    })
})

describe('label kontrak konsolidasi', () => {
    it('judul memakai nomor SPK, lalu kode paket, lalu id', () => {
        expect(judulKontrakKonsolidasi(kontrak())).toBe('SPK 027/001/SPK/2026')
        expect(judulKontrakKonsolidasi(kontrak({ spk: '  ' }))).toBe('Kode paket 100123456')
        expect(judulKontrakKonsolidasi(kontrak({ spk: null, kode_paket: null }))).toBe('Kode paket 50012345')
        expect(judulKontrakKonsolidasi(kontrak({ spk: null, kode_paket: null, kode_rup: null }))).toBe('Kontrak #9')
    })

    it('badge SPK menyebut jumlah berkas atau belum ada', () => {
        expect(labelBerkasSpk(kontrak({ jumlah_berkas_spk: 2 }))).toBe('Ada SPK · 2 berkas')
        expect(labelBerkasSpk(kontrak({ jumlah_berkas_spk: 0, ada_berkas_spk: false }))).toBe('Belum ada SPK')
    })

    it('nama anggota dan penanda pekerjaan terpilih', () => {
        const k = kontrak()
        expect(namaPekerjaanAnggota(k.pekerjaans[0])).toBe('Paket A')
        expect(namaPekerjaanAnggota(k.pekerjaans[2])).toBe('Pekerjaan #13')
        expect(memuatPekerjaanTerpilih(k, 12)).toBe(true)
        expect(memuatPekerjaanTerpilih(k, 99)).toBe(false)
        expect(memuatPekerjaanTerpilih(k, null)).toBe(false)
    })
})
