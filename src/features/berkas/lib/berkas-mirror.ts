/**
 * Penanda mirror berkas kontrak (satu sumber).
 *
 * Berkas kontrak/konsolidasi disimpan sekali di backend. Di halaman
 * pekerjaan, berkas dari kontrak terkait tampil sebagai mirror
 * (`mirror: true`, `dari_kontrak: true`) — bisa dibuka/diunduh, tetapi
 * pengelolaannya (edit/hapus) dari halaman kontrak. Di halaman kontrak,
 * daftar berkas berisi berkas kontrak + berkas pekerjaan anggota tanpa
 * duplikat dan `mirror: false`.
 *
 * Semua field bersifat opsional agar respons lama (sebelum mirror) tetap
 * valid dan diperlakukan sebagai berkas milik sendiri.
 */

export const LABEL_BERKAS_DARI_KONTRAK = 'dari kontrak';

export const KETERANGAN_BERKAS_MIRROR = 'Dikelola dari halaman kontrak';

export interface BerkasMirrorFields {
    pekerjaan_id?: number | null;
    kontrak_id?: number | null;
    dari_kontrak?: boolean | null;
    mirror?: boolean | null;
    sumber?: 'kontrak' | 'pekerjaan' | string | null;
    pekerjaan?: { id: number; nama_paket?: string | null } | null;
}

/**
 * Apakah baris ini mirror dari kontrak dalam konteks pekerjaan yang
 * sedang dibuka. Penanda utama `mirror` dari backend; `dari_kontrak`
 * dengan pekerjaan sumber berbeda dipakai sebagai cadangan (mis. relasi
 * berkas pada detail pekerjaan).
 */
export function isBerkasMirror(
    berkas: BerkasMirrorFields,
    pekerjaanId?: number | null,
): boolean {
    if (berkas.mirror) return true;
    return Boolean(
        berkas.dari_kontrak
        && pekerjaanId != null
        && berkas.pekerjaan_id !== pekerjaanId,
    );
}

/**
 * Boleh edit/hapus dari halaman pekerjaan ini. Baris mirror yang
 * pekerjaan sumbernya bukan pekerjaan ini tidak boleh dikelola dari
 * sini; baris milik sendiri (termasuk mirror yang sumbernya pekerjaan
 * ini) tetap bisa dikelola seperti sebelumnya.
 */
export function bolehKelolaBerkas(
    berkas: BerkasMirrorFields,
    pekerjaanId: number,
): boolean {
    if (!isBerkasMirror(berkas, pekerjaanId)) return true;
    return berkas.pekerjaan_id === pekerjaanId;
}

/**
 * Label asal berkas untuk daftar di halaman kontrak: "dari kontrak"
 * untuk berkas yang tersimpan di kontrak, nama pekerjaan sumber untuk
 * berkas milik pekerjaan anggota.
 */
export function labelAsalBerkas(berkas: BerkasMirrorFields): string {
    if (berkas.sumber === 'kontrak') return LABEL_BERKAS_DARI_KONTRAK;
    const namaPekerjaan = berkas.pekerjaan?.nama_paket?.trim();
    if (namaPekerjaan) return namaPekerjaan;
    if (berkas.dari_kontrak) return LABEL_BERKAS_DARI_KONTRAK;
    if (berkas.sumber === 'pekerjaan') return 'Pekerjaan anggota';
    return '—';
}
