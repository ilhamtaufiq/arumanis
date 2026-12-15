import api from '@/lib/api-client'

export type JenisOcr = 'teks' | 'spk'

export type OcrResult = {
    jenis: JenisOcr
    fields: Record<string, string | null> | null
    raw: string
    ms: number
}

/** Kirim satu gambar ke layanan OCR/ekstraksi (VLM lokal). */
export const ekstrakOcr = (file: File, jenis: JenisOcr) => {
    const form = new FormData()
    form.append('file', file)
    form.append('jenis', jenis)
    return api.post<OcrResult>('/ocr/ekstrak', form)
}
