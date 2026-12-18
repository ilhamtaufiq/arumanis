/**
 * Logika murni menu Penomoran gabungan (tahap 4): tab, filter ledger,
 * normalisasi respons GET /api/penomoran, dan aturan tampil aksi batal.
 * Bentuk respons mengikuti apiamis penomoran.rs (tahap 1-3); normalisasi
 * tetap defensif terhadap bungkus `data` tambahan seperti pola tahap 2.
 */

export type TabPenomoran = 'daftar' | 'jenis' | 'pengaturan';

export const TAB_PENOMORAN: { value: TabPenomoran; label: string }[] = [
    { value: 'daftar', label: 'Daftar Nomor' },
    { value: 'jenis', label: 'Jenis Dokumen' },
    { value: 'pengaturan', label: 'Pengaturan' },
];

/** Tab dari query `?tab=`; nilai tidak dikenal jatuh ke Daftar Nomor. */
export function parseTabPenomoran(tab: unknown): TabPenomoran {
    return tab === 'jenis' || tab === 'pengaturan' ? tab : 'daftar';
}

/** Search params untuk pindah tab; tab daftar adalah bawaan tanpa query. */
export function searchTabPenomoran(
    tab: TabPenomoran,
    modul?: string,
): { tab: 'jenis' | 'pengaturan' | undefined; modul: ModulPenomoran | undefined } {
    return {
        tab: tab === 'daftar' ? undefined : tab,
        modul: tab === 'daftar' ? parseModulPenomoran(modul) : undefined,
    };
}

/** Tujuan redirect menu lama supaya tautan lama tidak putus. */
export const REDIRECT_PENOMORAN_SURAT = {
    to: '/penomoran',
    search: { tab: undefined, modul: 'surat' },
} as const;

export const REDIRECT_PENGATURAN_NOMOR_SURAT = {
    to: '/penomoran',
    search: { tab: 'jenis', modul: undefined },
} as const;

/** Modul ledger, sama dengan daftar MODUL di apiamis. */
export const MODUL_PENOMORAN = [
    'surat',
    'register',
    'kontrak',
    'addendum',
    'bap',
    'nphd',
    'bmd',
    'suket',
    'manual',
] as const;

export type ModulPenomoran = (typeof MODUL_PENOMORAN)[number];

export const LABEL_MODUL: Record<string, string> = {
    surat: 'Surat',
    register: 'Register',
    kontrak: 'Kontrak',
    addendum: 'Addendum',
    bap: 'BAP',
    nphd: 'NPHD',
    bmd: 'BMD',
    suket: 'Suket',
    manual: 'Manual',
};

export function parseModulPenomoran(modul: unknown): ModulPenomoran | undefined {
    return typeof modul === 'string' && (MODUL_PENOMORAN as readonly string[]).includes(modul)
        ? (modul as ModulPenomoran)
        : undefined;
}

export const STATUS_PENOMORAN = ['aktif', 'batal', 'legacy', 'perlu_cek'] as const;

export type StatusPenomoran = (typeof STATUS_PENOMORAN)[number];

export const LABEL_STATUS: Record<string, string> = {
    aktif: 'Aktif',
    batal: 'Batal',
    legacy: 'Legacy',
    perlu_cek: 'Perlu cek',
};

