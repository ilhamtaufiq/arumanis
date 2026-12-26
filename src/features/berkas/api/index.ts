import api from '@/lib/api-client';
import type { Berkas, BerkasParams, BerkasResponse, KompresBerkasResponse } from '../types';

export const getBerkasList = async (params?: BerkasParams) => {
    return api.get<BerkasResponse>('/berkas', { params: params as Record<string, string | number | undefined> });
};

export const getBerkas = async (id: number) => {
    return api.get<{ data: Berkas }>(`/berkas/${id}`);
};

export const createBerkas = async (data: FormData) => {
    return api.post<{ data: Berkas }>('/berkas', data);
};

export const updateBerkas = async ({ id, data }: { id: number; data: FormData }) => {
    // Use POST with _method=PUT for FormData in Laravel
    data.append('_method', 'PUT');
    return api.post<{ data: Berkas }>(`/berkas/${id}`, data);
};

export const deleteBerkas = async (id: number) => {
    await api.delete(`/berkas/${id}`);
};

export const bulkDeleteBerkas = async (ids: number[]) => {
    return api.delete<{ deleted: number }>('/berkas/bulk', { ids });
};

export const createBerkasFromUrl = async (data: { pekerjaan_id: number; jenis_dokumen: string; url: string }) => {
    return api.post<{ data: Berkas }>('/berkas/upload-from-url', data);
};

/**
 * Kompres PDF satu berkas di server, hasil menimpa file asli.
 * Request panjang (antre + kompres di server bisa ±150 detik);
 * api-client tidak memasang timeout, jadi tidak terpotong di klien.
 */
export const kompresBerkas = async (id: number) => {
    return api.post<KompresBerkasResponse>(`/berkas/${id}/kompres`);
};

/** Distinct jenis_dokumen dari database (untuk dropdown seragam). */
export const getBerkasJenisDokumen = async () => {
    return api.get<{ data: string[] }>('/berkas/jenis-dokumen');
};
