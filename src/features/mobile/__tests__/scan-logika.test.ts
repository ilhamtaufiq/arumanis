import { describe, expect, it } from 'vitest'
import {
    buatPdfJpeg,
    cornersJson,
    evaluasiJepretOtomatis,
    halamanBerikutUntukProses,
    jedaRetry429,
    LANGKAH_KOMPRES,
    langkahKompresBerikut,
    namaPdfScan,
    parseSudutHeader,
    petakanGalatScan,
    STATUS_JEPRET_AWAL,
    urutkanSudut,
    type HalamanAntrean,
} from '../scan/lib/scan-logika'

describe('kompres adaptif scan', () => {
    it('mulai 2480px q85 lalu turun q80/q75/2000px sampai target', () => {
        expect(LANGKAH_KOMPRES[0]).toEqual({ sisiMaks: 2480, kualitas: 0.85 })
        expect(langkahKompresBerikut(0, 900 * 1024)?.langkah).toEqual({ sisiMaks: 2480, kualitas: 0.8 })
        expect(langkahKompresBerikut(1, 900 * 1024)?.langkah).toEqual({ sisiMaks: 2480, kualitas: 0.75 })
        expect(langkahKompresBerikut(2, 900 * 1024)?.langkah).toEqual({ sisiMaks: 2000, kualitas: 0.75 })
    })

    it('berhenti bila sudah ≤±800 KB atau langkah habis', () => {
        expect(langkahKompresBerikut(0, 700 * 1024)).toBeNull()
        expect(langkahKompresBerikut(LANGKAH_KOMPRES.length - 1, 5 * 1024 * 1024)).toBeNull()
    })
})

describe('anti-duplikat jepret otomatis', () => {
    it('jepret sesudah stabil 0,6 detik lalu terkunci', () => {
        const belum = evaluasiJepretOtomatis(STATUS_JEPRET_AWAL, {
            sekarang: 1000,
            adaQuad: true,
            stabilMs: 300,
            berubahSignifikan: false,
        })
        expect(belum.jepret).toBe(false)
        const jepret = evaluasiJepretOtomatis(belum.status, {
            sekarang: 1400,
            adaQuad: true,
            stabilMs: 650,
            berubahSignifikan: false,
        })
        expect(jepret.jepret).toBe(true)
        expect(jepret.status.terkunci).toBe(true)
        // Quad yang sama stabil lagi tidak menjepret duplikat.
        const duplikat = evaluasiJepretOtomatis(jepret.status, {
            sekarang: 3000,
            adaQuad: true,
            stabilMs: 2000,
            berubahSignifikan: false,
        })
        expect(duplikat.jepret).toBe(false)
        expect(duplikat.status.terkunci).toBe(true)
    })

    it('kunci terbuka sesudah quad hilang ≥0,7 detik', () => {
        const terkunci = { terkunci: true, hilangSejak: null }
        const hilangSebentar = evaluasiJepretOtomatis(terkunci, {
            sekarang: 1000,
            adaQuad: false,
            stabilMs: 0,
            berubahSignifikan: false,
        })
        expect(hilangSebentar.status.terkunci).toBe(true)
        const hilangLama = evaluasiJepretOtomatis(hilangSebentar.status, {
            sekarang: 1750,
            adaQuad: false,
            stabilMs: 0,
            berubahSignifikan: false,
        })
        expect(hilangLama.status.terkunci).toBe(false)
    })

    it('kunci terbuka bila isi frame berubah signifikan', () => {
        const hasil = evaluasiJepretOtomatis(
            { terkunci: true, hilangSejak: null },
            { sekarang: 1000, adaQuad: true, stabilMs: 0, berubahSignifikan: true },
        )
        expect(hasil.status.terkunci).toBe(false)
        expect(hasil.jepret).toBe(false)
    })
})

