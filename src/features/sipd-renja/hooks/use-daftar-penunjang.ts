import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
    fetchSipdCachedRincian,
    SIPD_IS_ANGGARAN_PENGANGGARAN,
} from '@/features/sipd-renja/api'
import type { SipdRenjaItem, SipdRincianRow } from '@/features/sipd-renja/types'

export type GagalRincianPenunjang = {
    idSubBl: number
    kodeSubGiat: string | null
    namaSubGiat: string | null
    pesan: string
}

export type HasilDaftarPenunjang = {
    perSubKegiatan: { item: SipdRenjaItem; rows: SipdRincianRow[] }[]
    gagal: GagalRincianPenunjang[]
}

/** Batas request rincian bersamaan agar cache SIPD tidak dibanjiri. */
const PARALEL_MAKS = 6

/**
 * Muat rincian semua sub kegiatan untuk menu Penunjang.
 *
 * Rincian diambil per sub kegiatan secara paralel terbatas (maks. 6
 * bersamaan) lewat queryClient.fetchQuery dengan queryKey yang sama dengan
 * halaman rincian, jadi cache react-query berbagi dan kunjungan berikutnya
 * tidak memanggil ulang selama masih segar (5 menit). Sub kegiatan yang
 * rinciannya gagal dimuat dicatat di `gagal` dan tidak mengosongkan daftar;
 * sub kegiatan tanpa rincian (rincian_count 0) dilewati.
 */
export function useDaftarPenunjang(items: SipdRenjaItem[] | undefined, enabled = true) {
    const queryClient = useQueryClient()
    const [progres, setProgres] = useState<{ selesai: number; total: number }>({
        selesai: 0,
        total: 0,
    })
    const daftarItem = items ?? []
    const kunciItem = daftarItem.map((i) => i.id_sub_bl).join(',')

    const query = useQuery({
        queryKey: ['sipd-penunjang-daftar', kunciItem, SIPD_IS_ANGGARAN_PENGANGGARAN],
        enabled: enabled && items !== undefined,
        staleTime: 5 * 60 * 1000,
        retry: false,
        queryFn: async (): Promise<HasilDaftarPenunjang> => {
            const perSubKegiatan: HasilDaftarPenunjang['perSubKegiatan'] = []
            const gagal: GagalRincianPenunjang[] = []
            let selesai = 0
            setProgres({ selesai: 0, total: daftarItem.length })

            let berikutnya = 0
            const pekerja = async () => {
                while (berikutnya < daftarItem.length) {
                    const item = daftarItem[berikutnya]
                    berikutnya += 1
                    try {
                        if ((item.rincian_count ?? 0) > 0) {
                            const hasil = await queryClient.fetchQuery({
                                queryKey: [
                                    'sipd-cached-rincian',
                                    item.id_sub_bl,
                                    SIPD_IS_ANGGARAN_PENGANGGARAN,
                                ],
                                queryFn: () =>
                                    fetchSipdCachedRincian(item.id_sub_bl, {
                                        is_anggaran: SIPD_IS_ANGGARAN_PENGANGGARAN,
                                    }),
                                staleTime: 5 * 60 * 1000,
                                retry: 1,
                            })
                            perSubKegiatan.push({
                                item,
                                rows: (hasil.data ?? []) as SipdRincianRow[],
                            })
                        } else {
                            perSubKegiatan.push({ item, rows: [] })
                        }
                    } catch (error) {
                        gagal.push({
                            idSubBl: item.id_sub_bl,
                            kodeSubGiat: item.kode_sub_giat,
                            namaSubGiat: item.nama_sub_giat,
                            pesan:
                                error instanceof Error
                                    ? error.message
                                    : 'Rincian gagal dimuat.',
                        })
                    } finally {
                        selesai += 1
                        setProgres({ selesai, total: daftarItem.length })
                    }
                }
            }
            await Promise.all(
                Array.from({ length: Math.min(PARALEL_MAKS, daftarItem.length) }, pekerja),
            )
            perSubKegiatan.sort((a, b) =>
                String(a.item.kode_sub_giat ?? '').localeCompare(
                    String(b.item.kode_sub_giat ?? ''),
                    'id',
                ),
            )
            return { perSubKegiatan, gagal }
        },
    })

    return { query, progres }
}
