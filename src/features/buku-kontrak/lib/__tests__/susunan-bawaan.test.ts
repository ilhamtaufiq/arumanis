import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Berkas } from '@/features/berkas/types'

const { getBerkasListMock } = vi.hoisted(() => ({ getBerkasListMock: vi.fn() }))

vi.mock('@/features/berkas/api', () => ({
    getBerkasList: getBerkasListMock,
}))

import { ambilBerkasKontrak, ambilSusunanBawaan } from '../susunan-bawaan'

function berkas(
    id: number,
    jenis_dokumen: string,
    original_name?: string,
    pekerjaan_id = 11,
): Berkas {
    return {
        id,
        pekerjaan_id,
        jenis_dokumen,
        berkas_url: `/storage/${id}/file.pdf`,
        original_name: original_name ?? null,
        file_name: original_name ?? null,
        created_at: '2026-12-24T00:00:00Z',
        updated_at: '2026-12-24T00:00:00Z',
    }
}

describe('susunan bawaan baris tabel buku kontrak', () => {
    beforeEach(() => {
        getBerkasListMock.mockReset()
    })

    it('mengambil agregat kontrak semua halaman', async () => {
        getBerkasListMock
            .mockResolvedValueOnce({
                data: [berkas(1, 'Cover Kontrak')],
                meta: { last_page: 2 },
            })
            .mockResolvedValueOnce({
                data: [berkas(2, 'SPK')],
                meta: { last_page: 2 },
            })
        const hasil = await ambilBerkasKontrak(9)
        expect(hasil.map((b) => b.id)).toEqual([1, 2])
        expect(getBerkasListMock).toHaveBeenCalledWith({
            kontrak_id: 9,
            page: 1,
            per_page: 100,
        })
        expect(getBerkasListMock).toHaveBeenCalledWith({
            kontrak_id: 9,
            page: 2,
            per_page: 100,
        })
    })

    it('semua berkas kategori tercentang urut Cover sampai Uji Kualitas, buku kontrak lama dan duplikat mirror tidak ikut', async () => {
        const spk = berkas(2, 'SPK', 'SPK Paket A.pdf')
        getBerkasListMock.mockResolvedValue({
            data: [
                berkas(8, 'Surat', 'SUKET DESA JATI.pdf', 12),
                berkas(99, 'Buku Kontrak', 'Buku Kontrak lama.pdf'),
                spk,
                { ...spk },
                berkas(1, 'Cover Kontrak', 'Cover Kontrak.docx'),
                berkas(6, 'GAMBAR', 'Gambar Kerja.pdf', 12),
                berkas(4, 'SPSE', 'SPPBJ.pdf'),
            ],
            meta: { last_page: 1 },
        })
        const susunan = await ambilSusunanBawaan(9, [11, 12])
        expect(susunan.berkasIds).toEqual([1, 2, 4, 6, 8])
        expect(susunan.lengkap).toBe(5)
        expect(susunan.totalKategori).toBe(9)
        expect(susunan.tidakAda).toEqual(['Nego', 'Penawaran', 'NPHD', 'Uji Kualitas'])
    })

    it('kontrak tanpa berkas kategori menghasilkan manifest kosong dan semua kategori belum ada', async () => {
        getBerkasListMock.mockResolvedValue({ data: [], meta: { last_page: 1 } })
        const susunan = await ambilSusunanBawaan(9, [11])
        expect(susunan.berkasIds).toEqual([])
        expect(susunan.tidakAda).toHaveLength(9)
    })
})
