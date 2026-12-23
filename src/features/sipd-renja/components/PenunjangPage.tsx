import { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import PageContainer from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import {
    fetchSipdCachedRenja,
    SIPD_IS_ANGGARAN_PENGANGGARAN,
} from '@/features/sipd-renja/api'
import { PenunjangList } from '@/features/sipd-renja/components/PenunjangList'
import { PenunjangRealisasiDialog } from '@/features/sipd-renja/components/PenunjangRealisasiDialog'
import { useDaftarPenunjang } from '@/features/sipd-renja/hooks/use-daftar-penunjang'
import { useRingkasanRealisasiPenunjang } from '@/features/sipd-renja/hooks/use-penunjang-realisasi'
import {
    agregasiRingkasanRealisasi,
    buatDaftarPenunjang,
} from '@/features/sipd-renja/lib/penunjang-realisasi'
import type { SipdRincianRow } from '@/features/sipd-renja/types'

/**
 * Menu Penunjang klasik: semua baris rincian SIPD terklasifikasi Penunjang
 * lintas sub kegiatan tahun anggaran terpilih, dengan tracking realisasi
 * input user. Sumber daftar sama dengan Penganggaran SIPD (cache BFF).
 */
export function PenunjangPage() {
    const { tahunAnggaran } = useAppSettingsValues()
    const tahun = tahunAnggaran ? Number(tahunAnggaran) : undefined
    const [terpilih, setTerpilih] = useState<{ idSubBl: number; row: SipdRincianRow } | null>(null)

    const renjaQuery = useQuery({
        queryKey: ['sipd-cached-penganggaran', tahun, SIPD_IS_ANGGARAN_PENGANGGARAN],
        queryFn: () =>
            fetchSipdCachedRenja({
                ...(tahun ? { tahun } : {}),
                is_anggaran: SIPD_IS_ANGGARAN_PENGANGGARAN,
            }),
        retry: false,
    })
    const items = renjaQuery.data?.data
    const { query: daftarQuery, progres } = useDaftarPenunjang(items, !renjaQuery.isError)
    const ringkasanQuery = useRingkasanRealisasiPenunjang()

    const daftar = useMemo(
        () =>
            buatDaftarPenunjang(
                daftarQuery.data?.perSubKegiatan ?? [],
                agregasiRingkasanRealisasi(ringkasanQuery.data ?? []),
            ),
        [daftarQuery.data, ringkasanQuery.data],
    )
    const memuat =
        renjaQuery.isLoading || daftarQuery.isLoading || daftarQuery.isFetching

    const queryClient = useQueryClient()
    const handleRefresh = async () => {
        // Invalidasi cache rincian per sub kegiatan agar muat ulang benar-benar
        // mengambil ulang, bukan memakai cache segar 5 menit.
        await queryClient.invalidateQueries({ queryKey: ['sipd-cached-rincian'] })
        const hasil = await Promise.allSettled([
            renjaQuery.refetch(),
            daftarQuery.refetch(),
            ringkasanQuery.refetch(),
        ])
        if (hasil.some((h) => h.status === 'rejected')) {
            toast.error('Sebagian data Penunjang gagal dimuat ulang')
        } else {
            toast.success('Data Penunjang diperbarui')
        }
    }

    return (
        <PageContainer
            pageTitle="Penunjang"
            pageDescription={`Belanja penunjang SIPD lintas sub kegiatan${tahun ? ` TA ${tahun}` : ''}: pagu, realisasi input user, sisa, dan status per baris rincian.`}
            pageHeaderAction={(
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleRefresh()}
                    disabled={memuat}
                >
                    <RefreshCw className={`mr-2 h-4 w-4 ${memuat ? 'animate-spin' : ''}`} />
                    Muat ulang
                </Button>
            )}
        >
            {renjaQuery.isError ? (
                <Card className="border-destructive/40">
                    <CardContent className="py-4 text-sm text-destructive" role="alert">
                        Gagal memuat daftar sub kegiatan SIPD:{' '}
                        {getApiErrorMessage(renjaQuery.error, 'Data SIPD gagal dimuat.')}
                    </CardContent>
                </Card>
            ) : (
                <PenunjangList
                    daftar={daftar}
                    gagal={daftarQuery.data?.gagal ?? []}
                    memuat={memuat}
                    progres={progres}
                    galatRingkasan={
                        ringkasanQuery.isError
                            ? getApiErrorMessage(ringkasanQuery.error, 'Ringkasan realisasi gagal dimuat.')
                            : null
                    }
                    onInputRealisasi={(idSubBl, row) => setTerpilih({ idSubBl, row })}
                    hrefRincian={(item) => `/sipd-renja/${item.idSubBl}`}
                />
            )}
            {terpilih ? (
                <PenunjangRealisasiDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) setTerpilih(null)
                    }}
                    idSubBl={terpilih.idSubBl}
                    row={terpilih.row}
                />
            ) : null}
        </PageContainer>
    )
}
