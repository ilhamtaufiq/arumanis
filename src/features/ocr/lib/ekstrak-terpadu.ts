/**
 * Alur terpadu Ekstrak Dokumen: satu pintu untuk PDF digital, PDF scan,
 * dan gambar, dengan hasil terstruktur untuk SPK dan item nego (RAB).
 *
 * Pemilihan jalur:
 * - Gambar (JPEG/PNG) → langsung VLM (POST /ocr/ekstrak).
 * - PDF → prasasti di backend dulu (POST /rab/ekstrak-pdf). Bila text
 *   layer berarti, barisnya dipakai apa adanya: jenis nego diparse parser
 *   nego yang sama dengan import Hasil Nego, jenis teks ditampilkan,
 *   jenis spk ditampilkan sebagai teks (field terstruktur hanya dari VLM,
 *   atas permintaan eksplisit pengguna lewat ekstrakPdfLewatVlm).
 * - PDF tanpa text layer berarti (scan) atau prasasti gagal → halaman
 *   dirender pdfjs ke PNG (maks VLM_MAX_HALAMAN) lalu dikirim ke VLM
 *   paralel maks VLM_PARALEL_HALAMAN halaman bersamaan dan hasilnya
 *   digabung urut halaman.
 *
 * Prasasti tidak dicabut: PDF digital tidak pernah dikirim ke VLM kecuali
 * pengguna memintanya untuk field SPK.
 */

import { ApiError } from '@/lib/api-client'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { ekstrakPdfServer } from '@/features/rab-analyzer/api/ekstrak-pdf'
import { hasMeaningfulTextLines, normalizeOcrLines } from '@/features/rab-analyzer/lib/ocr-pdf'
import {
    parseNegoPdfLinesDetailed,
    type NegoPdfParseResult,
} from '@/features/rab-analyzer/lib/parse-nego-pdf'
import { ekstrakOcr, type JenisOcr, type OcrResult } from '../api'
import { mapParalelTerbatas } from './paralel-terbatas'
import { renderPdfHalamanKeGambar } from './render-pdf'

/** Batas halaman PDF scan yang dikirim ke VLM; selebihnya dilewati dengan peringatan. */
export const VLM_MAX_HALAMAN = 5

/**
 * Halaman scan yang dikirim ke VLM bersamaan. Sama dengan batas konkurensi
 * global apiamis (2), jadi satu import bisa memakai kedua slot dan pengguna
 * lain dapat kena 429 selama import berjalan; halaman yang kena 429 diulang
 * sekali secara sekuensial, lihat ekstrakPdfLewatVlm.
 */
export const VLM_PARALEL_HALAMAN = 2

/** Jeda sebelum mengulang halaman yang kena 429, memberi slot model lepas. */
const VLM_JEDA_ULANG_429_MS = 2000

export type JalurEkstrak = 'prasasti' | 'vlm-gambar' | 'vlm-render-pdf'

export type HasilEkstrakTerpadu = {
    jenis: JenisOcr
    jalur: JalurEkstrak
    /** Field terstruktur (jenis spk dari VLM); null pada jalur prasasti/teks/nego */
    fields: Record<string, string | null> | null
    /** Teks mentah gabungan (baris prasasti atau keluaran VLM) */
    raw: string
    /** Baris teks bila jalur prasasti; null pada jalur VLM */
    lines: string[] | null
    /** Item nego terparse (jenis nego); null untuk jenis lain */
    nego: NegoPdfParseResult | null
    /** true bila ada keluaran VLM yang terpotong batas token */
    terpotong: boolean
    /** Peringatan non-fatal: batas halaman, halaman gagal, 0 item nego, dst. */
    peringatan: string[]
    /** Durasi total alur di sisi klien */
    ms: number
    /** Halaman yang benar-benar dibaca VLM (jalur vlm-render-pdf) */
    halamanDiproses: number | null
    totalHalaman: number | null
}

export type DepsEkstrakTerpadu = {
    /** Injeksi untuk test; default implementasi sebenarnya */
    ekstrakServer?: typeof ekstrakPdfServer
    ekstrakVlm?: typeof ekstrakOcr
    renderPdf?: typeof renderPdfHalamanKeGambar
    /** Injeksi untuk test; jeda ulang halaman kena 429 (default 2000 ms) */
    jedaUlang429Ms?: number
}

/** Klasifikasi berkas dari mime, fallback ekstensi (mime kadang kosong). */
export function jenisBerkas(file: { name: string; type: string }): 'pdf' | 'gambar' | null {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf'
    if (file.type === 'image/jpeg' || file.type === 'image/png') return 'gambar'
    if (/\.(jpe?g|png)$/i.test(file.name)) return 'gambar'
    return null
}

/**
 * Gabung hasil VLM per halaman: field non-kosong pertama menang (field SPK
 * biasanya di halaman awal; halaman berikutnya hanya mengisi yang kosong),
 * teks mentah digabung berurutan, terpotong bila salah satu halaman terpotong.
 */