describe('antrean proses scan', () => {
    const halaman = (id: string, status: HalamanAntrean['status'], aktif = false, cobaLagiPada?: number): HalamanAntrean => ({
        id,
        status,
        aktif,
        cobaLagiPada,
    })

    it('maks 3 bersamaan, urut halaman', () => {
        const daftar = [
            halaman('1', 'memproses', true),
            halaman('2', 'mengunggah'),
            halaman('3', 'mengunggah'),
            halaman('4', 'mengunggah'),
            halaman('5', 'mengunggah'),
        ]
        expect(halamanBerikutUntukProses(daftar, 0)).toEqual(['2', '3'])
    })

    it('halaman selesai/gagal dan yang masih jeda 429 dilewati', () => {
        const daftar = [
            halaman('1', 'selesai'),
            halaman('2', 'gagal'),
            halaman('3', 'mengunggah', false, 5000),
            halaman('4', 'mengunggah'),
        ]
        expect(halamanBerikutUntukProses(daftar, 1000)).toEqual(['4'])
        expect(halamanBerikutUntukProses(daftar, 6000)).toEqual(['3', '4'])
    })

    it('jeda retry 429 terbatas dua kali', () => {
        expect(jedaRetry429(1)).toBe(2000)
        expect(jedaRetry429(2)).toBe(4000)
        expect(jedaRetry429(3)).toBeNull()
    })
})

describe('pemetaan galat server scan', () => {
    it('422 dokumen_tidak_terdeteksi membuka koreksi sudut + opsi lokal', () => {
        const galat = petakanGalatScan(422, 'dokumen_tidak_terdeteksi', 'tidak terdeteksi')
        expect(galat.jenis).toBe('dokumen-tidak-terdeteksi')
        expect(galat.tawarkanLokal).toBe(true)
    })

    it('429 rate limit tanpa opsi lokal, 503/network menawarkan lokal', () => {
        expect(petakanGalatScan(429, undefined, undefined).jenis).toBe('rate-limit')
        expect(petakanGalatScan(429, undefined, undefined).tawarkanLokal).toBe(false)
        expect(petakanGalatScan(503, undefined, undefined).tawarkanLokal).toBe(true)
        expect(petakanGalatScan(null, undefined, undefined).jenis).toBe('server-tidak-terjangkau')
        expect(petakanGalatScan(413, undefined, undefined).jenis).toBe('terlalu-besar')
        expect(petakanGalatScan(504, undefined, undefined).jenis).toBe('timeout')
    })
})

describe('sudut scan', () => {
    it('urut searah jarum jam mulai kiri-atas dan corners JSON ternormalisasi', () => {
        const sudut = urutkanSudut([
            { x: 0.9, y: 0.9 },
            { x: 0.1, y: 0.1 },
            { x: 0.1, y: 0.9 },
            { x: 0.9, y: 0.1 },
        ])
        expect(sudut).toEqual([
            { x: 0.1, y: 0.1 },
            { x: 0.9, y: 0.1 },
            { x: 0.9, y: 0.9 },
            { x: 0.1, y: 0.9 },
        ])
        expect(JSON.parse(cornersJson(sudut))).toEqual([
            [0.1, 0.1],
            [0.9, 0.1],
            [0.9, 0.9],
            [0.1, 0.9],
        ])
    })

    it('parse header X-Scan-Sudut bentuk array dan objek', () => {
        expect(parseSudutHeader('[[0.1,0.1],[0.9,0.1],[0.9,0.9],[0.1,0.9]]')?.[0]).toEqual({ x: 0.1, y: 0.1 })
        expect(parseSudutHeader('bukan json')).toBeNull()
        expect(parseSudutHeader(null)).toBeNull()
    })
})

describe('PDF scan', () => {
    it('nama berkas scan-arumanis-YYYYMMDD-HHmm.pdf', () => {
        expect(namaPdfScan(new Date(2026, 11, 25, 23, 5))).toBe('scan-arumanis-20261225-2305.pdf')
    })

    it('PDF multi-halaman DCTDecode dengan xref utuh', () => {
        const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
        const pdf = buatPdfJpeg([
            { jpeg, lebarPx: 1240, tinggiPx: 1754 },
            { jpeg, lebarPx: 1754, tinggiPx: 1240 },
        ])
        const teks = new TextDecoder('latin1').decode(pdf)
        expect(teks.startsWith('%PDF-1.4')).toBe(true)
        expect(teks).toContain('/Count 2')
        expect(teks.match(/DCTDecode/g)).toHaveLength(2)
        expect(teks.trimEnd().endsWith('%%EOF')).toBe(true)
        // Offset xref menunjuk awal objek yang benar.
        const cocok = [...teks.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]))
        expect(cocok).toHaveLength(8)
        cocok.forEach((offset, i) => {
            expect(teks.slice(offset, offset + 12)).toContain(`${i + 1} 0 obj`)
        })
    })

    it('tanpa halaman melempar galat', () => {
        expect(() => buatPdfJpeg([])).toThrow()
    })
})
