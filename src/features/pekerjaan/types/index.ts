import type { Kecamatan } from '@/features/kecamatan/types';
import type { Desa } from '@/features/desa/types';
import type { Kegiatan } from '@/features/kegiatan/types';
import type { Pengawas } from '@/features/pengawas/types';
import type { Kontrak } from '@/features/kontrak/types';

export interface BeritaAcaraEntry {
    nomor: string;
    tanggal: string;
}

export interface BeritaAcaraData {
    ba_lpp: BeritaAcaraEntry[];
    serah_terima_pertama: BeritaAcaraEntry[];
    ba_php: BeritaAcaraEntry[];
    ba_stp: BeritaAcaraEntry[];
}

export interface BeritaAcara {
    id: number;
    pekerjaan_id: number;
    data: BeritaAcaraData;
    created_at: string;
    updated_at: string;
}

export interface Tag {
    id: number;
    name: string;
    slug: string;
    color: string | null;
    created_at?: string;
    updated_at?: string;
}

export interface Penyedia {
    id: number;
    nama: string;
    direktur?: string;
    alamat?: string;
    bank?: string;
    norek?: string;
    created_at?: string;
    updated_at?: string;
}

/** Status paket di API: active | canceled */
export type PekerjaanStatus = 'active' | 'canceled';

export interface Pekerjaan {
    id: number;
    kode_rekening: string | null;
    nama_paket: string;
    pagu: number;
    /** Paket jasa konsultansi — tanpa desa/kecamatan, dikecualikan dari progress fisik */
    is_konsultan?: boolean;
    /** active (default) | canceled */
    status?: PekerjaanStatus | string;
    /** Catatan internal / alasan batal, dll. */
    catatan?: string | null;
    /** True jika sudah ada minimal 1 kontrak */
    has_kontrak?: boolean;
    kontrak_count?: number;
    kecamatan_id: number | null;
    desa_id: number | null;
    kegiatan_id: number | null;
    pengawas_id?: number | null;
    pendamping_id?: number | null;
    usulan_penyedia_id?: number | null;
    kecamatan?: Kecamatan;
    desa?: Desa;
    kegiatan?: Kegiatan;
    pengawas?: Pengawas;
    pendamping?: Pengawas;
    usulan_penyedia?: Pick<Penyedia, 'id' | 'nama'> | null;
    berita_acara?: BeritaAcara;
    kontrak?: Kontrak[];
    tags?: Tag[];
    tag_ids?: number[];
    draft?: DraftPekerjaan;
    penerima_count?: number;
    foto_count?: number;
    /** Jumlah baris rincian SIPD (Status Arumanis) yang menautkan pekerjaan ini. */
    sipd_links_count?: number;
    progress_total?: number;
    deviasi?: number;
    progress_estimasi_fisik?: number | null;
    progress_estimasi_keuangan?: number | null;
    /** Nilai rupiah kumulatif dari realisasi keuangan (bruto SP2D) */
    progress_estimasi_keuangan_nilai?: number | null;
    deviasi_estimasi_fisik?: number | null;
    deviasi_estimasi_keuangan?: number | null;
    /** Relasi berkas; menyertakan mirror dari kontrak terkait (aditif). */
    berkas?: {
        id: number;
        jenis_dokumen: string;
        pekerjaan_id?: number | null;
        kontrak_id?: number | null;
        dari_kontrak?: boolean;
        mirror?: boolean;
        sumber?: 'kontrak' | 'pekerjaan';
    }[];
    output?: {
        id: number;
        komponen: string;
        volume: number;
        satuan: string;
        penerima_is_optional: boolean;
    }[];
    created_at: string;
    updated_at: string;
}

export interface PekerjaanResponse {
    data: Pekerjaan[];
    links: {
        first: string;
        last: string;
        prev: string | null;
        next: string | null;
    };
    meta: {
        current_page?: number;
        from?: number;
        last_page?: number;
        links?: {
            url: string | null;
            label: string;
            active: boolean;
        }[];
        path?: string;
        per_page?: number;
        to?: number;
        total: number;
        summary?: DocumentRegisterSummary;
    };
}

export interface DocumentRegisterSummary {
    spk_missing: number;
    spmk_missing: number;
    pho_completed: number;
}

export interface DraftPekerjaan {
    id: number;
    pekerjaan_id: number;
    penyedia_id?: number | null;
    nama_pelaksana: string | null;
    kode_rup: string | null;
    kode_paket: string | null;
    pekerjaan?: Pekerjaan;
    penyedia?: Penyedia;
    created_at: string;
    updated_at: string;
}

export interface DraftPekerjaanResponse {
    data: Pekerjaan[]; // Updated: returns Pekerjaan[] now
    links: {
        first: string;
        last: string;
        prev: string | null;
        next: string | null;
    };
    meta: {
        current_page: number;
        from: number;
        last_page: number;
        path: string;
        per_page: number;
        to: number;
        total: number;
    };
}
export interface DocumentType {
    id: number;
    name: string;
    code: string;
    format_template?: string;
    created_at: string;
    updated_at: string;
}

export interface DocumentRegister {
    id: number;
    kontrak_id: number;
    type_id: number;
    nomor: string;
    tanggal: string;
    sequence_number: number;
    year: number;
    description?: string;
    nilai?: number | null;
    kontrak?: Kontrak;
    type?: DocumentType;
    created_at: string;
    updated_at: string;
}

export interface DocumentRegisterResponse {
    data: DocumentRegister[];
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
    from: number;
    to: number;
}
