import { describe, expect, it, vi } from 'vitest'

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

import { ApiError } from '@/lib/api-client'
import type { OcrResult } from '../api'
import {
    ekstrakDokumenTerpadu,
    ekstrakPdfLewatVlm,
    gabungHasilVlm,
    jenisBerkas,
    VLM_MAX_HALAMAN,
    VLM_PARALEL_HALAMAN,
    type DepsEkstrakTerpadu,
} from '../lib/ekstrak-terpadu'

const HEADER = [
    'LAMPIRAN BERITA ACARA KLARIFIKASI TEKNIS DAN NEGOSIASI HARGA',
    'Paket Pekerjaan Pembangunan Jaringan Perpipaan Air Minum',
    'Harga Penawaran Terkoreksi dan Harga Negosiasi per Item Pekerjaan',
    'PEKERJAAN PERSIAPAN DAN PEMBERSIHAN LOKASI PEKERJAAN',
    'Uraian Pekerjaan Satuan Volume Harga Satuan Jumlah Harga',
]
const ITEM =
    'Pembersihan lokasi Ls 1,00 275.000,00 11,00 30.250,00 305.250,00 250.000,00 11,00 27.500,00 277.500,00'
const LINES_NEGO = [...HEADER, ITEM, ITEM.replace('Pembersihan', 'Perataan'), ITEM.replace('Pembersihan', 'Pengukuran')]

const berkasPdf = () => new File(['%PDF'], 'dokumen.pdf', { type: 'application/pdf' })
const berkasGambar = () => new File(['x'], 'foto.jpg', { type: 'image/jpeg' })

const hasilVlm = (sebagian: Partial<OcrResult>): OcrResult => ({
    jenis: 'teks',
    fields: null,
    raw: '',
    ms: 10,
    ...sebagian,
})

describe('jenisBerkas', () => {
    it('mengklasifikasi dari mime dan ekstensi', () => {
        expect(jenisBerkas({ name: 'a.pdf', type: 'application/pdf' })).toBe('pdf')
        expect(jenisBerkas({ name: 'a.PDF', type: '' })).toBe('pdf')
        expect(jenisBerkas({ name: 'a.jpg', type: 'image/jpeg' })).toBe('gambar')
        expect(jenisBerkas({ name: 'a.png', type: '' })).toBe('gambar')
        expect(jenisBerkas({ name: 'a.docx', type: 'application/msword' })).toBeNull()
    })
})

describe('gabungHasilVlm', () => {
    it('field non-kosong pertama menang, halaman berikut mengisi yang kosong', () => {
        const gabungan = gabungHasilVlm([
            hasilVlm({ jenis: 'spk', fields: { nomor_spk: '027/SPK/2026', nilai_kontrak: null }, raw: 'hal 1' }),
            hasilVlm({
                jenis: 'spk',
                fields: { nomor_spk: 'SALAH', nilai_kontrak: 'Rp150.000.000,00', lokasi: null },
                raw: 'hal 2',
                terpotong: true,
            }),
        ])
        expect(gabungan.fields).toEqual({
            nomor_spk: '027/SPK/2026',
            nilai_kontrak: 'Rp150.000.000,00',
            lokasi: null,
        })
        expect(gabungan.raw).toBe('hal 1\nhal 2')
        expect(gabungan.terpotong).toBe(true)
    })

    it('tanpa fields sama sekali hasilnya null', () => {
        expect(gabungHasilVlm([hasilVlm({ raw: 'a' })]).fields).toBeNull()
    })
})