export function gabungHasilVlm(hasil: OcrResult[]): {
    fields: Record<string, string | null> | null
    raw: string
    terpotong: boolean
} {
    let fields: Record<string, string | null> | null = null
    for (const h of hasil) {
        if (!h.fields) continue
        fields ??= {}
        for (const [kunci, nilai] of Object.entries(h.fields)) {
            const sekarang = fields[kunci]
            if ((sekarang === null || sekarang === undefined || sekarang.trim() === '')
                && nilai !== null && nilai.trim() !== '') {
                fields[kunci] = nilai
            } else if (!(kunci in fields)) {
                fields[kunci] = nilai
            }
        }
    }
    return {
        fields,
        raw: hasil.map((h) => h.raw.trim()).filter(Boolean).join('\n'),
        terpotong: hasil.some((h) => h.terpotong === true),
    }
}

function pesanErrorVlm(error: unknown): string {
    if (error instanceof ApiError && error.status === 429) {
        return 'Batas permintaan model tercapai (429). Tunggu sebentar lalu coba lagi.'
    }
    return getApiErrorMessage(error, 'Gagal memproses dokumen')
}

function adalah429(error: unknown): boolean {
    return error instanceof ApiError && error.status === 429
}

function tunda(ms: number): Promise<void> {
    return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
}

function parseNegoDariRaw(raw: string): NegoPdfParseResult {
    return parseNegoPdfLinesDetailed(normalizeOcrLines(raw.split(/\r?\n/)))
}

function peringatanNegoKosong(nego: NegoPdfParseResult): string[] {
    return nego.items.length === 0
        ? ['Tidak ada baris item nego yang dikenali dari teks yang terbaca. Periksa teks mentah di bawah, atau gunakan import Hasil Nego dari halaman progress pekerjaan.']
        : []
}

/**
 * Jalur VLM untuk PDF: render maks VLM_MAX_HALAMAN halaman pertama, kirim
 * paralel maks VLM_PARALEL_HALAMAN halaman bersamaan (sesuai batas
 * konkurensi global apiamis), gabung hasil urut halaman berapa pun urutan
 * selesainya. Dipakai bersama alur Ekstrak Dokumen scan dan import Hasil
 * Nego scan.
 *
 * Halaman yang kena 429 (slot konkurensi sedang dipakai pengguna lain)
 * tidak langsung gagal: setelah putaran paralel selesai, halaman itu
 * diulang sekali secara sekuensial setelah jeda singkat. Bila pengulangan
 * tetap gagal dan tidak ada halaman yang terbaca sama sekali, error
 * dilempar — pada import nego pemanggil lalu jatuh ke fallback OCR
 * tesseract server, pada Ekstrak Dokumen error ditampilkan apa adanya.
 * Kegagalan non-429 menghentikan pengiriman halaman baru; hasil parsial
 * halaman yang terbaca dikembalikan dengan peringatan.
 */
