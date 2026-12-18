import type { ReactNode } from 'react'
import { ExternalLink, RefreshCw } from 'lucide-react'

import { PlusShell } from '@/features/plus/plus-shell'
import { pesanErrorSipd, SIPD_WEB_PENGANGGARAN_URL } from '@/features/plus/sipd-hooks'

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
 * Shell halaman Sync SIPD arumanis+: PlusShell bersama dengan nav
 * tetap 'sipd' (sidebar, filter bidang, gerbang belum-ditugaskan).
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
    return (
        <PlusShell nav='sipd' aktif={aktif} onToggleBidang={onToggleBidang} footer={footer}>
            {children}
        </PlusShell>
    )
}
