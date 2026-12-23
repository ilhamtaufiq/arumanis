import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { angka, useJudulPlus } from '@/features/plus/format'
import { PlusShell } from '@/features/plus/plus-shell'
import { saringItemSipd } from '@/features/plus/sipd-bidang'
import { ErrorSipdPlus } from '@/features/plus/sipd-shared'
import { useSipdRenjaQuery } from '@/features/plus/sipd-hooks'
import { PenunjangList } from '@/features/sipd-renja/components/PenunjangList'
import { PenunjangRealisasiDialog } from '@/features/sipd-renja/components/PenunjangRealisasiDialog'
import { useDaftarPenunjang } from '@/features/sipd-renja/hooks/use-daftar-penunjang'
import { useRingkasanRealisasiPenunjang } from '@/features/sipd-renja/hooks/use-penunjang-realisasi'
import {
    agregasiRingkasanRealisasi,
    buatDaftarPenunjang,
} from '@/features/sipd-renja/lib/penunjang-realisasi'
import type { SipdRincianRow } from '@/features/sipd-renja/types'
import '@/features/plus/plus.css'

export type PlusPenunjangSearch = { bidang?: string }

/**
 * Menu Penunjang arumanis+: baris rincian SIPD terklasifikasi Penunjang
 * lintas sub kegiatan, ter-scope bidang user seperti halaman SIPD plus
 * (admin semua termasuk belum terpetakan; non-admin hanya bidangnya).
 * Daftar, dialog realisasi, dan agregasi memakai komponen sipd-renja yang
 * sama dengan menu Penunjang klasik.
 */
export function PlusPenunjang({ search }: { search: PlusPenunjangSearch }) {
    useJudulPlus('arumanis+ — Penunjang')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const [terpilih, setTerpilih] = useState<{ idSubBl: number; row: SipdRincianRow } | null>(null)

    useEffect(() => {
        if (akses.mode === 'belum-ditugaskan' || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/penunjang',
            search: { bidang: aktif ?? undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, akses.mode])

    const { query: renjaQuery, tahun } = useSipdRenjaQuery()
    const itemsLingkup = useMemo(
        () =>
            renjaQuery.data
                ? saringItemSipd(renjaQuery.data.data ?? [], akses, aktif)
                : undefined,
        [renjaQuery.data, akses, aktif],
    )
    const { query: daftarQuery, progres } = useDaftarPenunjang(
        itemsLingkup,
        !renjaQuery.isError && akses.mode !== 'belum-ditugaskan',
    )
    const ringkasanQuery = useRingkasanRealisasiPenunjang(akses.mode !== 'belum-ditugaskan')

    const daftar = useMemo(
        () =>
            buatDaftarPenunjang(
                daftarQuery.data?.perSubKegiatan ?? [],
                agregasiRingkasanRealisasi(ringkasanQuery.data ?? []),
            ),
        [daftarQuery.data, ringkasanQuery.data],
    )
    const memuat = renjaQuery.isLoading || daftarQuery.isLoading || daftarQuery.isFetching

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        void navigate({
            to: '/plus/penunjang',
            search: { bidang: aktif === bersih ? undefined : bersih },
        })
    }

    const queryClient = useQueryClient()
    const muatUlang = async () => {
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
        <PlusShell
            nav="penunjang"
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Penunjang{tahun ? ` TA ${tahun}` : ''}</b>
                    <span>
                        {memuat
                            ? 'memuat rincian SIPD…'
                            : `${angka(daftar.length)} item · ${labelGabunganBidang(akses)}`}
                    </span>
                </>
            }
        >
            <header className="plus-hero plus-hero-ringkas">
                <div>
                    <h1>Penunjang</h1>
                    <p aria-live="polite">
                        Belanja penunjang SIPD lintas sub kegiatan
                        {tahun ? ` · TA ${tahun}` : ''} · {labelGabunganBidang(akses)}. Realisasi
                        diinput manual per baris rincian.
                    </p>
                </div>
                <div className="plus-sipd-aksi">
                    <button
                        type="button"
                        className="plus-btn"
                        disabled={memuat}
                        onClick={() => void muatUlang()}
                    >
                        <RefreshCw size={15} aria-hidden="true" /> Muat ulang
                    </button>
                </div>
            </header>

            <section className="plus-card" aria-label="Daftar item penunjang">
                {renjaQuery.isError ? (
                    <ErrorSipdPlus error={renjaQuery.error} onRetry={() => void renjaQuery.refetch()} />
                ) : (
                    <PenunjangList
                        daftar={daftar}
                        gagal={daftarQuery.data?.gagal ?? []}
                        memuat={memuat}
                        progres={progres}
                        galatRingkasan={
                            ringkasanQuery.isError
                                ? getApiErrorMessage(
                                      ringkasanQuery.error,
                                      'Ringkasan realisasi gagal dimuat.',
                                  )
                                : null
                        }
                        onInputRealisasi={(idSubBl, row) => setTerpilih({ idSubBl, row })}
                        hrefRincian={(item) =>
                            `/plus/sipd/${item.idSubBl}${aktif ? `?bidang=${aktif}` : ''}`
                        }
                    />
                )}
            </section>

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
        </PlusShell>
    )
}
