import type { ReactNode } from 'react'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

import { persen } from '../lib/format'

export { persen }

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
 * Bar progres dengan penanda rencana. Fisik merah bila tertinggal, hijau bila sesuai, dan primer bila belum dinilai.
 */
export function ProgressBar({ fisik, rencana, tertinggal }: { fisik: number; rencana: number; tertinggal: boolean }) {
    const lebar = Math.min(100, Math.max(0, fisik))
    const penanda = Math.min(100, Math.max(0, rencana))
    return (
        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-secondary" aria-hidden>
            <div
                className={cn('h-full rounded-full', tertinggal ? 'bg-error' : 'bg-success')}
                style={{ width: `${lebar}%` }}
            />
            <div className="absolute -top-0.5 -bottom-0.5 w-0.5 rounded-full bg-foreground" style={{ left: `${penanda}%` }} />
        </div>
    )
}

/** Baris lokasi kecil dengan ikon peta. */
export function Lokasi({ teks }: { teks: string }) {
    return (
        <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{teks}</span>
        </p>
    )
}

/** Judul bagian dengan jumlah dan tautan opsional di kanan. */
export function JudulBagian({ judul, jumlah, aksi }: { judul: string; jumlah?: number; aksi?: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
                <h2 className="m-display text-lg font-bold">{judul}</h2>
                {jumlah !== undefined ? (
                    <span className="rounded-full bg-error-container px-2 py-0.5 text-xs font-bold tabular-nums text-on-error-container">
                        {jumlah}
                    </span>
                ) : null}
            </div>
            {aksi}
        </div>
    )
}

/** Kartu dasar mobile: latar kartu, garis tipis, sudut membulat. */
export function Kartu({ className, children }: { className?: string; children: ReactNode }) {
    return <div className={cn('rounded-xl border border-border bg-card p-4 text-card-foreground', className)}>{children}</div>
}
