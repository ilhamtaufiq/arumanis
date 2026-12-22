/**
 * Perlakuan per `kind` dokumen hasil pindai SPSE di dialog Dokumen SPSE.
 *
 * - `download` / `generated`: berkas asli dari SPSE.
 * - `html_page`: halaman rincian (Administrasi dan Teknis, Harga) yang
 *   dikonversi backend menjadi PDF saat impor/ZIP, jadi ikut terpilih
 *   otomatis dan ikut ZIP seperti berkas lain.
 * - `endpoint`: endpoint lama `/nontender/{id}/{seksi}` yang sering 404;
 *   tidak terpilih otomatis, hanya ikut ZIP bila dipilih manual.
 */
export function isSpseDocAutoSelected(kind: string): boolean {
    return kind === 'download' || kind === 'generated' || kind === 'html_page'
}

export function isSpseDocZipDownloadable(kind: string): boolean {
    return isSpseDocAutoSelected(kind) || kind === 'endpoint'
}
