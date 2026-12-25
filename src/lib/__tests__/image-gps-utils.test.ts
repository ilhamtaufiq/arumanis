import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/ocr/api', () => ({
    ocrTesseract: vi.fn(),
}))

import { ocrTesseract } from '@/features/ocr/api'
import {
    getGPSFromOCR,
    normalizeOcrText,
    OCR_WATERMARK_PSMS,
    parseCoordinatesFromText,
} from '../image-gps-utils'

const ocrServer = vi.mocked(ocrTesseract)

describe('parseCoordinatesFromText', () => {
    it('parses GPS Map Camera Lat/Long watermark', () => {
        expect(parseCoordinatesFromText('Lat -6.794353, Long 107.228834')).toBe('-6.794353, 107.228834')
    })

    it('parses watermark when OCR drops minus after Lat label', () => {
        expect(parseCoordinatesFromText('Lat 6.794353, Long 107.228834')).toBe('-6.794353, 107.228834')
    })

    it('parses watermark with unicode minus variants', () => {
        expect(parseCoordinatesFromText('Lat −6.794353, Long 107.228834')).toBe('-6.794353, 107.228834')
    })

    it('parses timestamp compass watermark with S/E suffix', () => {
        expect(parseCoordinatesFromText('7.23865417S 107.1541178E ±3,79m')).toBe('-7.238654, 107.154118')
    })

    it('parses garbled OCR from timestamp compass watermark', () => {
        expect(parseCoordinatesFromText('52 7 17238654175 107] 541378 +379m')).toBe('-7.238654, 107.154138')
        expect(parseCoordinatesFromText('54175 107 541178E + 3,79m 7 17238654175')).toBe('-7.238654, 107.154118')
    })

    it('parses OCR typo Laf instead of Lat', () => {
        expect(parseCoordinatesFromText('Laf -6.794353 Long 107.228834')).toBe('-6.794353, 107.228834')
    })

    it('parses degree suffix watermark', () => {
        expect(parseCoordinatesFromText('-6.794353° S 107.228834° E')).toBe('-6.794353, 107.228834')
    })

    it('parses concatenated OCR output without comma', () => {
        expect(parseCoordinatesFromText('-7.1653984107.1545166')).toBe('-7.165398, 107.154517')
    })

    it('parses DMS watermark text', () => {
        const result = parseCoordinatesFromText('S 6° 47\' 39.67", E 107° 13\' 43.80"')
        expect(result).toBe('-6.794353, 107.228833')
    })

    it('returns null for unrelated OCR noise', () => {
        expect(parseCoordinatesFromText('foto progres pekerjaan minggu 12')).toBeNull()
    })
})

describe('normalizeOcrText', () => {
    it('fixes common OCR mistakes', () => {
        expect(normalizeOcrText('Laf  -6.79 | Long 107.22')).toBe('Lat -6.79 Long 107.22')
    })

    it('inserts minus when Lat label has no sign', () => {
        expect(normalizeOcrText('Lat 6.794353 Long 107.228834')).toBe('Lat -6.794353 Long 107.228834')
    })
})
describe('getGPSFromOCR lewat server', () => {
    const ImageAsli = globalThis.Image
    let buatElemen: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        ocrServer.mockReset()
        vi.stubGlobal('URL', {
            ...URL,
            createObjectURL: vi.fn(() => 'blob:foto'),
            revokeObjectURL: vi.fn(),
        })
        class GambarPalsu {
            width = 1000
            height = 800
            onload: (() => void) | null = null
            onerror: (() => void) | null = null
            set src(_nilai: string) {
                queueMicrotask(() => this.onload?.())
            }
        }
        vi.stubGlobal('Image', GambarPalsu)
        buatElemen = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            if (tag !== 'canvas') throw new Error(`elemen tak terduga: ${tag}`)
            const canvas: any = {
                width: 0,
                height: 0,
                getContext: () => ({
                    drawImage: vi.fn(),
                    getImageData: (_x: number, _y: number, w: number, h: number) => ({
                        data: new Uint8ClampedArray(w * h * 4),
                    }),
                    putImageData: vi.fn(),
                }),
                toBlob: (callback: (blob: Blob | null) => void) =>
                    callback(new Blob(['png'], { type: 'image/png' })),
            }
            return canvas
        })
    })

    afterEach(() => {
        buatElemen.mockRestore()
        vi.unstubAllGlobals()
        globalThis.Image = ImageAsli
        vi.restoreAllMocks()
    })

    it('urutan psm 13 attempt sama seperti attempt browser sebelumnya', () => {
        expect(OCR_WATERMARK_PSMS).toEqual([
            '6', '11', '6', '6', '6', '6', '6', '11', '3', '6', '6', '6', '3',
        ])
    })

    it('mengirim 13 crop/berkas satu batch watermark, koordinat valid pertama menang', async () => {
        const teks = [
            'noise tanpa koordinat',
            'Lat -6.794353, Long 107.228834',
            ...Array.from({ length: 11 }, () => 'Lat -7.000000, Long 107.000000'),
        ]
        ocrServer.mockResolvedValueOnce({
            mode: 'watermark',
            hasil: teks.map((item) => ({ teks: item, ms: 1 })),
            ms: 13,
        })
        const foto = new File(['jpg'], 'foto.jpg', { type: 'image/jpeg' })

        await expect(getGPSFromOCR(foto)).resolves.toBe('-6.794353, 107.228834')

        expect(ocrServer).toHaveBeenCalledTimes(1)
        const [berkas, mode, psms] = ocrServer.mock.calls[0]!
        expect(mode).toBe('watermark')
        expect(berkas).toHaveLength(13)
        expect(psms).toEqual([...OCR_WATERMARK_PSMS])
        expect(berkas.slice(0, 12).every((item) => item.type === 'image/png')).toBe(true)
        expect(berkas[12]).toBe(foto)
    })

    it('kegagalan server OCR menjadi null, tidak melempar ke form foto', async () => {
        const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined)
        ocrServer.mockRejectedValueOnce(new Error('binary tesseract tidak tersedia (503)'))
        const foto = new File(['jpg'], 'foto.jpg', { type: 'image/jpeg' })

        await expect(getGPSFromOCR(foto)).resolves.toBeNull()
        expect(errorLog).toHaveBeenCalledWith('OCR Error:', expect.any(Error))
    })
})
