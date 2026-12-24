import type { Berkas } from '@/features/berkas/types'
import { normalizeStorageUrl } from '@/features/foto/lib/foto-url'
import { didukung, siapkanFileKonversi, ubahKePdf } from './convert-to-pdf'
import type { SumberPdf } from './pdf-utils'
import { namaBerkas } from './susun-otomatis'

/**
 * Unduh berkas pekerjaan berurutan dan ubah jadi sumber PDF. File yang bukan
 * PDF diubah dulu memakai konversi yang sudah ada (`ubahKePdf`): gambar dan
 * spreadsheet di browser, dokumen lewat server. Berkas yang gagal diunduh,
 * formatnya tidak didukung, atau gagal diubah dilaporkan lewat `onGagal`
 * dan dilewati; berkas lain tetap lanjut. Urutan hasil sama dengan urutan
 * masukan.
 */
export async function unduhBerkasJadiSumber(
    daftar: Berkas[],
    onGagal: (nama: string, alasan: string) => void,
): Promise<SumberPdf[]> {
    const hasil: SumberPdf[] = []
    for (const berkas of daftar) {
        const nama = namaBerkas(berkas)
        let file: File
        try {
            const res = await fetch(normalizeStorageUrl(berkas.berkas_url), { credentials: 'include' })
            if (!res.ok) throw new Error(`status ${res.status}`)
            file = await siapkanFileKonversi(await res.blob(), nama, berkas.mime_type, berkas.file_name)
        } catch (error) {
            const alasan = error instanceof Error ? error.message : 'gagal diunduh'
            onGagal(nama, `tidak bisa diunduh (${alasan})`)
            continue
        }
        if (!didukung(file.name)) {
            onGagal(nama, 'format belum didukung untuk diubah ke PDF')
            continue
        }
        try {
            hasil.push(await ubahKePdf(file))
        } catch (error) {
            const alasan = error instanceof Error ? error.message : 'gagal diubah'
            onGagal(nama, `tidak bisa diubah ke PDF: ${alasan}`)
        }
    }
    return hasil
}
