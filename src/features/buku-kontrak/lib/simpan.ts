import api from '@/lib/api-client'
import type { Berkas } from '@/features/berkas/types'

/**
 * Simpan PDF hasil gabungan buku kontrak sebagai berkas pekerjaan.
 *
 * Memakai endpoint khusus buku kontrak (admin) yang tanpa batas ukuran
 * upload, karena hasil gabungan bisa melewati batas 50 MB upload berkas
 * biasa. Jenis dokumen ditetapkan server.
 */
export async function simpanBukuKontrak(pekerjaanId: number, file: File): Promise<Berkas> {
    const fd = new FormData()
    fd.append('pekerjaan_id', String(pekerjaanId))
    fd.append('file', file)
    const res = await api.post<{ data: Berkas }>('/buku-kontrak/simpan', fd)
    return res.data
}
