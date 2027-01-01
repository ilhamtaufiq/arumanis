import api from '@/lib/api-client';
import { filenameFromDisposition } from '@/lib/download-file';
import { sortAddendumUntukServer } from '../lib/addendum-utils';
import type {
    GeneratePaketPayload,
    GeneratePaketPrefill,
} from '../lib/generate-paket-addendum';
import {
    parseCoverSimpanHeaders,
    type CoverSemuaRingkasan,
    type CoverSimpanStatus,
} from '../lib/cover-kontrak';
import type {
    Kontrak,
    KontrakAddendum,
    KontrakAddendumPayload,
    KontrakAddendumRegisterGapResponse,
    KontrakAddendumExportResponse,
    KontrakAddendumPengawasInstructionResult,
    KontrakAddendumResponse,
    KontrakBapContext,
    KontrakBapExportParams,
    KontrakBmdExportParams,
    KontrakImportResult,
    KontrakResponse,
    KontrakRingkasanExportParams,
    KontrakSuketDesaExportParams,
    PenyediaResponse,
} from '../types';

export const getKontrak = async (params?: {
    page?: number;
    pekerjaan_id?: number;
    kegiatan_id?: number;
    penyedia_id?: number;
    search?: string;
    tahun?: string;
}) => {
    let url = '/kontrak';

    if (params?.pekerjaan_id) {
        url = `/kontrak/pekerjaan/${params.pekerjaan_id}`;
    } else if (params?.kegiatan_id) {
        url = `/kontrak/kegiatan/${params.kegiatan_id}`;
    } else if (params?.penyedia_id) {
        url = `/kontrak/penyedia/${params.penyedia_id}`;
    }

    return api.get<KontrakResponse>(url, {
        params: {
            page: params?.page,
            search: params?.search,
            tahun: params?.tahun
        }
    });
};

export const getKontrakById = async (id: number) => {
    return api.get<{ data: Kontrak }>(`/kontrak/${id}`);
};

export const createKontrak = async (data: Omit<Kontrak, 'id' | 'created_at' | 'updated_at' | 'kegiatan' | 'pekerjaan' | 'penyedia'>) => {
    return api.post<{ data: Kontrak }>('/kontrak', data);
};

export const updateKontrak = async (id: number, data: Partial<Omit<Kontrak, 'id' | 'created_at' | 'updated_at' | 'kegiatan' | 'pekerjaan' | 'penyedia'>>) => {
    return api.put<{ data: Kontrak }>(`/kontrak/${id}`, data);
};

export const deleteKontrak = async (id: number) => {
    await api.delete(`/kontrak/${id}`);
};

export const getAllKontrakAddendums = async (params?: {
    page?: number;
    /** Backend membatasi per_page maks 100. */
    per_page?: number;
    search?: string;
    /** Status nyata, perlu_dilengkapi, atau all/semua. */
    status?: string;
    /** Kolom sortir FE; diterjemahkan ke nilai sort backend. */
    sort?: string;
    direction?: 'asc' | 'desc';
    tahun?: string;
}) => {
    return api.get<KontrakAddendumResponse>('/kontrak-addendums', {
        params: {
            page: params?.page,
            per_page: params?.per_page,
            search: params?.search,
            status: params?.status && params.status !== 'all' ? params.status : undefined,
            sort: sortAddendumUntukServer(params?.sort, params?.direction),
            tahun: params?.tahun,
        },
    });
};

export type ExportKontrakAddendumParams = {
    status?: string;
    tahun?: string;
    search?: string;
};

/**
 * Rekap addendum dari endpoint export backend (tanpa pagination, maks 10000
 * baris), termasuk baris perlu dilengkapi untuk status kosong/all.
 * Format JSON dipakai menyiapkan Excel dan cetak di sisi klien.
 */
export const exportKontrakAddendumsJson = async (params: ExportKontrakAddendumParams = {}) => {
    return api.get<KontrakAddendumExportResponse>('/kontrak-addendums/export', {
        params: {
            status: params.status && params.status !== 'all' ? params.status : undefined,
            tahun: params.tahun,
            search: params.search,
            format: 'json',
        },
    });
};

/** CSV rekap langsung dari backend; truncated terbaca dari header respons. */
export const exportKontrakAddendumsCsv = async (params: ExportKontrakAddendumParams = {}) => {
    let truncated = false;
    const blob = await api.get<Blob>('/kontrak-addendums/export', {
        params: {
            status: params.status && params.status !== 'all' ? params.status : undefined,
            tahun: params.tahun,
            search: params.search,
            format: 'csv',
        },
        responseType: 'blob',
        onResponse: (response) => {
            truncated = response.headers.get('x-export-truncated') === '1';
        },
    });
    return { blob, truncated };
};

export const getKontrakAddendumRegisterGaps = async () => {
    return api.get<KontrakAddendumRegisterGapResponse>('/kontrak-addendums/register-gaps');
};

