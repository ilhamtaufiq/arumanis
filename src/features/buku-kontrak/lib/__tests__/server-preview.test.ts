import { beforeEach, describe, expect, it, vi } from 'vitest'

const { postMock, getMock } = vi.hoisted(() => ({ postMock: vi.fn(), getMock: vi.fn() }))

vi.mock('@/lib/api-client', () => ({
    default: { post: postMock, get: getMock },
}))

import {
    ambilPdfPreviewServer,
    buatPreviewServer,
    buatSimpanLangsungServer,
    formatUkuran,
    simpanPreviewServer,
    teksHalamanDideskew,
} from '../server-preview'

describe('preview buku kontrak server-side', () => {
    beforeEach(() => {
        postMock.mockReset()
        getMock.mockReset()
    })

    it('mengirim manifest susunan urut id, semua halaman', async () => {
        postMock.mockResolvedValue({
            data: {
                token: 'tok',
                kontrak_id: 42,
                pekerjaan_id: 7,
                halaman: 12,
                ukuran: 1234,
                warnings: [],
                kedaluwarsa_unix: 1,
                halaman_dideskew: 3,
            },
        })
        const hasil = await buatPreviewServer(42, [5, 9, 3])
        expect(hasil.token).toBe('tok')
        expect(hasil.halaman_dideskew).toBe(3)
        expect(postMock).toHaveBeenCalledWith('/buku-kontrak/preview', {
            kontrak_id: 42,
            items: [
                { berkas_id: 5, halaman: null },
                { berkas_id: 9, halaman: null },
                { berkas_id: 3, halaman: null },
            ],
            deskew: true,
        })
    })

    it('mengambil PDF preview sebagai blob', async () => {
        const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' })
        getMock.mockResolvedValue(blob)
        await expect(ambilPdfPreviewServer('tok/en')).resolves.toBe(blob)
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/preview/tok%2Fen', {
            responseType: 'blob',
        })
    })

    it('simpan mempromosikan token dengan nama file flow existing', async () => {
        postMock.mockResolvedValue({ data: { id: 7, jenis_dokumen: 'Buku Kontrak' } })
        const hasil = await simpanPreviewServer('tok', 'Buku Kontrak - Paket.pdf')
        expect(hasil.id).toBe(7)
        expect(postMock).toHaveBeenCalledWith('/buku-kontrak/simpan-preview', {
            token: 'tok',
            nama_file: 'Buku Kontrak - Paket.pdf',
        })
    })

    it('buat & simpan langsung mengirim manifest dan nama file, warnings diteruskan', async () => {
        postMock.mockResolvedValue({
            data: { id: 11, jenis_dokumen: 'Buku Kontrak' },
            halaman: 20,
            ukuran: 4_400_000,
            warnings: [{ berkas_id: 9, nama: 'nego.xlsx', alasan: 'ONLYOFFICE tidak aktif' }],
            halaman_dideskew: 2,
        })
        const hasil = await buatSimpanLangsungServer(42, [5, 9], 'Buku Kontrak - Paket.pdf')
        expect(hasil.data.id).toBe(11)
        expect(hasil.halaman).toBe(20)
        expect(hasil.warnings).toHaveLength(1)
        expect(hasil.warnings[0].nama).toBe('nego.xlsx')
        expect(hasil.halaman_dideskew).toBe(2)
        expect(postMock).toHaveBeenCalledWith('/buku-kontrak/buat-simpan', {
            kontrak_id: 42,
            items: [
                { berkas_id: 5, halaman: null },
                { berkas_id: 9, halaman: null },
            ],
            nama_file: 'Buku Kontrak - Paket.pdf',
            deskew: true,
        })
    })

    it('deskew false terkirim di manifest preview dan buat-simpan', async () => {
        postMock.mockResolvedValue({ data: { token: 'tok' } })
        await buatPreviewServer(42, [5], false)
        expect(postMock).toHaveBeenLastCalledWith('/buku-kontrak/preview', {
            kontrak_id: 42,
            items: [{ berkas_id: 5, halaman: null }],
            deskew: false,
        })
        postMock.mockResolvedValue({ data: { id: 11 }, halaman: 1, ukuran: 10, warnings: [] })
        const hasil = await buatSimpanLangsungServer(42, [5], 'Buku Kontrak.pdf', false)
        // Server lama tidak mengirim halaman_dideskew: tetap aman.
        expect(hasil.halaman_dideskew).toBeUndefined()
        expect(postMock).toHaveBeenLastCalledWith('/buku-kontrak/buat-simpan', {
            kontrak_id: 42,
            items: [{ berkas_id: 5, halaman: null }],
            nama_file: 'Buku Kontrak.pdf',
            deskew: false,
        })
    })

    it('keterangan halaman dideskew hanya bila lebih dari 0', () => {
        expect(teksHalamanDideskew(3)).toBe('3 halaman scan diluruskan.')
        expect(teksHalamanDideskew(0)).toBeNull()
        expect(teksHalamanDideskew(undefined)).toBeNull()
        expect(teksHalamanDideskew(null)).toBeNull()
    })

    it('format ukuran ringkas', () => {
        expect(formatUkuran(512)).toBe('512 B')
        expect(formatUkuran(2048)).toBe('2 KB')
        expect(formatUkuran(4_400_000)).toContain('MB')
    })
})
