import { describe, expect, it } from 'vitest'
import { isSpseDocAutoSelected, isSpseDocZipDownloadable } from '../spse-document-kinds'

describe('kind dokumen SPSE', () => {
    it('halaman HTML (Administrasi dan Teknis, Harga) ikut terpilih otomatis', () => {
        expect(isSpseDocAutoSelected('html_page')).toBe(true)
        expect(isSpseDocAutoSelected('download')).toBe(true)
        expect(isSpseDocAutoSelected('generated')).toBe(true)
    })

    it('endpoint lama tidak terpilih otomatis', () => {
        expect(isSpseDocAutoSelected('endpoint')).toBe(false)
    })

    it('halaman HTML ikut ZIP karena dikonversi ke PDF di backend', () => {
        expect(isSpseDocZipDownloadable('html_page')).toBe(true)
        expect(isSpseDocZipDownloadable('download')).toBe(true)
        expect(isSpseDocZipDownloadable('generated')).toBe(true)
        expect(isSpseDocZipDownloadable('endpoint')).toBe(true)
    })
})
