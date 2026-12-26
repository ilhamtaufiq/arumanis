import { beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.fn()
const get = vi.fn()
const del = vi.fn()
const downloadBffApiFile = vi.fn()

vi.mock('@/lib/api-client', () => ({
    default: {
        post: (...args: unknown[]) => post(...args),
        get: (...args: unknown[]) => get(...args),
        delete: (...args: unknown[]) => del(...args),
    },
}))

vi.mock('@/lib/download-file', () => ({
    downloadBffApiFile: (...args: unknown[]) => downloadBffApiFile(...args),
    safeDownloadFilename: (name: string, fallback: string) => name.trim() || fallback,
}))

import {
    daftarScanTersimpan,
    hapusScanTersimpan,
    simpanScanKeServer,
    unduhScanTersimpan,
} from '../api'
import {
    formatTanggalScan,
    formatUkuranScan,
    judulDefaultScan,
    namaBerkasScan,
    normalkanJudulScan,
} from '../lib/doc-scan-logika'

describe('logika doc-scan', () => {
    it('judul bawaan pola scan-arumanis-YYYYMMDD-HHmm', () => {
        expect(judulDefaultScan(new Date(2026, 11, 26, 9, 5))).toBe('scan-arumanis-20261226-0905')
    })

    it('judul kosong kembali ke bawaan, judul isi dipangkas', () => {
        const tanggal = new Date(2026, 11, 26, 9, 5)
        expect(normalkanJudulScan('   ', tanggal)).toBe('scan-arumanis-20261226-0905')
        expect(normalkanJudulScan('  SPK Babakansari  ', tanggal)).toBe('SPK Babakansari')
    })

    it('ukuran terbaca B/KB/MB koma desimal', () => {
        expect(formatUkuranScan(512)).toBe('512 B')
        expect(formatUkuranScan(1536)).toBe('1,5 KB')
        expect(formatUkuranScan(2.5 * 1024 * 1024)).toBe('2,5 MB')
        expect(formatUkuranScan(-1)).toBe('-')
    })

    it('tanggal ISO diformat, tidak valid jadi strip', () => {
        expect(formatTanggalScan('bukan-tanggal')).toBe('-')
        expect(formatTanggalScan('2026-12-26T02:05:00.000Z')).toContain('2026')
    })

    it('nama berkas selalu .pdf', () => {
        expect(namaBerkasScan('SPK')).toBe('SPK.pdf')
        expect(namaBerkasScan('SPK.pdf')).toBe('SPK.pdf')
    })
})

describe('api doc-scan (kontrak apiamis)', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('simpan: multipart file+judul+jumlah_halaman ke /scan/simpan', async () => {
        post.mockResolvedValue({
            id: 7,
            judul: 'SPK',
            jumlah_halaman: 3,
            ukuran_bytes: 12345,
            created_at: '2026-12-26T02:05:00.000Z',
        })
        const pdf = new Blob(['%PDF'], { type: 'application/pdf' })
        const hasil = await simpanScanKeServer(pdf, 'SPK', 3)
        expect(hasil.id).toBe(7)
        expect(post).toHaveBeenCalledTimes(1)
        const [endpoint, form] = post.mock.calls[0] as [string, FormData]
        expect(endpoint).toBe('/scan/simpan')
        expect(form.get('judul')).toBe('SPK')
        expect(form.get('jumlah_halaman')).toBe('3')
        const berkas = form.get('file') as File
        expect(berkas.name).toBe('SPK.pdf')
        expect(berkas.type).toBe('application/pdf')
        expect(berkas.size).toBe(pdf.size)
    })

    it('daftar: GET /scan/daftar mengambil data', async () => {
        get.mockResolvedValue({ data: [{ id: 1 }] })
        await expect(daftarScanTersimpan()).resolves.toEqual([{ id: 1 }])
        expect(get).toHaveBeenCalledWith('/scan/daftar')
        get.mockResolvedValue({})
        await expect(daftarScanTersimpan()).resolves.toEqual([])
    })

    it('unduh: /scan/{id}/unduh dengan nama dari judul', () => {
        unduhScanTersimpan({
            id: 9,
            judul: 'Nego harga',
            jumlah_halaman: 2,
            ukuran_bytes: 10,
            created_at: '2026-12-26T02:05:00.000Z',
        })
        expect(downloadBffApiFile).toHaveBeenCalledWith('/scan/9/unduh', {
            filename: 'Nego harga.pdf',
        })
    })

    it('hapus: DELETE /scan/{id}', async () => {
        del.mockResolvedValue(undefined)
        await hapusScanTersimpan(9)
        expect(del).toHaveBeenCalledWith('/scan/9')
    })
})
