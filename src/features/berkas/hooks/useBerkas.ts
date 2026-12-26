import { createResourceHooks } from '@/lib/create-resource-hooks'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { bulkDeleteBerkas, createBerkas, deleteBerkas, getBerkas, getBerkasList, kompresBerkas, updateBerkas } from '../api'
import type { BerkasParams } from '../types'

const resource = createResourceHooks<BerkasParams, FormData, { id: number; data: FormData }>({
    key: 'berkas',
    listFn: getBerkasList,
    detailFn: getBerkas,
    createFn: createBerkas,
    updateFn: updateBerkas,
    deleteFn: deleteBerkas,
    messages: {
        deleteSuccess: 'Berkas berhasil dihapus',
        deleteError: 'Gagal menghapus berkas',
    },
})

export const berkasKeys = resource.keys
export const useBerkasList = resource.useList
export const useBerkasDetail = resource.useDetail
export const useCreateBerkas = resource.useCreate!
export const useUpdateBerkas = resource.useUpdate!
export const useDeleteBerkas = resource.useDelete!

export function useBulkDeleteBerkas() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: bulkDeleteBerkas,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: berkasKeys.all })
            toast.success('Berkas terpilih berhasil dihapus')
        },
        onError: () => toast.error('Gagal menghapus berkas'),
    })
}

/**
 * Kompres PDF satu berkas (timpa file asli di server). Toast hasil
 * ditangani pemanggil karena bergantung status terkompres/tidak_diganti;
 * daftar berkas dimuat ulang di sini agar ukuran dan total berubah.
 */
export function useKompresBerkas() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: kompresBerkas,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: berkasKeys.all })
        },
    })
}

/**
 * Berkas satu kontrak (mirror satu sumber): berkas yang tersimpan di
 * kontrak + berkas pekerjaan anggota/konsolidasi, tanpa duplikat.
 * GET /berkas?kontrak_id={id}&per_page=100
 */
export function useKontrakBerkasList(kontrakId: number, enabled = true) {
    return useBerkasList({ kontrak_id: kontrakId, per_page: 100 }, enabled && kontrakId > 0)
}