export async function ekstrakPdfLewatVlm(
    file: File,
    jenis: JenisOcr,
    deps: DepsEkstrakTerpadu = {},
    onStatus?: (pesan: string) => void,
): Promise<HasilEkstrakTerpadu> {
    const mulai = performance.now()
    const renderPdf = deps.renderPdf ?? renderPdfHalamanKeGambar
    const ekstrakVlm = deps.ekstrakVlm ?? ekstrakOcr
    const jedaUlang429Ms = deps.jedaUlang429Ms ?? VLM_JEDA_ULANG_429_MS

    onStatus?.('PDF tidak punya teks digital, merender halaman…')
    const { gambar, totalHalaman } = await renderPdf(file, VLM_MAX_HALAMAN, onStatus)

    const peringatan: string[] = []
    if (totalHalaman > gambar.length) {
        peringatan.push(
            `PDF ${totalHalaman} halaman; hanya ${gambar.length} halaman pertama yang dibaca model, isi halaman berikutnya tidak ikut terekstrak.`,
        )
    }

    if (gambar.length === 0) {
        const negoKosong = jenis === 'nego' ? parseNegoDariRaw('') : null
        if (negoKosong) peringatan.push(...peringatanNegoKosong(negoKosong))
        return {
            jenis,
            jalur: 'vlm-render-pdf',
            fields: null,
            raw: '',
            lines: null,
            nego: negoKosong,
            terpotong: false,
            peringatan,
            ms: performance.now() - mulai,
            halamanDiproses: 0,
            totalHalaman,
        }
    }

    const hasilPutaran = await mapParalelTerbatas(
        gambar,
        VLM_PARALEL_HALAMAN,
        async (berkas, index) => {
            onStatus?.(`Membaca halaman ${index + 1} dari ${gambar.length} dengan model…`)
            const hasil = await ekstrakVlm(berkas, jenis)
            onStatus?.(`Halaman ${index + 1} dari ${gambar.length} selesai dibaca model…`)
            return hasil
        },
        // 429 bukan kegagalan model: halaman lain tetap jalan, halaman ini
        // diulang sekuensial di bawah. Error lain menghentikan halaman baru.
        { berhentiBilaError: (error) => !adalah429(error) },
    )

    const terbaca = new Map<number, OcrResult>()
    const gagal: Array<{ index: number; error: unknown }> = []
    const ulang429: number[] = []
    const dilewati: number[] = []
    hasilPutaran.forEach((hasil, index) => {
        if (hasil.status === 'fulfilled') {
            terbaca.set(index, hasil.value)
        } else if (hasil.status === 'rejected' && adalah429(hasil.reason)) {
            ulang429.push(index)
        } else if (hasil.status === 'rejected') {
            gagal.push({ index, error: hasil.reason })
        } else {
            dilewati.push(index)
        }
    })

    for (const index of ulang429) {
        onStatus?.(`Model sibuk, mengulang halaman ${index + 1} dari ${gambar.length}…`)
        await tunda(jedaUlang429Ms)
        try {
            terbaca.set(index, await ekstrakVlm(gambar[index] as File, jenis))
            onStatus?.(`Halaman ${index + 1} dari ${gambar.length} selesai dibaca model…`)
        } catch (error) {
            gagal.push({ index, error })
        }
    }

    if (terbaca.size === 0) {
        const pertama = gagal.sort((a, b) => a.index - b.index)[0]
        if (pertama) {
            throw new Error(pesanErrorVlm(pertama.error), { cause: pertama.error })
        }
        throw new Error('Tidak ada halaman yang terbaca model')
    }

    const tidakTerbaca = [...gagal.map((g) => g.index), ...dilewati].sort((a, b) => a - b)
    if (tidakTerbaca.length > 0) {
        const pertama = gagal.sort((a, b) => a.index - b.index)[0]
        const daftar = tidakTerbaca.map((index) => index + 1).join(', ')
        peringatan.push(
            `Halaman ${daftar} tidak terbaca: ${pertama ? pesanErrorVlm(pertama.error) : 'pengiriman dihentikan'} Hasil di bawah hanya dari ${terbaca.size} halaman yang terbaca.`,
        )
    }

    const hasilPerHalaman = [...terbaca.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, hasil]) => hasil)
    const gabungan = gabungHasilVlm(hasilPerHalaman)
    const nego = jenis === 'nego' ? parseNegoDariRaw(gabungan.raw) : null
    if (nego) peringatan.push(...peringatanNegoKosong(nego))

    return {
        jenis,
        jalur: 'vlm-render-pdf',
        fields: gabungan.fields,
        raw: gabungan.raw,
        lines: null,
        nego,
        terpotong: gabungan.terpotong,
        peringatan,
        ms: performance.now() - mulai,
        halamanDiproses: hasilPerHalaman.length,
        totalHalaman,
    }
}

/** Titik masuk alur terpadu; lihat komentar modul untuk pemilihan jalur. */
export async function ekstrakDokumenTerpadu(
    file: File,
    jenis: JenisOcr,
    deps: DepsEkstrakTerpadu = {},
    onStatus?: (pesan: string) => void,
): Promise<HasilEkstrakTerpadu> {
    const mulai = performance.now()
    const berkas = jenisBerkas(file)
    if (berkas === null) {
        throw new Error('Format berkas tidak didukung. Gunakan PDF, JPEG, atau PNG.')
    }

    if (berkas === 'gambar') {
        const ekstrakVlm = deps.ekstrakVlm ?? ekstrakOcr
        onStatus?.('Mengirim gambar ke model…')
        let hasil: OcrResult
        try {
            hasil = await ekstrakVlm(file, jenis)
        } catch (error) {
            throw new Error(pesanErrorVlm(error), { cause: error })
        }
        const nego = jenis === 'nego' ? parseNegoDariRaw(hasil.raw) : null
        return {
            jenis,
            jalur: 'vlm-gambar',
            fields: hasil.fields,
            raw: hasil.raw,
            lines: null,
            nego,
            terpotong: hasil.terpotong === true,
            peringatan: nego ? peringatanNegoKosong(nego) : [],
            ms: performance.now() - mulai,
            halamanDiproses: null,
            totalHalaman: null,
        }
    }

    const ekstrakServer = deps.ekstrakServer ?? ekstrakPdfServer
    onStatus?.('Mengekstrak teks PDF…')
    const dariServer = await ekstrakServer(file).catch(() => null)

    if (dariServer && hasMeaningfulTextLines(dariServer.lines)) {
        const nego = jenis === 'nego' ? parseNegoPdfLinesDetailed(dariServer.lines) : null
        return {
            jenis,
            jalur: 'prasasti',
            fields: null,
            raw: dariServer.lines.join('\n'),
            lines: dariServer.lines,
            nego,
            terpotong: false,
            peringatan: nego ? peringatanNegoKosong(nego) : [],
            ms: performance.now() - mulai,
            halamanDiproses: null,
            totalHalaman: dariServer.pageCount,
        }
    }

    // Prasasti kosong/gagal: PDF hasil scan (atau endpoint belum tersedia).
    const hasilVlm = await ekstrakPdfLewatVlm(file, jenis, deps, onStatus)
    return { ...hasilVlm, ms: performance.now() - mulai }
}
