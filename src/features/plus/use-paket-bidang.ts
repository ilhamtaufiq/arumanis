import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import api from '@/lib/api-client'
import type { AksesBidang } from '@/lib/user-bidang'
import { gabungPaketBidang, kodeLingkupPaket } from '@/features/plus/progres-laporan-bidang'
import type { PaketRingkasPlus } from '@/features/plus/progres-laporan-bidang'

type PaketListResponse = { data: PaketRingkasPlus[] }

/**
 * Daftar paket ringkas dalam lingkup bidang halaman (Progres/Laporan/SP2D).
 *
 * Satu request per kode bidang lingkup (`GET /pekerjaan?bidang=<kode>`,
 * disaring server), atau satu request tanpa filter untuk admin/API lama —
 * pola yang sama dengan rekap progres klasik yang mengambil semua paket
 * sekaligus (`per_page=-1`, `summary=1`) karena pengelompokan konsolidasi
 * dan agregatnya dihitung di klien. Status `all` agar paket batal ikut
 * terambil dan filter statusnya jujur di klien.
 */
export function usePaketBidang({
    tahun,
    akses,
    aktif,
    enabled = true,
}: {
    tahun: string
    akses: AksesBidang
    aktif: string | null
    enabled?: boolean
}) {
    const kode = kodeLingkupPaket(akses, aktif)
    const kunciKode = kode === null ? 'semua' : kode.join(',')
    const query = useQuery({
        queryKey: ['plus-paket-bidang', tahun, kunciKode],
        queryFn: async () => {
            const ambil = (bidang?: string) =>
                api.get<PaketListResponse>('/pekerjaan', {
                    params: {
                        tahun,
                        per_page: -1,
                        summary: 1,
                        status: 'all',
                        ...(bidang ? { bidang } : {}),
                    },
                })
            if (kode === null) return (await ambil()).data ?? []
            const perBidang = await Promise.all(kode.map((k) => ambil(k)))
            return gabungPaketBidang(perBidang.map((r) => r.data ?? []))
        },
        staleTime: 60_000,
        placeholderData: (sebelumnya) => sebelumnya,
        enabled: enabled && akses.mode !== 'belum-ditugaskan',
    })
    const rows = useMemo(() => query.data ?? [], [query.data])
    return { ...query, rows, kodeLingkup: kode }
}