export interface BarisLedger {
    id: number;
    tahun_anggaran: number;
    sequence_number: number | null;
    nomor: string;
    type_id: number | null;
    type_code: string | null;
    type_name: string | null;
    modul: string;
    pekerjaan_id: number | null;
    kontrak_id: number | null;
    ref_id: number | null;
    perihal: string | null;
    tanggal_dokumen: string | null;
    status: string;
    alasan_batal: string | null;
    created_by: number | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface RingkasanTahun {
    tahun_anggaran: number;
    counter: number | null;
    total: number;
    aktif: number;
    batal: number;
    legacy: number;
    perlu_cek: number;
}

export interface RiwayatTahunAnggaran {
    user_id: number | null;
    user_name: string | null;
    dari: number | null;
    ke: number | null;
    created_at: string | null;
}

export interface ResponsPenomoran {
    data: BarisLedger[];
    meta: { page: number; per_page: number; total: number; last_page: number };
    tahun_anggaran_aktif: number | null;
    ringkasan: RingkasanTahun[];
    riwayat_tahun_anggaran: RiwayatTahunAnggaran[];
}

export interface FilterPenomoran {
    tahun_anggaran?: number;
    modul?: string;
    status?: string;
    kontrak_id?: number;
    pekerjaan_id?: number;
    search?: string;
    page: number;
    per_page: number;
}

/** Parameter query GET /api/penomoran; filter kosong tidak dikirim. */
export function paramsPenomoran(filter: FilterPenomoran): Record<string, string | number> {
    const params: Record<string, string | number> = {
        page: Math.max(1, filter.page),
        per_page: filter.per_page,
    };
    if (filter.tahun_anggaran) params.tahun_anggaran = filter.tahun_anggaran;
    if (filter.modul) params.modul = filter.modul;
    if (filter.status) params.status = filter.status;
    if (filter.kontrak_id) params.kontrak_id = filter.kontrak_id;
    if (filter.pekerjaan_id) params.pekerjaan_id = filter.pekerjaan_id;
    if (filter.search?.trim()) params.search = filter.search.trim();
    return params;
}

function angka(nilai: unknown): number | null {
    if (typeof nilai === 'number' && Number.isFinite(nilai)) return nilai;
    if (typeof nilai === 'string' && nilai.trim() !== '') {
        const parsed = Number(nilai);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

function teks(nilai: unknown): string | null {
    return typeof nilai === 'string' && nilai.trim() !== '' ? nilai : null;
}

function objek(nilai: unknown): Record<string, unknown> {
    return nilai && typeof nilai === 'object' ? (nilai as Record<string, unknown>) : {};
}

function normalisasiBaris(mentah: unknown): BarisLedger | null {
    const row = objek(mentah);
    const id = angka(row.id);
    const nomor = teks(row.nomor);
    if (id === null || !nomor) return null;
    return {
        id,
        tahun_anggaran: angka(row.tahun_anggaran) ?? 0,
        sequence_number: angka(row.sequence_number),
        nomor,
        type_id: angka(row.type_id),
        type_code: teks(row.type_code),
        type_name: teks(row.type_name),
        modul: teks(row.modul) ?? '-',
        pekerjaan_id: angka(row.pekerjaan_id),
        kontrak_id: angka(row.kontrak_id),
        ref_id: angka(row.ref_id),
        perihal: teks(row.perihal),
        tanggal_dokumen: teks(row.tanggal_dokumen),
        status: teks(row.status) ?? 'aktif',
        alasan_batal: teks(row.alasan_batal),
        created_by: angka(row.created_by),
        created_at: teks(row.created_at),
        updated_at: teks(row.updated_at),
    };
}

/**
 * Baca respons GET /api/penomoran. Bentuk utama apiamis:
 * `{ data: [...], meta, tahun_anggaran_aktif, ringkasan, riwayat_tahun_anggaran }`.
 * Bungkus `data` tambahan yang memuat objek yang sama juga diterima.
 */
export function normalisasiResponsPenomoran(respons: unknown): ResponsPenomoran {
    let root = objek(respons);
    if (!Array.isArray(root.data) && root.data && typeof root.data === 'object') {
        root = objek(root.data);
    }
    const meta = objek(root.meta);
    const data = (Array.isArray(root.data) ? root.data : [])
        .map(normalisasiBaris)
        .filter((row): row is BarisLedger => row !== null);
    const ringkasan = (Array.isArray(root.ringkasan) ? root.ringkasan : [])
        .map((item) => {
            const row = objek(item);
            const tahun = angka(row.tahun_anggaran);
            if (tahun === null) return null;
            return {
                tahun_anggaran: tahun,
                counter: angka(row.counter),
                total: angka(row.total) ?? 0,
                aktif: angka(row.aktif) ?? 0,
                batal: angka(row.batal) ?? 0,
                legacy: angka(row.legacy) ?? 0,
                perlu_cek: angka(row.perlu_cek) ?? 0,
            } satisfies RingkasanTahun;
        })
        .filter((row): row is RingkasanTahun => row !== null);
    const riwayat = (Array.isArray(root.riwayat_tahun_anggaran)
        ? root.riwayat_tahun_anggaran
        : []
    ).map((item) => {
        const row = objek(item);
        return {
            user_id: angka(row.user_id),
            user_name: teks(row.user_name),
            dari: angka(row.dari),
            ke: angka(row.ke),
            created_at: teks(row.created_at),
        } satisfies RiwayatTahunAnggaran;
    });
    return {
        data,
        meta: {
            page: angka(meta.page) ?? 1,
            per_page: angka(meta.per_page) ?? data.length,
            total: angka(meta.total) ?? data.length,
            last_page: Math.max(1, angka(meta.last_page) ?? 1),
        },
        tahun_anggaran_aktif: angka(root.tahun_anggaran_aktif),
        ringkasan,
        riwayat_tahun_anggaran: riwayat,
    };
}

/**
 * Aksi tandai batal hanya untuk baris aktif dan pengguna berhak:
 * admin, atau pembuat baris itu sendiri (created_by dari ledger).
 * Baris legacy/perlu_cek/batal tampil apa adanya tanpa aksi.
 * Backend tetap penjaga akhir.
 */
export function bolehBatalkanNomor(
    baris: Pick<BarisLedger, 'status' | 'created_by'>,
    pengguna: { id?: number | null; roles?: string[] } | null | undefined,
): boolean {
    if (baris.status !== 'aktif' || !pengguna) return false;
    if (pengguna.roles?.includes('admin')) return true;
    return pengguna.id != null && baris.created_by === pengguna.id;
}

/** Nomor urut berikutnya dari counter terakhir; counter kosong berarti mulai 1. */
export function nomorBerikutnya(counter: number | null): number {
    return (counter ?? 0) + 1;
}
