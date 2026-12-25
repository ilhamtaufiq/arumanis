import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/api-client', () => ({
    default: { post: vi.fn() },
    ApiError: class ApiError extends Error {
        status: number
        constructor(message: string, status: number) {
            super(message)
            this.status = status
        }
    },
}))

import api from '@/lib/api-client'
import { ocrTesseract } from '../api'

const post = vi.mocked(api.post)

describe('ocrTesseract', () => {
    beforeEach(() => {
        post.mockReset()
    })

    it('mengirim satu batch multipart mode dokumen dengan psm sejajar berkas', async () => {
        post.mockResolvedValueOnce({
            mode: 'dokumen',
            hasil: [
                { teks: 'halaman satu', ms: 10 },
                { teks: 'halaman dua', ms: 12 },
            ],
            ms: 22,
        })
        const halaman = [
            new Blob(['png-1'], { type: 'image/png' }),
            new Blob(['png-2'], { type: 'image/png' }),
        ]

        const hasil = await ocrTesseract(halaman, 'dokumen', ['3', '3'])

        expect(hasil.hasil.map((item) => item.teks)).toEqual(['halaman satu', 'halaman dua'])
        expect(post).toHaveBeenCalledTimes(1)
        const [endpoint, body] = post.mock.calls[0]!
        expect(endpoint).toBe('/ocr/tesseract')
        expect(body).toBeInstanceOf(FormData)
        const form = body as FormData
        expect(form.get('mode')).toBe('dokumen')
        expect(form.getAll('psm')).toEqual(['3', '3'])
        const berkas = form.getAll('file') as File[]
        expect(berkas).toHaveLength(2)
        expect(berkas.map((file) => file.name)).toEqual(['ocr-1.png', 'ocr-2.png'])
        expect(berkas.map((file) => file.type)).toEqual(['image/png', 'image/png'])
    })

    it('mode watermark mempertahankan urutan psm attempt dan nama berkas asli', async () => {
        post.mockResolvedValueOnce({
            mode: 'watermark',
            hasil: [
                { teks: 'crop', ms: 5 },
                { teks: 'asli', ms: 7 },
            ],
            ms: 12,
        })
        const asli = new File(['jpg'], 'foto-lapangan.jpg', { type: 'image/jpeg' })

        await ocrTesseract(
            [new Blob(['png'], { type: 'image/png' }), asli],
            'watermark',
            ['6', '3'],
        )

        const form = post.mock.calls[0]![1] as FormData
        expect(form.get('mode')).toBe('watermark')
        expect(form.getAll('psm')).toEqual(['6', '3'])
        const berkas = form.getAll('file') as File[]
        expect(berkas.map((file) => file.name)).toEqual(['ocr-1.png', 'foto-lapangan.jpg'])
    })

    it('psm tidak diberikan: semua berkas memakai psm 3', async () => {
        post.mockResolvedValueOnce({ mode: 'dokumen', hasil: [{ teks: 'x', ms: 1 }], ms: 1 })

        await ocrTesseract([new Blob(['jpg'], { type: 'image/jpeg' })], 'dokumen')

        const form = post.mock.calls[0]![1] as FormData
        expect(form.getAll('psm')).toEqual(['3'])
        expect((form.getAll('file') as File[])[0]?.name).toBe('ocr-1.jpg')
    })

    it('jumlah psm tidak sama dengan berkas: error sebelum request', () => {
        expect(() =>
            ocrTesseract([new Blob(['x'], { type: 'image/png' })], 'dokumen', ['3', '6']),
        ).toThrow(/Jumlah psm OCR \(2\) harus sama dengan jumlah berkas \(1\)/)
        expect(post).not.toHaveBeenCalled()
    })

    it('error server diteruskan apa adanya ke pemanggil', async () => {
        const gagal = new Error('OCR sibuk')
        post.mockRejectedValueOnce(gagal)

        await expect(
            ocrTesseract([new Blob(['x'], { type: 'image/png' })], 'watermark', ['6']),
        ).rejects.toBe(gagal)
    })
})