export const notifyKontrakAddendumRegisterGapPengawas = async (registerId: number) => {
    return api.post<KontrakAddendumPengawasInstructionResult>(
        `/kontrak-addendums/register-gaps/${registerId}/notify-pengawas`,
    );
};

export const getKontrakAddendumById = async (id: number) => {
    const response = await api.get<{ data: KontrakAddendum } | KontrakAddendum>(`/kontrak-addendums/${id}`);
    return 'data' in response && response.data ? response.data : response;
};

export const createKontrakAddendum = async (kontrakId: number, data: KontrakAddendumPayload) => {
    return api.post<{ data: KontrakAddendum }>(`/kontrak/${kontrakId}/addendums`, data);
};

export const updateKontrakAddendum = async (id: number, data: Partial<KontrakAddendumPayload>) => {
    return api.put<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}`, data);
};

export const deleteKontrakAddendum = async (id: number) => {
    await api.delete(`/kontrak-addendums/${id}`);
};

export const submitKontrakAddendum = async (id: number) => {
    return api.post<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}/submit`);
};

export const overrideKontrakAddendumKelengkapan = async (id: number, kelengkapan_override: boolean) => {
    return api.post<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}/override-kelengkapan`, { kelengkapan_override });
};

export const processKontrakAddendum = async (id: number, data?: {
    nomor_addendum?: string;
    /** Bila tidak dikirim, backend memakai nomor/tanggal lampiran terupload. */
    dokumen?: { type: string; nomor?: string | null; tanggal?: string | null }[];
}) => {
    return api.post<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}/process`, data ?? {});
};

export interface GenerateAddendumNumbersResult {
    numbers: string[];
    /** Id ledger nomor pertama. */
    ledger_id?: number | null;
    /** Id ledger penomoran satu pintu untuk tiap nomor, urut sama dengan numbers. */
    ledger_ids: number[];
    kode_bidang?: string;
    /** Kode jenis dokumen nomor addendum yang dipakai server (Add/Add-T). */
    jenis_kode?: string;
    jenis_nama?: string | null;
}

export const generateAddendumNumbers = async (kontrakId: number, data: {
    tanggal: string;
    count: number;
    /** Add pengadaan langsung / Add-T tender-seleksi; kosong = turunan kontrak induk di server. */
    jenis_kode?: string;
}): Promise<GenerateAddendumNumbersResult> => {
    const respons = await api.post<GenerateAddendumNumbersResult | { data: GenerateAddendumNumbersResult }>(
        `/kontrak/${kontrakId}/addendum-numbers`,
        data,
    );
    return ('data' in respons && respons.data
        ? respons.data
        : respons) as GenerateAddendumNumbersResult;
};

/**
 * Batalkan reservasi nomor hasil generate yang belum tertaut draft tersimpan
 * (form Batal). Hanya reservasi milik pemanggil atau admin untuk kontrak ini
 * yang dibatalkan server; sisanya dilaporkan tidak dibatalkan, bukan error.
 */
export const cancelAddendumNumberReservations = async (
    kontrakId: number,
    data: { ledger_ids?: number[]; numbers?: string[] },
) => {
    return api.post<{ message: string; cancelled_ledger_ids: number[] }>(
        `/kontrak/${kontrakId}/addendum-numbers/batalkan`,
        data,
    );
};

export const approveKontrakAddendum = async (id: number, data: { nomor_addendum?: string }) => {
    return api.post<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}/approve`, data);
};

export const updateAddendumAttachmentNumbers = async (id: number, data: {
    numbers: Record<string, { nomor?: string; tanggal?: string }>;
}) => {
    return api.put<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}/attachment-numbers`, data);
};

