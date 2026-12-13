import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

import { angka, persen } from '@/features/plus/format'

/** Bar persen ringkas untuk sel tabel (fisik/keuangan), warna mengikuti capaian. */
export function BarPersen({
    nilai,
    label,
    varian = 'fisik',
}: {
    nilai: number | null | undefined
    label: string
    varian?: 'fisik' | 'keuangan'
}) {
    const v = Number(nilai ?? 0)
    const lebar = Math.min(100, Math.max(0, v))
    return (
        <span className='plus-bar-persen' title={`${label}: ${persen(v, 1)}`}>
            <span className='plus-bar-persen-rel' aria-hidden='true'>
                <i
                    className={varian === 'keuangan' ? 'plus-bar-keuangan' : undefined}
                    style={{ width: `${lebar}%` }}
                />
            </span>
            <b>{persen(v, 1)}</b>
        </span>
    )
}

/** Kotak pencarian daftar plus; commit ke URL setelah jeda ketik. */
export function CariPlus({
    nilai,
    onCommit,
    label,
    placeholder,
}: {
    nilai: string
    onCommit: (q: string) => void
    label: string
    placeholder: string
}) {
    const [lokal, setLokal] = useState(nilai)
    useEffect(() => setLokal(nilai), [nilai])
    useEffect(() => {
        if (lokal === nilai) return
        const t = window.setTimeout(() => onCommit(lokal.trim()), 400)
        return () => window.clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lokal])
    return (
        <label className='plus-search'>
            <Search size={15} aria-hidden='true' />
            <span className='plus-sr-only'>{label}</span>
            <input
                type='search'
                value={lokal}
                placeholder={placeholder}
                onChange={(e) => setLokal(e.target.value)}
            />
            {lokal ? (
                <button
                    type='button'
                    className='plus-search-clear'
                    aria-label='Bersihkan pencarian'
                    onClick={() => {
                        setLokal('')
                        onCommit('')
                    }}
                >
                    <X size={14} aria-hidden='true' />
                </button>
            ) : null}
        </label>
    )
}

/** Pager daftar plus (paginasi klien di atas daftar lingkup bidang). */
export function PagerPlus({
    halaman,
    totalHalaman,
    dari,
    sampai,
    total,
    satuan,
    onHalaman,
}: {
    halaman: number
    totalHalaman: number
    dari: number
    sampai: number
    total: number
    satuan: string
    onHalaman: (page: number) => void
}) {
    if (totalHalaman <= 1) return null
    return (
        <div className='plus-pager'>
            <span aria-live='polite'>
                Menampilkan {angka(dari)}–{angka(sampai)} dari {angka(total)} {satuan} · halaman{' '}
                {angka(halaman)} dari {angka(totalHalaman)}
            </span>
            <span className='plus-pager-aksi'>
                <button
                    type='button'
                    className='plus-btn plus-btn-kecil'
                    disabled={halaman <= 1}
                    onClick={() => onHalaman(halaman - 1)}
                >
                    <ChevronLeft size={15} aria-hidden='true' /> Sebelumnya
                </button>
                <button
                    type='button'
                    className='plus-btn plus-btn-kecil'
                    disabled={halaman >= totalHalaman}
                    onClick={() => onHalaman(halaman + 1)}
                >
                    Berikutnya <ChevronRight size={15} aria-hidden='true' />
                </button>
            </span>
        </div>
    )
}
