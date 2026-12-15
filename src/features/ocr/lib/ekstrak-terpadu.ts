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
 *   dirender pdfjs ke PNG (maks VLM_MAX_HALAMAN) lalu dikirim per halaman
 *   ke VLM secara berurutan dan hasilnya digabung.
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
import { renderPdfHalamanKeGambar } from './render-pdf'

/** Batas halaman PDF scan yang dikirim ke VLM; selebihnya dilewati dengan peringatan. */
export const VLM_MAX_HALAMAN = 5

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

function parseNegoDariRaw(raw: string): NegoPdfParseResult {
    return parseNegoPdfLinesDetailed(normalizeOcrLines(raw.split(/\r?\n/)))
}

function peringatanNegoKosong(nego: NegoPdfParseResult): string[] {
    return nego.items.length === 0
        ? ['Tidak ada baris item nego yang dikenali dari teks yang terbaca. Periksa teks mentah di bawah, atau gunakan import Hasil Nego dari halaman progress pekerjaan.']
        : []
}

/**
 * Jalur VLM untuk PDF: render maks VLM_MAX_HALAMAN halaman pertama,
 * kirim berurutan (model lokal + rate limit backend), gabung hasil.
 * Kegagalan di tengah jalan mengembalikan hasil parsial + peringatan;
 * kegagalan halaman pertama dilempar sebagai error.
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

    onStatus?.('PDF tidak punya teks digital, merender halaman…')
    const { gambar, totalHalaman } = await renderPdf(file, VLM_MAX_HALAMAN, onStatus)

    const peringatan: string[] = []
    if (totalHalaman > gambar.length) {
        peringatan.push(
            `PDF ${totalHalaman} halaman; hanya ${gambar.length} halaman pertama yang dibaca model, isi halaman berikutnya tidak ikut terekstrak.`,
        )
    }

    const hasilPerHalaman: OcrResult[] = []
    for (let i = 0; i < gambar.length; i += 1) {
        onStatus?.(`Membaca halaman ${i + 1} dari ${gambar.length} dengan model…`)
        try {
            hasilPerHalaman.push(await ekstrakVlm(gambar[i], jenis))
        } catch (error) {
            if (hasilPerHalaman.length === 0) {
                throw new Error(pesanErrorVlm(error), { cause: error })
            }
            peringatan.push(
                `Halaman ${i + 1}–${gambar.length} tidak terbaca: ${pesanErrorVlm(error)} Hasil di bawah hanya dari ${hasilPerHalaman.length} halaman pertama.`,
            )
            break
        }
    }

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
