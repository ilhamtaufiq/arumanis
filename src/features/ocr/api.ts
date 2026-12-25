import api from '@/lib/api-client'

export type JenisOcr = 'teks' | 'spk' | 'nego'

export type OcrResult = {
    jenis: JenisOcr
    fields: Record<string, string | null> | null
    raw: string
    ms: number
    /** true bila keluaran model terpotong batas token; hasil bisa tidak lengkap */
    terpotong?: boolean
}

/**
 * Kirim satu gambar ke layanan OCR/ekstraksi (VLM lokal).
 * Backend membatasi laju permintaan: kelebihan kuota dijawab 429 (ApiError.status).
 */
export const ekstrakOcr = (file: File, jenis: JenisOcr) => {
    const form = new FormData()
    form.append('file', file)
    form.append('jenis', jenis)
    return api.post<OcrResult>('/ocr/ekstrak', form)
}

/** Mode OCR tesseract di server; bahasa ditentukan server dari mode ini. */
export type ModeOcrTesseract = 'dokumen' | 'watermark'

/** Page segmentation mode tesseract: 3 auto, 6 single block, 11 sparse. */
export type PsmOcrTesseract = '3' | '6' | '11'

export type HasilOcrTesseractItem = {
    teks: string
    ms: number
}

export type OcrTesseractResult = {
    mode: ModeOcrTesseract
    /** Satu hasil per berkas, urut sama dengan berkas yang dikirim */
    hasil: HasilOcrTesseractItem[]
    ms: number
}

function namaBerkasOcr(file: Blob, index: number): string {
    const ekstensi = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'bin'
    return `ocr-${index + 1}.${ekstensi}`
}

/**
 * OCR tesseract di server apiamis untuk satu batch gambar sekaligus.
 * `psms` sejajar `files` (satu psm per berkas); bila tidak diberikan semua
 * berkas memakai psm 3 (auto). Bahasa ditentukan server dari `mode`:
 * dokumen ind+eng, watermark eng. Batas server: dokumen 1..10 berkas,
 * watermark 1..13 berkas, JPEG/PNG maks 10 MiB per berkas.
 * Error server diteruskan apa adanya sebagai ApiError (429 sibuk/rate,
 * 503 binary tesseract tidak tersedia, 422 validasi).
 */
export const ocrTesseract = (
    files: Blob[],
    mode: ModeOcrTesseract,
    psms?: readonly PsmOcrTesseract[],
) => {
    if (psms && psms.length !== files.length) {
        throw new Error(
            `Jumlah psm OCR (${psms.length}) harus sama dengan jumlah berkas (${files.length})`,
        )
    }
    const form = new FormData()
    form.append('mode', mode)
    files.forEach((file, index) => {
        if (file instanceof File) {
            form.append('file', file)
        } else {
            form.append('file', file, namaBerkasOcr(file, index))
        }
        form.append('psm', psms?.[index] ?? '3')
    })
    return api.post<OcrTesseractResult>('/ocr/tesseract', form)
}
