import api, { ApiError } from '@/lib/api-client'
import {
    cornersJson,
    parseSudutHeader,
    petakanGalatScan,
    type EmpatSudut,
    type GalatScan,
    type ModeScan,
} from './scan-logika'

export interface HasilScanServer {
    jpeg: Blob
    /** X-Scan-Total-Ms dari server, null bila header tidak ada. */
    totalMs: number | null
    confidence: number | null
    sudut: EmpatSudut | null
}

export class GalatScanError extends Error {
    galat: GalatScan
    status: number | null
    constructor(galat: GalatScan, status: number | null) {
        super(galat.pesan)
        this.name = 'GalatScanError'
        this.galat = galat
        this.status = status
    }
}

function angkaHeader(headers: Headers, nama: string): number | null {
    const nilai = headers.get(nama)
    if (!nilai) return null
    const angka = Number(nilai)
    return Number.isFinite(angka) ? angka : null
}

/**
 * POST /api/scan/halaman (sesi cookie existing lewat api client):
 * multipart `image` + `mode`, `corners` opsional saat koreksi sudut.
 * Sukses JPEG bersih + header timing/sudut; galat JSON {message, kode}
 * dipetakan ke pesan UI.
 */
export async function prosesHalamanScan(
    foto: Blob,
    mode: ModeScan,
    corners?: EmpatSudut,
): Promise<HasilScanServer> {
    const form = new FormData()
    form.append('image', foto, 'halaman.jpg')
    form.append('mode', mode)
    if (corners) form.append('corners', cornersJson(corners))

    let totalMs: number | null = null
    let confidence: number | null = null
    let sudut: EmpatSudut | null = null
    try {
        const jpeg = await api.post<Blob>('/scan/halaman', form, {
            responseType: 'blob',
            onResponse: (response) => {
                totalMs = angkaHeader(response.headers, 'X-Scan-Total-Ms')
                confidence = angkaHeader(response.headers, 'X-Scan-Confidence')
                sudut = parseSudutHeader(response.headers.get('X-Scan-Sudut'))
            },
        })
        return { jpeg, totalMs, confidence, sudut }
    } catch (e) {
        if (e instanceof ApiError) {
            const data = (e.data ?? {}) as { kode?: string; message?: string }
            throw new GalatScanError(
                petakanGalatScan(e.status, data.kode, data.message || e.message),
                e.status,
            )
        }
        // fetch gagal total (offline / server tidak terjangkau).
        throw new GalatScanError(petakanGalatScan(null, undefined, undefined), null)
    }
}
