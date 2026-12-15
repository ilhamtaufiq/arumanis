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
