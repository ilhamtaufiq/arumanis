import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { saringBidangDiizinkan } from '@/lib/user-bidang'
import { getPlusRingkasan } from '@/features/plus/api'
import { PlusSide } from '@/features/plus/PlusSide'
import type { SideNav } from '@/features/plus/plus-nav'
import { GerbangBelumDitugaskan } from '@/features/plus/akses-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import '@/features/plus/plus.css'

/**
 * Shell bersama halaman arumanis+: sidebar seksi + filter bidang (daftar
 * bidang dari ringkasan, tersaring lingkup user) + gerbang
 * belum-ditugaskan. Halaman lama (ringkasan/daftar/SIPD) masih memakai
 * shell masing-masing; halaman baru memakai ini agar fondasinya satu.
 *
 * `tanpaGerbang` untuk halaman yang penolakannya bukan soal penugasan
 * bidang (mis. khusus admin): halaman itu menampilkan penolakannya
 * sendiri, termasuk untuk user belum ditugaskan.
 */
export function PlusShell({
    nav,
    aktif,
    onToggleBidang,
    footer,
    tanpaGerbang = false,
    children,
}: {
    nav: SideNav
    aktif: string | null
    onToggleBidang: (kode: string) => void
    footer?: ReactNode
    tanpaGerbang?: boolean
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

    if (belumDitugaskan && !tanpaGerbang) {
        return (
            <div className='plus-root'>
                <PlusSide bidang={[]} aktif={null} onToggle={() => undefined} nav={nav} />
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
                nav={nav}
                memuatBidang={ringkasQuery.isLoading && !belumDitugaskan}
                footer={footer}
            />
            <main className='plus-main'>{children}</main>
        </div>
    )
}
