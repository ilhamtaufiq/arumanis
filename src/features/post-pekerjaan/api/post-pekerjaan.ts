import api from '@/lib/api-client'
import type { PostPekerjaanParams } from '../types'

/** Ekspor Excel post pekerjaan, dengan filter yang sama dengan daftar. */
export async function exportPostPekerjaanExcel(params?: PostPekerjaanParams) {
    return api.get<Blob>('/post-pekerjaan-checklist/export/excel', {
        params: params as Record<string, string | number | undefined>,
        responseType: 'blob',
    })
}

/** Ekspor PDF post pekerjaan, dengan filter yang sama dengan daftar. */
export async function exportPostPekerjaanPdf(params?: PostPekerjaanParams) {
    return api.get<Blob>('/post-pekerjaan-checklist/export/pdf', {
        params: params as Record<string, string | number | undefined>,
        responseType: 'blob',
    })
}