describe('ekstrakDokumenTerpadu', () => {
    it('gambar langsung ke VLM tanpa prasasti', async () => {
        const deps: DepsEkstrakTerpadu = {
            ekstrakServer: vi.fn(async () => null),
            ekstrakVlm: vi.fn(async () => hasilVlm({ jenis: 'spk', fields: { nomor_spk: '1' }, raw: 'x' })),
        }
        const hasil = await ekstrakDokumenTerpadu(berkasGambar(), 'spk', deps)
        expect(hasil.jalur).toBe('vlm-gambar')
        expect(hasil.fields).toEqual({ nomor_spk: '1' })
        expect(deps.ekstrakServer).not.toHaveBeenCalled()
    })

    it('gambar nego: raw VLM diparse parser nego yang sama', async () => {
        const deps: DepsEkstrakTerpadu = {
            ekstrakVlm: vi.fn(async () => hasilVlm({ jenis: 'nego', raw: LINES_NEGO.join('\n') })),
        }
        const hasil = await ekstrakDokumenTerpadu(berkasGambar(), 'nego', deps)
        expect(hasil.nego?.items).toHaveLength(3)
        expect(hasil.nego?.items[0].hargaSatuan).toBe(250000)
    })

    it('PDF digital nego memakai prasasti, VLM tidak dipanggil', async () => {
        const deps: DepsEkstrakTerpadu = {
            ekstrakServer: vi.fn(async () => ({ lines: LINES_NEGO, pageCount: 2, empty: false })),
            ekstrakVlm: vi.fn(async () => hasilVlm({})),
            renderPdf: vi.fn(async () => ({ gambar: [], totalHalaman: 0 })),
        }
        const hasil = await ekstrakDokumenTerpadu(berkasPdf(), 'nego', deps)
        expect(hasil.jalur).toBe('prasasti')
        expect(hasil.nego?.items).toHaveLength(3)
        expect(hasil.totalHalaman).toBe(2)
        expect(deps.ekstrakVlm).not.toHaveBeenCalled()
        expect(deps.renderPdf).not.toHaveBeenCalled()
    })

    it('PDF digital spk menampilkan teks prasasti tanpa field terstruktur', async () => {
        const deps: DepsEkstrakTerpadu = {
            ekstrakServer: vi.fn(async () => ({ lines: LINES_NEGO, pageCount: 1, empty: false })),
        }
        const hasil = await ekstrakDokumenTerpadu(berkasPdf(), 'spk', deps)
        expect(hasil.jalur).toBe('prasasti')
        expect(hasil.fields).toBeNull()
        expect(hasil.lines).toEqual(LINES_NEGO)
    })

    it('PDF scan dirender lalu VLM per halaman dan digabung, dengan peringatan batas halaman', async () => {
        const gambar = Array.from({ length: VLM_MAX_HALAMAN }, (_, i) =>
            new File(['x'], `halaman-${i + 1}.png`, { type: 'image/png' }))
        const ekstrakVlm = vi.fn(async (_f: File) =>
            hasilVlm({ jenis: 'spk', fields: { nomor_spk: null, nilai_kontrak: 'Rp1.000,00' }, raw: 'isi' }))
        const deps: DepsEkstrakTerpadu = {
            ekstrakServer: vi.fn(async () => ({ lines: [], pageCount: 8, empty: true })),
            renderPdf: vi.fn(async () => ({ gambar, totalHalaman: 8 })),
            ekstrakVlm,
        }
        const hasil = await ekstrakDokumenTerpadu(berkasPdf(), 'spk', deps)
        expect(hasil.jalur).toBe('vlm-render-pdf')
        expect(hasil.halamanDiproses).toBe(VLM_MAX_HALAMAN)
        expect(hasil.totalHalaman).toBe(8)
        expect(ekstrakVlm).toHaveBeenCalledTimes(VLM_MAX_HALAMAN)
        expect(hasil.peringatan.some((p) => p.includes('8 halaman'))).toBe(true)
        expect(hasil.fields?.nilai_kontrak).toBe('Rp1.000,00')
    })

    it('prasasti gagal (null) juga jatuh ke render + VLM', async () => {
        const deps: DepsEkstrakTerpadu = {
            ekstrakServer: vi.fn(async () => null),
            renderPdf: vi.fn(async () => ({
                gambar: [new File(['x'], 'halaman-1.png', { type: 'image/png' })],
                totalHalaman: 1,
            })),
            ekstrakVlm: vi.fn(async () => hasilVlm({ raw: 'teks scan' })),
        }
        const hasil = await ekstrakDokumenTerpadu(berkasPdf(), 'teks', deps)
        expect(hasil.jalur).toBe('vlm-render-pdf')
        expect(hasil.raw).toBe('teks scan')
    })

    it('429 yang tetap gagal setelah diulang mengembalikan hasil parsial + peringatan', async () => {
        const gambar = [1, 2, 3].map((i) => new File(['x'], `halaman-${i}.png`, { type: 'image/png' }))
        let panggilan = 0
        const deps: DepsEkstrakTerpadu = {
            ekstrakServer: vi.fn(async () => ({ lines: [], pageCount: 3, empty: true })),
            renderPdf: vi.fn(async () => ({ gambar, totalHalaman: 3 })),
            jedaUlang429Ms: 0,
            ekstrakVlm: vi.fn(async () => {
                panggilan += 1
                if (panggilan > 1) throw new ApiError('Too Many Requests', 429)
                return hasilVlm({ raw: 'halaman satu' })
            }),
        }
        const hasil = await ekstrakDokumenTerpadu(berkasPdf(), 'teks', deps)
        expect(hasil.raw).toBe('halaman satu')
        expect(hasil.halamanDiproses).toBe(1)
        expect(hasil.peringatan.some((p) => p.includes('429'))).toBe(true)
        // 3 halaman putaran paralel + 2 halaman 429 diulang sekali sekuensial
        expect(panggilan).toBe(5)
    })

    it('429 halaman pertama dilempar sebagai error berbahasa jelas', async () => {
        const deps: DepsEkstrakTerpadu = {
            ekstrakVlm: vi.fn(async () => {
                throw new ApiError('Too Many Requests', 429)
            }),
        }
        await expect(ekstrakDokumenTerpadu(berkasGambar(), 'teks', deps))
            .rejects.toThrow(/429/)
    })

    it('format tak didukung ditolak sebelum panggilan apa pun', async () => {
        const deps: DepsEkstrakTerpadu = { ekstrakVlm: vi.fn(async () => hasilVlm({})) }
        await expect(
            ekstrakDokumenTerpadu(new File(['x'], 'a.docx', { type: 'application/msword' }), 'teks', deps),
        ).rejects.toThrow(/tidak didukung/)
        expect(deps.ekstrakVlm).not.toHaveBeenCalled()
    })
})

