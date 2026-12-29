/**
 * Logika murni halaman Checklist Pekerjaan satu tabel: item checklist
 * pekerjaan dan post pekerjaan menjadi grup kolom dalam baris paket yang
 * sama. Izin menu lama tetap dipakai apa adanya (`checklist` dan
 * `post_pekerjaan`); grup kolom yang tampil mengikuti izin masing-masing.
 */

export type GrupKolomChecklist = 'checklist' | 'post';

export interface IzinGrupChecklist {
    checklist: boolean;
    post: boolean;
}

/** Grup kolom yang boleh dilihat pengguna menurut izin menu lamanya. */
export function grupKolomTampil(izin: IzinGrupChecklist): GrupKolomChecklist[] {
    const grup: GrupKolomChecklist[] = [];
    if (izin.checklist) grup.push('checklist');
    if (izin.post) grup.push('post');
    return grup;
}

/** Pengguna punya izin minimal satu grup; tanpa keduanya halaman ditolak. */
export function punyaIzinChecklist(izin: IzinGrupChecklist): boolean {
    return izin.checklist || izin.post;
}

/**
 * Hanya-izin-post: baris dibatasi paket yang sudah berkontrak, sama seperti
 * halaman Post Pekerjaan sebelumnya. Pengguna berizin checklist melihat
 * semua paket, sel post paket belum berkontrak tampil strip.
 */
export function hanyaBerkontrak(izin: IzinGrupChecklist): boolean {
    return !izin.checklist && izin.post;
}

/** Sel grup post hanya bisa di-toggle untuk paket yang sudah berkontrak. */
export function selPostBisaToggle(berkontrak: boolean): boolean {
    return berkontrak;
}

export interface ParamsGabunganDasar {
    tahun?: string;
    kegiatan_id?: number;
    search?: string;
    page?: number;
    per_page?: number;
    [key: string]: string | number | undefined;
}

/** Parameter endpoint gabungan, termasuk batas berkontrak menurut izin. */
export function paramsChecklistGabungan(
    dasar: ParamsGabunganDasar,
    izin: IzinGrupChecklist,
): ParamsGabunganDasar & { hanya_berkontrak?: 1 } {
    return hanyaBerkontrak(izin) ? { ...dasar, hanya_berkontrak: 1 } : { ...dasar };
}

/** Kolom item diurutkan mengikuti sort_order grupnya (id sebagai penentu seri). */
export function urutKolom<T extends { id: number; sort_order: number }>(kolom: T[]): T[] {
    return [...kolom].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

export interface KontrakRingkas {
    spk: string | null;
    nomor_penawaran: string | null;
    kode_paket: string | null;
    penyedia: string | null;
}

/**
 * Baris keterangan kecil di bawah nama paket: SPK (atau nomor penawaran
 * bila SPK belum ada), kode paket, dan penyedia. Kosong bila belum
 * berkontrak.
 */
export function keteranganKontrak(
    berkontrak: boolean,
    kontrak: KontrakRingkas | null,
): string[] {
    if (!berkontrak || !kontrak) return [];
    const baris: string[] = [];
    if (kontrak.spk) baris.push(`SPK: ${kontrak.spk}`);
    else if (kontrak.nomor_penawaran) baris.push(`Penawaran: ${kontrak.nomor_penawaran}`);
    if (kontrak.kode_paket) baris.push(kontrak.kode_paket);
    if (kontrak.penyedia) baris.push(kontrak.penyedia);
    return baris;
}

/** Tujuan redirect alamat lama /post-pekerjaan supaya tautan lama tidak putus. */
export const REDIRECT_POST_PEKERJAAN = {
    to: '/checklist',
} as const;
