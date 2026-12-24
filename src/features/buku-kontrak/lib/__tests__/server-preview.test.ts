import { beforeEach, describe, expect, it, vi } from 'vitest'

const { postMock, getMock } = vi.hoisted(() => ({ postMock: vi.fn(), getMock: vi.fn() }))

vi.mock('@/lib/api-client', () => ({
    default: { post: postMock, get: getMock },
}))

import {
    ambilPdfPreviewServer,
    buatPreviewServer,
    formatUkuran,
    simpanPreviewServer,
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
                pekerjaan_id: 42,
                halaman: 12,
                ukuran: 1234,
                warnings: [],
                kedaluwarsa_unix: 1,
            },
        })
        const hasil = await buatPreviewServer(42, [5, 9, 3])
        expect(hasil.token).toBe('tok')
        expect(postMock).toHaveBeenCalledWith('/buku-kontrak/preview', {
            pekerjaan_id: 42,
            items: [
                { berkas_id: 5, halaman: null },
                { berkas_id: 9, halaman: null },
                { berkas_id: 3, halaman: null },
            ],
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

    it('format ukuran ringkas', () => {
        expect(formatUkuran(512)).toBe('512 B')
        expect(formatUkuran(2048)).toBe('2 KB')
        expect(formatUkuran(4_400_000)).toContain('MB')
    })
})
