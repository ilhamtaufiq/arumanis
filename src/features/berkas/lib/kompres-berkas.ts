import { bolehKelolaBerkas, type BerkasMirrorFields } from './berkas-mirror';

/**
 * Kompres PDF individual satu berkas (timpa file asli di server).
 * Logika murni kelayakan tombol dan format ukuran/hasil, dipisah dari
 * komponen agar bisa diuji. Keputusan akhir tetap di server
 * (POST /berkas/{id}/kompres): PDF bertanda tangan/terkunci ditolak dan
 * hasil hanya mengganti file asli bila hematnya cukup.
 */

/** Ambang ukuran kompres, sama dengan server: di atas 1 MiB. */
export const AMBANG_KOMPRES_BYTES = 1024 * 1024;

export interface BerkasKompresFields extends BerkasMirrorFields {
    mime_type?: string | null;
    size?: number | null;
    original_name?: string | null;
    file_name?: string | null;
    berkas_url?: string | null;
}

/**
 * PDF menurut mime tersimpan; ekstensi nama hanya cadangan bila mime
 * kosong (berkas lama). Mime terisi bukan PDF berarti bukan PDF,
 * walau namanya berakhiran .pdf — server akan menolaknya juga.
 */
export function adalahPdfBerkas(berkas: BerkasKompresFields): boolean {
    const mime = berkas.mime_type?.trim().toLowerCase();
    if (mime) return mime === 'application/pdf';
    const nama = berkas.original_name || berkas.file_name || berkas.berkas_url || '';
    return /\.pdf($|\?)/i.test(nama);
}

/**
 * Tombol Kompres hanya untuk PDF di atas 1 MiB yang boleh dikelola dari
 * halaman pekerjaan ini. Mirror milik pekerjaan lain dikompres dari
 * halaman kontrak, sama seperti edit/hapus.
 */
export function bisaKompresBerkas(
    berkas: BerkasKompresFields,
    pekerjaanId: number,
): boolean {
    if (!bolehKelolaBerkas(berkas, pekerjaanId)) return false;
    if (!adalahPdfBerkas(berkas)) return false;
    return typeof berkas.size === 'number' && berkas.size > AMBANG_KOMPRES_BYTES;
}

/** Ukuran file format id-ID, mis. "12,4 MB". Kosong bila tidak diketahui. */
export function formatUkuranBerkas(bytes: number | null | undefined): string {
    if (bytes == null || Number.isNaN(Number(bytes)) || bytes <= 0) return '';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let n = Number(bytes);
    let i = 0;
    while (n >= 1024 && i < units.length - 1) {
        n /= 1024;
        i++;
    }
    const angka = n.toLocaleString('id-ID', {
        minimumFractionDigits: i === 0 ? 0 : 1,
        maximumFractionDigits: i === 0 ? 0 : 1,
    });
    return `${angka} ${units[i]}`;
}

/** Ringkasan hasil kompres untuk toast, mis. "12,4 MB → 5,1 MB, hemat 59%". */
export function formatHasilKompres(
    ukuranAwal: number,
    ukuranAkhir: number,
    hematPersen: number,
): string {
    const persen = Math.round(hematPersen).toLocaleString('id-ID');
    return `${formatUkuranBerkas(ukuranAwal)} → ${formatUkuranBerkas(ukuranAkhir)}, hemat ${persen}%`;
}

/**
 * Pesan error kompres untuk toast: pesan server dipakai apa adanya
 * (429 sibuk, 422 bertanda tangan/terkunci, 409 konflik sudah berbahasa
 * Indonesia dari server); selain itu fallback Indonesia yang jelas.
 */
export function pesanErrorKompres(error: unknown): string {
    const pesan = error instanceof Error ? error.message.trim() : '';
    if (pesan && pesan !== 'Request failed') return pesan;
    const status = (error as { status?: unknown } | null)?.status;
    if (status === 429) return 'Kompres lain sedang berjalan. Tunggu sebentar lalu coba lagi.';
    if (status === 409) return 'Berkas berubah saat dikompres, kompres dibatalkan. Muat ulang daftar lalu coba lagi.';
    if (status === 422) return 'Berkas ini tidak bisa dikompres. File asli tidak diubah.';
    return 'Gagal mengompres berkas. File asli tidak diubah, coba lagi.';
}
