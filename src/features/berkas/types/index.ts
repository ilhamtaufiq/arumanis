import type { Pekerjaan } from '@/features/pekerjaan/types';

export interface Berkas {
    id: number;
    pekerjaan_id: number;
    jenis_dokumen: string;
    uploaded_by?: number | null;
    berkas_url: string;
    media_id?: number | null;
    file_name?: string | null;
    /** Nama asli saat upload (media.name); null untuk upload lama. */
    original_name?: string | null;
    /** Tipe MIME file di penyimpanan, misalnya `application/pdf`. */
    mime_type?: string | null;
    size?: number | null;
    uploader?: { id: number; name?: string | null } | null;
    /**
     * Mirror satu sumber berkas kontrak/konsolidasi (aditif; opsional agar
     * respons lama tetap valid). `mirror` kontekstual: true saat berkas
     * kontrak tampil di halaman pekerjaan terkait, false di halaman
     * kontrak. Lihat `features/berkas/lib/berkas-mirror.ts`.
     */
    kontrak_id?: number | null;
    dari_kontrak?: boolean;
    mirror?: boolean;
    sumber?: 'kontrak' | 'pekerjaan';
    pekerjaan?: Pekerjaan;
    created_at: string;
    updated_at: string;
}

export interface BerkasFormData {
    pekerjaan_id: number;
    jenis_dokumen: string;
    file: File | null;
}

export interface BerkasParams {
    page?: number;
    per_page?: number;
    search?: string;
    pekerjaan_id?: number;
    /** Daftar berkas satu kontrak: berkas kontrak + pekerjaan anggota. */
    kontrak_id?: number;
    tahun?: string;
}

export interface BerkasResponse {
    data: Berkas[];
    links?: {
        first: string;
        last: string;
        prev: string | null;
        next: string | null;
    };
    meta?: {
        current_page: number;
        from: number;
        last_page: number;
        path: string;
        per_page: number;
        to: number;
        total: number;
        /**
         * Total ukuran berkas dalam byte (aditif dari apiamis). Untuk
         * daftar per pekerjaan hanya berkas milik pekerjaan itu sendiri,
         * mirror kontrak lain tidak dihitung. Tidak ada pada backend lama.
         */
        total_size?: number;
    };
}

/** Hasil kompres PDF individual (POST /berkas/{id}/kompres). */
export interface KompresBerkasHasil {
    status: 'terkompres' | 'tidak_diganti';
    ukuran_awal: number;
    ukuran_akhir: number;
    ukuran_hasil?: number | null;
    hemat_byte: number;
    hemat_persen: number;
    /** Alasan file asli tidak diganti, hanya pada status tidak_diganti. */
    alasan?: string;
}

export interface KompresBerkasResponse {
    data: Berkas;
    kompres: KompresBerkasHasil;
}
