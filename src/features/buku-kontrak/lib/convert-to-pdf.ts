import { PDFDocument } from 'pdf-lib'
import * as XLSX from 'xlsx'
import api from '@/lib/api-client'
import { workbookKePdf } from '@/features/pekerjaan/lib/export-xlsx-pdf'
import { sumberDariPdfBytes, type SumberPdf } from './pdf-utils'

/** Gambar yang bisa langsung ditanam ke PDF. */
const GAMBAR_LANGSUNG = ['jpg', 'jpeg', 'png']
/** Gambar lain: diubah ke PNG di browser lebih dulu. */
const GAMBAR_LAIN = ['webp', 'gif', 'bmp']
/**
 * Spreadsheet: dikonversi di server lewat ONLYOFFICE, sama seperti dokumen, agar print area,
 * page setup, font, warna, dan gambar mengikuti file Excel. Bila konversi server gagal,
 * digambar ulang di browser memakai generator Excel yang sudah ada.
 */
const SHEET = ['xlsx', 'xls', 'csv']
/** Dokumen: dikonversi di server lewat ONLYOFFICE. */
const DOKUMEN_SERVER = ['docx', 'doc', 'odt', 'rtf', 'txt', 'pptx', 'ppt', 'odp', 'ods']

export const EKSTENSI_DIDUKUNG = ['pdf', ...GAMBAR_LANGSUNG, ...GAMBAR_LAIN, ...SHEET, ...DOKUMEN_SERVER]

export function ekstensiNama(nama: string): string {
    const i = nama.lastIndexOf('.')
    return i < 0 ? '' : nama.slice(i + 1).toLowerCase()
}

export function didukung(nama: string): boolean {
    return EKSTENSI_DIDUKUNG.includes(ekstensiNama(nama))
}

/** Ekstensi dari tipe MIME, untuk berkas yang namanya tidak punya ekstensi valid. */
const EKSTENSI_MIME: Record<string, string> = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.ms-excel': 'xls',
    'text/csv': 'csv',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
    'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.oasis.opendocument.text': 'odt',
    'application/vnd.oasis.opendocument.spreadsheet': 'ods',
    'application/vnd.oasis.opendocument.presentation': 'odp',
    'application/rtf': 'rtf',
    'text/rtf': 'rtf',
    'text/plain': 'txt',
}

/** Tipe berkas bisa dikonversi dari MIME saja, tanpa bergantung pada nama. */
export function didukungMime(mime: string | null | undefined): boolean {
    return !!mime && mime.toLowerCase() in EKSTENSI_MIME
}

/**
 * Nama berkas yang ekstensinya bisa dipakai untuk konversi. Nama seperti "SUKET DESA KEC. X" punya
 * titik di tengah, sehingga bagian setelah titik tidak dianggap ekstensi. Urutannya: ekstensi dari nama,
 * lalu dari nama cadangan (misalnya file_name), lalu dari tipe MIME.
 */
export function namaUntukKonversi(nama: string, mime?: string | null, cadangan?: string | null): string {
    if (didukung(nama)) return nama
    if (cadangan && didukung(cadangan)) return `${nama}.${ekstensiNama(cadangan)}`
    const ext = mime ? EKSTENSI_MIME[mime.toLowerCase()] : undefined
    return ext ? `${nama}.${ext}` : nama
}

const A4_PORTRAIT: [number, number] = [595.28, 841.89]
const A4_LANDSCAPE: [number, number] = [841.89, 595.28]
const MARGIN = 24

function ke_array_buffer(u: Uint8Array): ArrayBuffer {
    return u.slice().buffer as ArrayBuffer
}

/** Satu gambar di tengah halaman A4, diperkecil agar muat tanpa terpotong. */
async function gambarKePdf(bytes: ArrayBuffer, ext: 'jpg' | 'png'): Promise<ArrayBuffer> {
    const doc = await PDFDocument.create()
    const img = ext === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
    const [w, h] = img.width > img.height ? A4_LANDSCAPE : A4_PORTRAIT
    const page = doc.addPage([w, h])
    const skala = Math.min((w - 2 * MARGIN) / img.width, (h - 2 * MARGIN) / img.height)
    const dw = img.width * skala
    const dh = img.height * skala
    page.drawImage(img, { x: (w - dw) / 2, y: (h - dh) / 2, width: dw, height: dh })
    return ke_array_buffer(await doc.save())
}

/** Ubah gambar apa pun yang bisa dibaca browser menjadi PNG. */
async function gambarKePng(bytes: ArrayBuffer): Promise<ArrayBuffer> {
    const bitmap = await createImageBitmap(new Blob([bytes]))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas tidak tersedia.')
    ctx.drawImage(bitmap, 0, 0)
    const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gambar tidak bisa diubah.'))), 'image/png'),
    )
    return blob.arrayBuffer()
}

