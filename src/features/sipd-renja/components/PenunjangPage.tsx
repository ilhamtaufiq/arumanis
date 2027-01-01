import { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import PageContainer from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getAllKegiatan } from '@/features/kegiatan/api/kegiatan'
import { kegiatanKeys } from '@/features/kegiatan/hooks/useKegiatan'
import {
    fetchSipdCachedRenja,
    SIPD_IS_ANGGARAN_PENGANGGARAN,
} from '@/features/sipd-renja/api'
import { saringItemSudahDiMaster } from '@/features/sipd-renja/lib/kegiatan-sync'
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
 * Menu Penunjang klasik: baris rincian SIPD terklasifikasi Penunjang dari
 * sub kegiatan tahun anggaran terpilih yang sudah masuk master Program
 * Kegiatan saja (pencocokan sama dengan Review Sync SIPD), dengan tracking
 * realisasi input user. Sub kegiatan yang belum di-sync ke master tidak
 * tampil di sini; realisasi yang sudah terinput untuknya tidak dihapus.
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
    // Master Program Kegiatan tahun terpilih, query yang sama dengan
    // Review Sync SIPD agar cache berbagi.
    const kegiatanQuery = useQuery({
        queryKey: [...kegiatanKeys.lists(), 'all', tahunAnggaran],
        queryFn: () => getAllKegiatan(tahunAnggaran || undefined),
        enabled: !!tahunAnggaran,
        staleTime: 60_000,
    })
    const items = useMemo(
        () =>
            renjaQuery.data && kegiatanQuery.data
                ? saringItemSudahDiMaster(renjaQuery.data.data ?? [], kegiatanQuery.data)
                : undefined,
        [renjaQuery.data, kegiatanQuery.data],
    )
    const { query: daftarQuery, progres } = useDaftarPenunjang(
        items,
        !renjaQuery.isError && !kegiatanQuery.isError,
    )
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
        renjaQuery.isLoading ||
        kegiatanQuery.isLoading ||
        daftarQuery.isLoading ||
        daftarQuery.isFetching

    const queryClient = useQueryClient()
    const handleRefresh = async () => {
        // Invalidasi cache rincian per sub kegiatan agar muat ulang benar-benar
        // mengambil ulang, bukan memakai cache segar 5 menit.
        await queryClient.invalidateQueries({ queryKey: ['sipd-cached-rincian'] })
        const hasil = await Promise.allSettled([
            renjaQuery.refetch(),
            kegiatanQuery.refetch(),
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
            pageDescription={`Belanja penunjang SIPD dari sub kegiatan yang sudah masuk Program Kegiatan${tahun ? ` TA ${tahun}` : ''}: pagu, realisasi input user, sisa, dan status per baris rincian.`}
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
            ) : kegiatanQuery.isError ? (
                <Card className="border-destructive/40">
                    <CardContent className="py-4 text-sm text-destructive" role="alert">
                        Gagal memuat master Program Kegiatan:{' '}
                        {getApiErrorMessage(
                            kegiatanQuery.error,
                            'Master Program Kegiatan gagal dimuat.',
                        )}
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
