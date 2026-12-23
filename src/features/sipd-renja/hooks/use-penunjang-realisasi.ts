import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
    getRealisasiPenunjang,
    getRingkasanRealisasiPenunjang,
} from '@/features/sipd-renja/api/penunjang-realisasi'

export const REALISASI_PENUNJANG_KEY = 'sipd-penunjang-realisasi'
export const RINGKASAN_PENUNJANG_KEY = 'sipd-penunjang-realisasi-ringkasan'

/** Entri realisasi satu sub kegiatan; cache berbagi klasik, plus, dan dialog. */
export function useRealisasiPenunjang(idSubBl: number, enabled = true) {
    return useQuery({
        queryKey: [REALISASI_PENUNJANG_KEY, idSubBl],
        queryFn: () => getRealisasiPenunjang(idSubBl),
        enabled: enabled && Number.isFinite(idSubBl) && idSubBl > 0,
        retry: 1,
    })
}

/** Agregat realisasi lintas sub kegiatan untuk menu Penunjang. */
export function useRingkasanRealisasiPenunjang(enabled = true) {
    return useQuery({
        queryKey: [RINGKASAN_PENUNJANG_KEY],
        queryFn: getRingkasanRealisasiPenunjang,
        enabled,
        retry: 1,
    })
}

/**
 * Segarkan semua angka realisasi setelah tambah/ubah/hapus, dari menu
 * Penunjang maupun halaman rincian: entri per sub kegiatan dan ringkasan
 * lintas sub kegiatan sama-sama diinvalidasi.
 */
export function useInvalidateRealisasiPenunjang() {
    const queryClient = useQueryClient()
    return (idSubBl?: number) => {
        void queryClient.invalidateQueries({ queryKey: [RINGKASAN_PENUNJANG_KEY] })
        if (idSubBl) {
            void queryClient.invalidateQueries({ queryKey: [REALISASI_PENUNJANG_KEY, idSubBl] })
        } else {
            void queryClient.invalidateQueries({ queryKey: [REALISASI_PENUNJANG_KEY] })
        }
    }
}
