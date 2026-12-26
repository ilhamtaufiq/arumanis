import type { ReactNode } from 'react'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

import { persen } from '../lib/format'

/** Deviasi fisik: merah bila tertinggal, hijau bila sesuai atau melebihi target. */
export function DeviasiBadge({ deviasi }: { deviasi: number }) {
    const tertinggal = deviasi < 0
    return (
        <span
            className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums',
                tertinggal ? 'bg-error-container text-on-error-container' : 'bg-success-container text-on-success-container',
            )}
        >
            {deviasi === 0 ? 'Sesuai target' : `${deviasi > 0 ? '+' : ''}${persen(deviasi)}`}
        </span>
    )
}

/**
 * Bar progres membulat dengan penanda rencana. Fisik oranye bila sesuai
 * target, merah bila tertinggal. `penanda={false}` untuk bar keuangan,
 * `gradien` untuk serapan keuangan oranye-pink.
 */
export function ProgressBar({
    fisik,
    rencana,
    tertinggal,
    penanda = true,
    gradien = false,
}: {
    fisik: number
    rencana: number
    tertinggal: boolean
    penanda?: boolean
    gradien?: boolean
}) {
    const lebar = Math.min(100, Math.max(0, fisik))
    const posisiPenanda = Math.min(100, Math.max(0, rencana))
    return (
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-secondary" aria-hidden>
            <div
                className={cn('h-full rounded-full', gradien ? 'm-bar-grad' : tertinggal ? 'bg-error' : 'bg-primary')}
                style={{ width: `${lebar}%` }}
            />
            {penanda ? (
                <div
                    className="absolute -top-0.5 -bottom-0.5 w-[3px] -translate-x-1/2 rounded-full bg-foreground"
                    style={{ left: `${posisiPenanda}%` }}
                />
            ) : null}
        </div>
    )
}

/** Baris lokasi kecil dengan ikon peta. */
export function Lokasi({ teks }: { teks: string }) {
    return (
        <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
            <span className="truncate">{teks}</span>
        </p>
    )
}

/** Judul bagian besar dengan jumlah dan tautan opsional di kanan. */
export function JudulBagian({ judul, jumlah, aksi }: { judul: string; jumlah?: number; aksi?: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
                <h2 className="m-display text-[22px] font-extrabold tracking-tight">{judul}</h2>
                {jumlah !== undefined ? (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold tabular-nums text-primary-foreground">
                        {jumlah}
                    </span>
                ) : null}
            </div>
            {aksi}
        </div>
    )
}

/** Kartu dasar mobile: putih, sudut membulat besar, bayangan lembut. */
export function Kartu({ className, children }: { className?: string; children: ReactNode }) {
    return (
        <div className={cn('rounded-[26px] bg-card p-5 text-card-foreground shadow-[0_3px_12px_rgba(20,20,20,0.06)]', className)}>
            {children}
        </div>
    )
}

/** Chip filter pil: aktif oranye penuh, tidak aktif kartu putih. */
export function ChipFilter({
    aktif,
    onClick,
    children,
}: {
    aktif: boolean
    onClick: () => void
    children: ReactNode
}) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={onClick}
            className={cn(
                'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors',
                aktif
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card text-muted-foreground shadow-[0_3px_12px_rgba(20,20,20,0.06)] active:bg-muted',
            )}
        >
            {children}
        </button>
    )
}
