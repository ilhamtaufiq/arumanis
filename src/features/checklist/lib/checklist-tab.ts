/**
 * Logika murni halaman Checklist Pekerjaan gabungan: tab Checklist dan
 * Post Pekerjaan dalam satu menu. Izin menu lama tetap dipakai apa adanya
 * (`checklist` dan `post_pekerjaan`), tab yang tampil mengikuti izin itu.
 */

export type TabChecklist = 'checklist' | 'post';

export interface IzinTabChecklist {
    checklist: boolean;
    post: boolean;
}

/** Filter pencarian/kegiatan yang dipakai bersama kedua tab. */
export interface FilterChecklistBersama {
    search: string;
    onSearchChange: (value: string) => void;
    debouncedSearch: string;
    kegiatanId: number | undefined;
    onKegiatanChange: (value: number | undefined) => void;
}

/** Tab dari query `?tab=`; hanya `post` yang bukan bawaan. */
export function parseTabChecklist(tab: unknown): TabChecklist {
    return tab === 'post' ? 'post' : 'checklist';
}

/** Search params untuk pindah tab; tab checklist adalah bawaan tanpa query. */
export function searchTabChecklist(tab: TabChecklist): { tab: 'post' | undefined } {
    return { tab: tab === 'post' ? 'post' : undefined };
}

/** Tab yang boleh dilihat pengguna menurut izin menu lamanya. */
export function tabChecklistTersedia(izin: IzinTabChecklist): TabChecklist[] {
    const tabs: TabChecklist[] = [];
    if (izin.checklist) tabs.push('checklist');
    if (izin.post) tabs.push('post');
    return tabs;
}

/**
 * Tab aktif: tab yang diminta URL bila diizinkan, kalau tidak tab pertama
 * yang diizinkan (pengguna hanya-izin-post langsung masuk tab Post).
 * `null` bila tidak punya izin keduanya.
 */
export function tabChecklistAktif(
    diminta: TabChecklist,
    izin: IzinTabChecklist,
): TabChecklist | null {
    const tersedia = tabChecklistTersedia(izin);
    if (tersedia.includes(diminta)) return diminta;
    return tersedia[0] ?? null;
}

/** Tujuan redirect alamat lama /post-pekerjaan supaya tautan lama tidak putus. */
export const REDIRECT_POST_PEKERJAAN = {
    to: '/checklist',
    search: { tab: 'post' },
} as const;
