import api from '@/lib/api-client'
import type { Berkas } from '@/features/berkas/types'

/**
 * Simpan PDF hasil gabungan buku kontrak sebagai berkas shared kontrak
 * ini: tampil di halaman kontrak dan tab Berkas semua pekerjaan
 * anggota, dan menimpa buku kontrak shared lama kontrak yang sama.
 *
 * Memakai endpoint khusus buku kontrak (admin) yang tanpa batas ukuran
 * upload, karena hasil gabungan bisa melewati batas 50 MB upload berkas
 * biasa. Jenis dokumen ditetapkan server.
 */
export async function simpanBukuKontrak(kontrakId: number, file: File): Promise<Berkas> {
    const fd = new FormData()
    fd.append('kontrak_id', String(kontrakId))
    fd.append('file', file)
    const res = await api.post<{ data: Berkas }>('/buku-kontrak/simpan', fd)
    return res.data
}
