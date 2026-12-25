import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    formatUkuranBerkas,
    hitungUkuranKompres,
    kompresFoto,
    namaBerkasJpeg,
    siapkanFotoUpload,
    UKURAN_MAKS_FOTO,
} from '../kompres-foto'

function berkasFoto(nama = 'IMG_0001.jpg', ukuran = 4_000_000, type = 'image/jpeg'): File {
    return new File([new Uint8Array(ukuran)], nama, { type })
}

describe('hitungUkuranKompres', () => {
    it('mengecilkan sisi terpanjang ke batas maks, rasio tetap', () => {
        expect(hitungUkuranKompres(4000, 3000)).toEqual({ lebar: 1920, tinggi: 1440 })
        expect(hitungUkuranKompres(3000, 4000)).toEqual({ lebar: 1440, tinggi: 1920 })
    })

    it('tidak memperbesar foto yang sudah kecil', () => {
        expect(hitungUkuranKompres(1280, 960)).toEqual({ lebar: 1280, tinggi: 960 })
        expect(hitungUkuranKompres(UKURAN_MAKS_FOTO, 1080)).toEqual({ lebar: 1920, tinggi: 1080 })
    })
})

describe('namaBerkasJpeg dan formatUkuranBerkas', () => {
    it('mengganti ekstensi menjadi .jpg', () => {
        expect(namaBerkasJpeg('IMG_0001.HEIC')).toBe('IMG_0001.jpg')
        expect(namaBerkasJpeg('foto.png')).toBe('foto.jpg')
        expect(namaBerkasJpeg('tanpa-ekstensi')).toBe('tanpa-ekstensi.jpg')
    })

    it('memformat ukuran ringkas', () => {
        expect(formatUkuranBerkas(512)).toBe('512 B')
        expect(formatUkuranBerkas(2048)).toBe('2 KB')
        expect(formatUkuranBerkas(4_400_000)).toBe('4,2 MB')
    })
})

describe('siapkanFotoUpload: EXIF sebelum kompres', () => {
    it('mengekstrak koordinat dari berkas asli SEBELUM mengompres', async () => {
        const asli = berkasFoto()
        const hasilKompres = berkasFoto('IMG_0001.jpg', 400_000)
        const urutan: string[] = []
        const ekstrakKoordinat = vi.fn(async (file: File) => {
            urutan.push('ekstrak')
            // Ekstraksi harus menerima berkas asli, bukan hasil kompres
            // (hasil kompres tidak lagi membawa EXIF).
            expect(file).toBe(asli)
            return '-6.800000, 107.100000'
        })
        const kompres = vi.fn(async (file: File) => {
            urutan.push('kompres')
            expect(file).toBe(asli)
            return hasilKompres
        })

        const hasil = await siapkanFotoUpload(asli, { ekstrakKoordinat, kompres })

        expect(urutan).toEqual(['ekstrak', 'kompres'])
        expect(hasil.koordinat).toBe('-6.800000, 107.100000')
        expect(hasil.berkas).toBe(hasilKompres)
        expect(hasil.dikompres).toBe(true)
    })

    it('pilihan foto asli: koordinat tetap diekstrak, kompres dilewati', async () => {
        const asli = berkasFoto()
        const ekstrakKoordinat = vi.fn(async () => '-6.800000, 107.100000')
        const kompres = vi.fn(async (file: File) => file)

        const hasil = await siapkanFotoUpload(asli, { fotoAsli: true, ekstrakKoordinat, kompres })

        expect(ekstrakKoordinat).toHaveBeenCalledWith(asli)
        expect(kompres).not.toHaveBeenCalled()
        expect(hasil.berkas).toBe(asli)
        expect(hasil.dikompres).toBe(false)
        expect(hasil.koordinat).toBe('-6.800000, 107.100000')
    })

    it('koordinat tidak ditemukan: kompres tetap jalan, koordinat null', async () => {
        const asli = berkasFoto()
        const hasilKompres = berkasFoto('IMG_0001.jpg', 400_000)
        const hasil = await siapkanFotoUpload(asli, {
            ekstrakKoordinat: async () => null,
            kompres: async () => hasilKompres,
        })
        expect(hasil.koordinat).toBeNull()
        expect(hasil.berkas).toBe(hasilKompres)
    })
})

describe('kompresFoto', () => {
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    it('berkas bukan gambar dikembalikan apa adanya', async () => {
        const pdf = berkasFoto('dokumen.pdf', 1000, 'application/pdf')
        expect(await kompresFoto(pdf)).toBe(pdf)
    })

    it('gagal dekode (mis. HEIC) jatuh ke berkas asli', async () => {
        vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('tidak didukung') }))
        const heic = berkasFoto('IMG_0001.heic', 2_000_000, 'image/heic')
        expect(await kompresFoto(heic)).toBe(heic)
    })

    it('resize ke maks 1920px dan encode JPEG kualitas 0,8', async () => {
        const bitmap = { width: 4000, height: 3000, close: vi.fn() }
        vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
        const drawImage = vi.fn()
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
            { drawImage } as unknown as CanvasRenderingContext2D,
        )
        const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
            function (this: HTMLCanvasElement, callback: BlobCallback) {
                expect(this.width).toBe(1920)
                expect(this.height).toBe(1440)
                callback(new Blob([new Uint8Array(300_000)], { type: 'image/jpeg' }))
            },
        )

        const asli = berkasFoto('IMG_0001.png', 4_000_000, 'image/png')
        const hasil = await kompresFoto(asli)

        expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1920, 1440)
        expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8)
        expect(hasil).not.toBe(asli)
        expect(hasil.name).toBe('IMG_0001.jpg')
        expect(hasil.type).toBe('image/jpeg')
        expect(hasil.size).toBe(300_000)
        expect(bitmap.close).toHaveBeenCalled()
    })

    it('hasil kompres tidak lebih kecil: berkas asli yang dikirim', async () => {
        const bitmap = { width: 800, height: 600, close: vi.fn() }
        vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
            { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D,
        )
        vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
            (callback: BlobCallback) => callback(new Blob([new Uint8Array(500_000)], { type: 'image/jpeg' })),
        )

        const asli = berkasFoto('kecil.jpg', 200_000)
        expect(await kompresFoto(asli)).toBe(asli)
    })
})