/** Cadangan spreadsheet: tabel digambar ulang di browser. Isi terbaca, tetapi page setup dan format Excel tidak ikut. */
async function sheetKePdf(file: File): Promise<ArrayBuffer> {
    // cellStyles wajib agar lebar kolom (<cols>) ikut terbaca.
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellStyles: true })
    const doc = workbookKePdf(wb, file.name)
    return doc.output('arraybuffer')
}

async function dokumenKeServer(file: File): Promise<ArrayBuffer> {
    const fd = new FormData()
    fd.append('file', file)
    const blob = await api.post<Blob>('/buku-kontrak/konversi', fd, { responseType: 'blob' })
    return blob.arrayBuffer()
}

/**
 * Spreadsheet lewat server dulu agar hasilnya mengikuti Excel. Konversi server yang gagal
 * (ONLYOFFICE tidak aktif, jaringan, format ditolak) jatuh ke gambar ulang browser, supaya
 * buku kontrak tetap bisa dibuat.
 */
async function sheetKePdfServer(file: File): Promise<ArrayBuffer> {
    try {
        return await dokumenKeServer(file)
    } catch {
        return sheetKePdf(file)
    }
}

/**
 * Ubah satu berkas apa pun (PDF, gambar, spreadsheet, atau dokumen) menjadi sumber PDF.
 * PDF dipakai apa adanya. Spreadsheet dan dokumen dikonversi di server lewat ONLYOFFICE,
 * gambar diubah di browser, lalu siap digabung.
 */
export async function ubahKePdf(file: File): Promise<SumberPdf> {
    const ext = ekstensiNama(file.name)
    if (!didukung(file.name)) {
        throw new Error(`format .${ext || '?'} belum didukung.`)
    }

    let bytes: ArrayBuffer
    if (ext === 'pdf') {
        bytes = await file.arrayBuffer()
    } else if (ext === 'jpg' || ext === 'jpeg') {
        bytes = await gambarKePdf(await file.arrayBuffer(), 'jpg')
    } else if (ext === 'png') {
        bytes = await gambarKePdf(await file.arrayBuffer(), 'png')
    } else if (GAMBAR_LAIN.includes(ext)) {
        bytes = await gambarKePdf(await gambarKePng(await file.arrayBuffer()), 'png')
    } else if (SHEET.includes(ext)) {
        bytes = await sheetKePdfServer(file)
    } else {
        bytes = await dokumenKeServer(file)
    }

    const stem = file.name.replace(/\.[^.]+$/, '')
    return sumberDariPdfBytes(`${stem}.pdf`, bytes)
}

/** Ekstensi dari isi file (tanda awal dan penanda di dalam arsip), untuk berkas tanpa metadata yang benar. */
export async function ekstensiDariIsi(blob: Blob): Promise<string | null> {
    const buf = new Uint8Array(await blob.arrayBuffer())
    const awal = (s: string) => s.split('').every((ch, i) => buf[i] === ch.charCodeAt(0))
    if (awal('%PDF')) return 'pdf'
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
    if (awal('\x89PNG')) return 'png'
    if (awal('GIF8')) return 'gif'
    if (awal('BM')) return 'bmp'
    if (awal('RIFF') && buf.length > 12 && String.fromCharCode(...buf.slice(8, 12)) === 'WEBP') return 'webp'
    if (awal('{\\rtf')) return 'rtf'
    // Arsip ZIP (docx, xlsx, pptx, odt, ...) dan OLE (doc, xls, ppt): cari penanda di dalamnya.
    const teks = new TextDecoder('latin1').decode(buf)
    if (awal('PK')) {
        if (teks.includes('word/')) return 'docx'
        if (teks.includes('xl/')) return 'xlsx'
        if (teks.includes('ppt/')) return 'pptx'
        if (teks.includes('application/vnd.oasis.opendocument.text')) return 'odt'
        if (teks.includes('application/vnd.oasis.opendocument.spreadsheet')) return 'ods'
        if (teks.includes('application/vnd.oasis.opendocument.presentation')) return 'odp'
    }
    if (awal('\xd0\xcf\x11\xe0')) {
        if (teks.includes('WordDocument')) return 'doc'
        if (teks.includes('Workbook') || teks.includes('Book')) return 'xls'
        if (teks.includes('PowerPoint Document')) return 'ppt'
    }
    return null
}

/**
 * Siapkan File untuk konversi: nama diperbaiki dari metadata, lalu dari isi file bila masih tidak dikenali.
 */
export async function siapkanFileKonversi(blob: Blob, nama: string, mime?: string | null, cadangan?: string | null): Promise<File> {
    let namaFile = namaUntukKonversi(nama, mime, cadangan)
    if (!didukung(namaFile)) {
        const ext = await ekstensiDariIsi(blob)
        if (ext) namaFile = `${nama}.${ext}`
    }
    return new File([blob], namaFile, { type: mime ?? blob.type })
}
