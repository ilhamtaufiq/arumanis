import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, RefreshCw } from 'lucide-react'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPlusRingkasan } from '@/features/plus/api'
import { PlusSide } from '@/features/plus/PlusSide'
import { GerbangBelumDitugaskan } from '@/features/plus/akses-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { saringBidangDiizinkan } from '@/lib/user-bidang'
import { pesanErrorSipd, SIPD_WEB_PENGANGGARAN_URL } from '@/features/plus/sipd-hooks'
import '@/features/plus/plus.css'

/** Keadaan error SIPD di halaman plus: jujur, dengan aksi muat ulang + SIPD Web. */
export function ErrorSipdPlus({ error, onRetry }: { error: unknown; onRetry: () => void }) {
    const { judul, saran } = pesanErrorSipd(error)
    return (
        <div className='plus-empty plus-error' role='alert'>
            <p>
                <b>{judul}</b>
            </p>
            <p>{saran}</p>
            <div className='plus-sipd-aksi'>
                <button type='button' className='plus-btn' onClick={onRetry}>
                    <RefreshCw size={15} aria-hidden='true' /> Muat ulang
                </button>
                <a
                    className='plus-btn'
                    href={SIPD_WEB_PENGANGGARAN_URL}
                    target='_blank'
                    rel='noreferrer'
                >
                    <ExternalLink size={15} aria-hidden='true' /> Sync di SIPD Web
                </a>
            </div>
        </div>
    )
}

/**
 * Shell halaman Sync SIPD arumanis+: sidebar bersama (bidang dari ringkasan,
 * tersaring lingkup user), gerbang belum-ditugaskan tanpa request data SIPD.
 */
export function PlusSipdShell({
    aktif,
    onToggleBidang,
    footer,
    children,
}: {
    aktif: string | null
    onToggleBidang: (kode: string) => void
    footer?: ReactNode
    children: ReactNode
}) {
    const { tahunAnggaran } = useAppSettingsValues()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
        enabled: !belumDitugaskan,
    })
    const bidang = saringBidangDiizinkan(ringkasQuery.data?.bidang ?? [], akses).map((b) => ({
        kode: b.kode,
        nama: b.nama,
        warna: b.warna,
        paket: b.paket,
    }))

    if (belumDitugaskan) {
        return (
            <div className='plus-root'>
                <PlusSide bidang={[]} aktif={null} onToggle={() => undefined} nav='sipd' />
                <main className='plus-main'>
                    <GerbangBelumDitugaskan />
                </main>
            </div>
        )
    }

    return (
        <div className='plus-root'>
            <PlusSide
                bidang={bidang}
                aktif={aktif}
                onToggle={onToggleBidang}
                nav='sipd'
                memuatBidang={ringkasQuery.isLoading}
                footer={footer}
            />
            <main className='plus-main'>{children}</main>
        </div>
    )
}