describe('ekstrakPdfLewatVlm paralel', () => {
    const gambarHalaman = (jumlah: number) =>
        Array.from({ length: jumlah }, (_, i) =>
            new File(['x'], `halaman-${i + 1}.png`, { type: 'image/png' }))

    it('konkurensi tidak pernah lebih dari 2 dan urutan hasil urut dokumen', async () => {
        const gambar = gambarHalaman(5)
        let aktif = 0
        let aktifMaks = 0
        const mulai: string[] = []
        const selesai = new Map<string, (hasil: OcrResult) => void>()
        const ekstrakVlm = vi.fn((berkas: File) => {
            aktif += 1
            aktifMaks = Math.max(aktifMaks, aktif)
            mulai.push(berkas.name)
            return new Promise<OcrResult>((resolve) => {
                selesai.set(berkas.name, (hasil) => {
                    aktif -= 1
                    resolve(hasil)
                })
            })
        })
        const status: string[] = []
        const janji = ekstrakPdfLewatVlm(
            berkasPdf(),
            'teks',
            {
                renderPdf: vi.fn(async () => ({ gambar, totalHalaman: 5 })),
                ekstrakVlm,
            },
            (pesan) => status.push(pesan),
        )
        const lepas = async (nama: string) => {
            // Beri kesempatan pekerja menarik halaman berikutnya.
            await new Promise((resolve) => setTimeout(resolve, 0))
            selesai.get(nama)?.(hasilVlm({ raw: `isi ${nama}` }))
            await new Promise((resolve) => setTimeout(resolve, 0))
        }

        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(VLM_PARALEL_HALAMAN).toBe(2)
        expect(mulai).toEqual(['halaman-1.png', 'halaman-2.png'])
        expect(aktif).toBe(2)

        // Selesai tidak berurutan: halaman 2 dulu, lalu 4, 1, 5, 3.
        await lepas('halaman-2.png')
        expect(mulai).toEqual(['halaman-1.png', 'halaman-2.png', 'halaman-3.png'])
        await lepas('halaman-1.png')
        await lepas('halaman-4.png')
        await lepas('halaman-5.png')
        await lepas('halaman-3.png')

        const hasil = await janji
        expect(aktifMaks).toBe(2)
        expect(hasil.halamanDiproses).toBe(5)
        expect(hasil.raw).toBe(
            [1, 2, 3, 4, 5].map((i) => `isi halaman-${i}.png`).join('\n'),
        )
        expect(status).toContain('Membaca halaman 1 dari 5 dengan model…')
        expect(status).toContain('Halaman 5 dari 5 selesai dibaca model…')
    })

    it('halaman kena 429 diulang sekali sekuensial dan import tetap utuh', async () => {
        const gambar = gambarHalaman(3)
        const panggilan: string[] = []
        let halamanDuaGagal = false
        const ekstrakVlm = vi.fn(async (berkas: File) => {
            panggilan.push(berkas.name)
            if (berkas.name === 'halaman-2.png' && !halamanDuaGagal) {
                halamanDuaGagal = true
                throw new ApiError('Too Many Requests', 429)
            }
            return hasilVlm({ raw: `isi ${berkas.name}` })
        })
        const status: string[] = []
        const hasil = await ekstrakPdfLewatVlm(
            berkasPdf(),
            'teks',
            {
                renderPdf: vi.fn(async () => ({ gambar, totalHalaman: 3 })),
                ekstrakVlm,
                jedaUlang429Ms: 0,
            },
            (pesan) => status.push(pesan),
        )
        expect(hasil.halamanDiproses).toBe(3)
        expect(hasil.raw).toBe(
            [1, 2, 3].map((i) => `isi halaman-${i}.png`).join('\n'),
        )
        expect(hasil.peringatan).toEqual([])
        // Pengulangan halaman 2 terjadi setelah putaran paralel selesai.
        expect(panggilan.at(-1)).toBe('halaman-2.png')
        expect(panggilan.filter((nama) => nama === 'halaman-2.png')).toHaveLength(2)
        expect(status).toContain('Model sibuk, mengulang halaman 2 dari 3…')
    })

    it('semua halaman 429 dan pengulangan tetap 429: error dilempar untuk fallback pemanggil', async () => {
        const gambar = gambarHalaman(2)
        const ekstrakVlm = vi.fn(async () => {
            throw new ApiError('Too Many Requests', 429)
        })
        await expect(
            ekstrakPdfLewatVlm(berkasPdf(), 'nego', {
                renderPdf: vi.fn(async () => ({ gambar, totalHalaman: 2 })),
                ekstrakVlm,
                jedaUlang429Ms: 0,
            }),
        ).rejects.toThrow(/429/)
        // 2 halaman putaran paralel + masing-masing diulang sekali
        expect(ekstrakVlm).toHaveBeenCalledTimes(4)
    })
})
