import api from '@/lib/api-client'
import { downloadBffApiFile, safeDownloadFilename } from '@/lib/download-file'
import { namaBerkasScan } from './lib/doc-scan-logika'

/** Satu hasil scan tersimpan milik pengguna (kontrak apiamis /api/scan). */
export interface ScanTersimpan {
    id: number
    judul: string
    jumlah_halaman: number
    ukuran_bytes: number
    created_at: string
}

/**
 * POST /api/scan/simpan: multipart file (PDF gabungan yang sama
 * dengan unduhan lokal) + judul + jumlah_halaman, sesi cookie existing.
 */
export async function simpanScanKeServer(
    pdf: Blob,
    judul: string,
    jumlahHalaman: number,
): Promise<ScanTersimpan> {
    const form = new FormData()
    form.append('file', pdf, namaBerkasScan(judul))
    form.append('judul', judul)
    form.append('jumlah_halaman', String(jumlahHalaman))
    return api.post<ScanTersimpan>('/scan/simpan', form)
}

/** GET /api/scan/daftar: hasil scan tersimpan milik pengguna. */
export async function daftarScanTersimpan(): Promise<ScanTersimpan[]> {
    const hasil = await api.get<{ data: ScanTersimpan[] }>('/scan/daftar')
    return Array.isArray(hasil?.data) ? hasil.data : []
}

/**
 * GET /api/scan/{id}/unduh: unduhan browser-managed dengan cookie sesi
 * same-origin, pola yang sama dengan unduh berkas existing
 * (downloadBffApiFile); nama berkas mengikuti judul.
 */
export function unduhScanTersimpan(scan: ScanTersimpan): void {
    downloadBffApiFile(`/scan/${scan.id}/unduh`, {
        filename: safeDownloadFilename(namaBerkasScan(scan.judul), `scan-${scan.id}.pdf`),
    })
}

/** DELETE /api/scan/{id}. */
export async function hapusScanTersimpan(id: number): Promise<void> {
    await api.delete(`/scan/${id}`)
}

/** GET /api/scan/{id}/unduh sebagai Blob, untuk pratinjau dan lampiran berkas. */
export async function ambilPdfScanTersimpan(id: number): Promise<Blob> {
    return api.get<Blob>(`/scan/${id}/unduh`, { responseType: 'blob' })
}
