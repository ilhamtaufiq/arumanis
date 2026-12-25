import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }))

vi.mock('@/lib/api-client', () => ({
    default: { get: getMock },
}))

import {
    getKontrakBukuKontrak,
    judulKontrak,
    labelBerkasSpk,
    labelJumlahBerkasSpk,
    namaFileBukuKontrak,
    namaPekerjaanAnggota,
    type KontrakBukuKontrak,
} from '../kontrak'

function kontrak(sebagian: Partial<KontrakBukuKontrak> = {}): KontrakBukuKontrak {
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

describe('getKontrakBukuKontrak', () => {
    beforeEach(() => {
        getMock.mockReset()
        getMock.mockResolvedValue({
            data: [],
            meta: { total: 0, limit: 50, hanya_spk: true, terpotong: false },
        })
    })

    it('memakai endpoint kontrak, default hanya yang sudah ada berkas SPK', async () => {
        await getKontrakBukuKontrak({ tahun: '2026', limit: 10 })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/kontrak', {
            params: { tahun: '2026', search: undefined, hanya_spk: 1, limit: 10 },
        })
    })

    it('filter SPK bisa dimatikan dan pencarian diteruskan', async () => {
        await getKontrakBukuKontrak({ tahun: '2026', search: 'paket a', hanyaSpk: false, limit: 50 })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/kontrak', {
            params: { tahun: '2026', search: 'paket a', hanya_spk: 0, limit: 50 },
        })
    })
})

describe('label kontrak buku kontrak', () => {
    it('judul memakai nomor SPK, lalu kode paket, lalu id', () => {
        expect(judulKontrak(kontrak())).toBe('SPK 027/001/SPK/2026')
        expect(judulKontrak(kontrak({ spk: '  ' }))).toBe('Kode paket 100123456')
        expect(judulKontrak(kontrak({ spk: null, kode_paket: null }))).toBe('Kode paket 50012345')
        expect(judulKontrak(kontrak({ spk: null, kode_paket: null, kode_rup: null }))).toBe(
            'Kontrak #9',
        )
    })

    it('badge SPK menyebut jumlah berkas atau belum ada', () => {
        expect(labelBerkasSpk(kontrak({ jumlah_berkas_spk: 2 }))).toBe('Ada SPK · 2 berkas')
        expect(labelBerkasSpk(kontrak({ jumlah_berkas_spk: 0, ada_berkas_spk: false }))).toBe(
            'Belum ada SPK',
        )
        expect(labelJumlahBerkasSpk(0)).toBe('Belum ada SPK')
    })

    it('nama anggota tanpa nama paket tetap tampil', () => {
        const k = kontrak()
        expect(namaPekerjaanAnggota(k.pekerjaans[0])).toBe('Paket A')
        expect(namaPekerjaanAnggota(k.pekerjaans[2])).toBe('Pekerjaan #13')
    })

    it('nama file mengikuti kontrak: satu paket nama paket, banyak paket nomor SPK bersih', () => {
        expect(
            namaFileBukuKontrak(
                kontrak({
                    jumlah_paket: 1,
                    pekerjaans: [{ id: 11, nama_paket: 'Paket A', kode_rekening: null }],
                }),
            ),
        ).toBe('Buku Kontrak - Paket A.pdf')
        expect(namaFileBukuKontrak(kontrak())).toBe('Buku Kontrak - SPK 027-001-SPK-2026.pdf')
        expect(namaFileBukuKontrak(kontrak({ spk: null }))).toBe(
            'Buku Kontrak - Kode paket 100123456.pdf',
        )
    })
})