export const rejectKontrakAddendum = async (id: number, alasan_penolakan: string) => {
    return api.post<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}/reject`, { alasan_penolakan });
};

export const uploadKontrakAddendum = async (id: number, formData: FormData) => {
    return api.post<{ data: KontrakAddendum }>(`/kontrak-addendums/${id}/upload`, formData);
};

// Helper function to get penyedia list for dropdowns
export const getPenyedia = async (params?: { page?: number; per_page?: number }) => {
    return api.get<PenyediaResponse>('/penyedia', {
        params: {
            ...params,
            per_page: params?.per_page ?? -1  // Default to all items for dropdown
        }
    });
};

export const importKontrak = async (formData: FormData) => {
    return api.post<KontrakImportResult>('/kontrak/import', formData);
};

export const downloadKontrakTemplate = async (tahun?: string) => {
    const blob = await api.get<Blob>('/kontrak/import/template', {
        params: { tahun },
        responseType: 'blob'
    });
    return blob;
};

export const exportKontrakDoc = async (id: number) => {
    const blob = await api.get<Blob>(`/kontrak/${id}/export`, {
        responseType: 'blob'
    });
    return blob;
};

export const exportKontrakRingkasan = async (id: number, params: KontrakRingkasanExportParams = {}) => {
    const blob = await api.post<Blob>(`/kontrak/${id}/export-ringkasan`, params, {
        responseType: 'blob',
    });
    return blob;
};

export type KontrakRingkasanPreview = {
    media_id: number;
    file_name: string;
    title: string;
};

export const previewKontrakRingkasan = async (id: number, params: KontrakRingkasanExportParams = {}) => {
    const response = await api.post<{ data: KontrakRingkasanPreview }>(
        `/kontrak/${id}/preview-ringkasan`,
        params,
    );
    return response.data;
};

export type KontrakCoverResult = CoverSimpanStatus & { blob: Blob };

/**
 * Buat cover kontrak dan simpan sebagai satu berkas `Cover Kontrak` bersama
 * terikat kontrak (menimpa cover sebelumnya, tampil di berkas tiap anggota).
 * Status simpan dibaca dari
 * header respons; `tersimpan` null bila backend belum mengirim header itu.
 */
export const generateKontrakCover = async (id: number): Promise<KontrakCoverResult> => {
    let status: CoverSimpanStatus = { tersimpan: null, gagal: false };
    const blob = await api.post<Blob>(`/kontrak/${id}/cover`, undefined, {
        responseType: 'blob',
        onResponse: (response) => {
            status = parseCoverSimpanHeaders(response.headers);
        },
    });
    return { blob, ...status };
};

/** Buat cover kontrak dan simpan sebagai satu berkas `Cover Kontrak` bersama terikat kontrak. */
export const exportKontrakCover = async (id: number) => {
    const { blob } = await generateKontrakCover(id);
    return blob;
};

/**
 * Generate cover semua kontrak tahun anggaran tersebut dan simpan sebagai
 * satu berkas bersama per kontrak, menimpa cover lama. Tanpa unduhan; respons
 * ringkasan jumlah berhasil/sebagian/gagal/dilewati beserta daftar error.
 */
export const generateCoverSemuaKontrak = async (tahun?: string) => {
    const res = await api.post<{ data: CoverSemuaRingkasan }>('/kontrak/cover/semua', undefined, {
        params: { tahun },
    });
    return res.data;
};

export const exportAllKontrakCovers = async (tahun?: string) => {
    const blob = await api.get<Blob>('/kontrak/export-all-covers', {
        params: { tahun },
        responseType: 'blob'
    });
    return blob;
};

export const getKontrakBapContext = async (id: number) => {
    return api.get<KontrakBapContext>(`/kontrak/${id}/bap-context`);
};

export const exportKontrakBmd = async (id: number, params: KontrakBmdExportParams) => {
    const blob = await api.post<Blob>(`/kontrak/${id}/export-bmd`, params, {
        responseType: 'blob',
    });
    return blob;
};

export const createKontrakSuketDesa = async (id: number, params: KontrakSuketDesaExportParams) => {
    const blob = await api.post<Blob>(`/kontrak/${id}/export-suket-desa`, params, {
        responseType: 'blob',
    });
    return blob;
};

export const exportKontrakBAP = async (id: number, params: KontrakBapExportParams = {}) => {
    const blob = await api.get<Blob>(`/kontrak/${id}/export-bap`, {
        params,
        responseType: 'blob'
    });
    return blob;
};



/** Nilai otomatis form generate paket addendum (kosong = null, tanggal YYYY-MM-DD). */
export const getGeneratePaketPrefill = async (id: number): Promise<GeneratePaketPrefill> => {
    const response = await api.get<{ data: GeneratePaketPrefill }>(
        `/kontrak-addendums/${id}/generate-paket/prefill`,
    );
    return response.data;
};

export interface GeneratePaketAddendumResult {
    blob: Blob;
    filename: string;
}

/**
 * Generate paket addendum (xlsx). Override pada payload hanya berlaku untuk
 * berkas hasil generate dan tidak mengubah data addendum/penomoran.
 * Nama berkas diambil dari Content-Disposition backend
 * (Paket_Addendum_Ke-{ke}_{slug}.xlsx) dengan fallback lokal.
 */
export const generatePaketAddendum = async (
    id: number,
    payload: GeneratePaketPayload,
): Promise<GeneratePaketAddendumResult> => {
    let disposition: string | null = null;
    const blob = await api.post<Blob>(`/kontrak-addendums/${id}/generate-paket`, payload, {
        responseType: 'blob',
        onResponse: (response) => {
            disposition = response.headers.get('content-disposition');
        },
    });
    const fallback = payload.addendum_ke
        ? `Paket_Addendum_Ke-${payload.addendum_ke}.xlsx`
        : 'Paket_Addendum.xlsx';
    return { blob, filename: filenameFromDisposition(disposition, fallback) };
};
