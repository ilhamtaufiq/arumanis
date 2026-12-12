import { lazy, Suspense, useCallback, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Loader2 } from 'lucide-react'

import { lazyImport } from '@/lib/utils'
import { bolehAksesBidang } from '@/lib/user-bidang'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPlusPekerjaanDetail } from '@/features/plus/detail-api'
import { PlusShell } from '@/features/plus/plus-shell'
import { PenolakanBidang, PesanErrorPlus } from '@/features/plus/akses-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { labelBidangPenuh, persen, rupiah, useJudulPlus } from '@/features/plus/format'

// Editor mingguan yang sama dengan tab Progress detail klasik, halaman
// fullscreen /pekerjaan/$id/progress, dan Buat Laporan — dipakai ulang apa
// adanya (item pekerjaan, rencana/realisasi per minggu, impor RAB, isian
// otomatis, ekspor Excel/PDF bertanda tangan) agar alur input tidak berubah.
// Lazy karena memuat Handsontable (~1,7 MB).
const ProgressReportEditor = lazy(() =>
    lazyImport(
        () => import('@/features/progress/components/ProgressReportEditor'),
        'plus-progress-editor',
    ),
)

/**
 * Input progres mingguan satu paket di arumanis+.
 *
 * Gerbang bidang: bidang paket dibaca dari detail plus
 * (`GET /plus/pekerjaan/:id`, sudah ditegakkan server); editor klasik hanya
 * dimuat bila bidangnya diizinkan, jadi data paket bidang lain tidak ikut
 * terunduh. Simpan lewat endpoint existing editor (`POST
 * /progress/pekerjaan/:id`); setelah simpan berhasil (hasChanges kembali
 * false) query ringkasan/daftar plus di-invalidate agar angka ter-refresh.
 */
export function PlusProgresInput({ id }: { id: string }) {
    const akses = useAksesBidang()
    const queryClient = useQueryClient()
    const { tahunAnggaran } = useAppSettingsValues()
    const pekerjaanId = Number.parseInt(id, 10)
    const idValid = Number.isFinite(pekerjaanId) && pekerjaanId > 0

    const detailQuery = useQuery({
        queryKey: ['plus-pekerjaan-detail', id],
        queryFn: () => getPlusPekerjaanDetail(id),
        enabled: idValid && akses.mode !== 'belum-ditugaskan',
        staleTime: 30_000,
    })
    const d = detailQuery.data
    useJudulPlus(d ? `arumanis+ — Input Progres ${d.nama}` : 'arumanis+ — Input Progres')

    const bidangDiizinkan = d ? bolehAksesBidang(akses, d.kode_bidang) : false
    const kodePaket =
        d?.kode_bidang && d.kode_bidang !== '-' ? d.kode_bidang.toUpperCase() : null

    const pernahBerubah = useRef(false)
    const onSnapshot = useCallback(
        (snapshot: { hasChanges?: boolean }) => {
            if (snapshot.hasChanges) {
                pernahBerubah.current = true
                return
            }
            if (snapshot.hasChanges === false && pernahBerubah.current) {
                pernahBerubah.current = false
                void queryClient.invalidateQueries({ queryKey: ['plus-ringkasan'] })
                void queryClient.invalidateQueries({ queryKey: ['plus-paket-bidang'] })
                void queryClient.invalidateQueries({ queryKey: ['plus-pekerjaan-list'] })
                void queryClient.invalidateQueries({ queryKey: ['plus-pekerjaan-detail', id] })
                void queryClient.invalidateQueries({ queryKey: ['pekerjaan-rekap'] })
            }
        },
        [id, queryClient],
    )

    // Keluar halaman: pastikan daftar/ringkasan plus tidak menyajikan angka lama.
    useEffect(
        () => () => {
            void queryClient.invalidateQueries({ queryKey: ['plus-paket-bidang'] })
            void queryClient.invalidateQueries({ queryKey: ['plus-ringkasan'] })
        },
        [queryClient],
    )

    const kembaliHref = kodePaket ? `/plus/progres?bidang=${kodePaket}` : '/plus/progres'

    return (
        <PlusShell
            nav='progres'
            aktif={kodePaket && bidangDiizinkan ? kodePaket : null}
            onToggleBidang={() => undefined}
            footer={
                <>
                    <b>Input Progres TA {tahunAnggaran}</b>
                    <span>{d ? d.nama : 'memuat paket…'}</span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Input Progres Mingguan</h1>
                    <p aria-live='polite'>
                        {d
                            ? `${d.nama} · ${labelBidangPenuh(d.kode_bidang, d.nama_bidang)} · pagu ${rupiah(d.pagu)} · fisik saat ini ${persen(d.fisik, 1)}`
                            : 'Memuat paket…'}
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <a className='plus-btn' href={kembaliHref}>
                        <ArrowLeft size={15} aria-hidden='true' /> Daftar paket
                    </a>
                    {d && bidangDiizinkan ? (
                        <a className='plus-btn' href={`/plus/pekerjaan/${d.id}`}>
                            Detail paket
                        </a>
                    ) : null}
                </div>
            </header>

            {!idValid ? (
                <div className='plus-card plus-empty'>
                    <p>Id paket tidak valid.</p>
                    <a className='plus-btn plus-btn-primary' href='/plus/progres'>
                        Ke daftar paket progres
                    </a>
                </div>
            ) : detailQuery.isLoading ? (
                <div className='plus-card'>
                    <div className='plus-skeleton-list' aria-label='Memuat paket'>
                        {Array.from({ length: 4 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                </div>
            ) : detailQuery.isError ? (
                <div className='plus-card'>
                    <PesanErrorPlus
                        error={detailQuery.error}
                        fallback='Paket gagal dimuat.'
                        onRetry={() => void detailQuery.refetch()}
                    />
                </div>
            ) : d && !bidangDiizinkan ? (
                <PenolakanBidang kode={kodePaket} jenis='paket' />
            ) : d ? (
                <section className='plus-card plus-editor-progres' aria-label='Editor progres mingguan'>
                    <Suspense
                        fallback={
                            <div className='plus-empty'>
                                <Loader2 size={24} aria-hidden='true' className='plus-putar' />
                                <p>Memuat editor progres…</p>
                            </div>
                        }
                    >
                        <ProgressReportEditor
                            pekerjaanId={pekerjaanId}
                            onEditorSnapshotChange={onSnapshot}
                        />
                    </Suspense>
                </section>
            ) : null}
        </PlusShell>
    )
}
