import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export type ChipFilterAktif = {
    kunci: string
    label: string
    onCabut: () => void
}

/**
 * Bilah filter lengket (sticky) untuk halaman daftar arumanis+.
 * Menempel di atas area konten saat halaman digulir, tetap di dalam kartu
 * daftar (bukan menutupi sidebar/bottom-nav), dan menampilkan chip filter
 * aktif yang bisa dicabut satu per satu. State filter tetap milik pemanggil
 * (URL search params) — komponen ini hanya presentasi.
 */
export function PlusFilterBar({
    children,
    chipAktif,
    onReset,
}: {
    children: ReactNode
    chipAktif: ChipFilterAktif[]
    onReset?: () => void
}) {
    return (
        <div className='plus-filter-sticky'>
            {children}
            {chipAktif.length > 0 ? (
                <div className='plus-filter-aktif' aria-label='Filter aktif'>
                    <span className='plus-filter-aktif-label'>Filter aktif:</span>
                    {chipAktif.map((chip) => (
                        <button
                            key={chip.kunci}
                            type='button'
                            className='plus-chip-aktif'
                            onClick={chip.onCabut}
                            aria-label={`Cabut filter ${chip.label}`}
                            title={`Cabut filter ${chip.label}`}
                        >
                            {chip.label}
                            <X size={13} aria-hidden='true' />
                        </button>
                    ))}
                    {onReset ? (
                        <button type='button' className='plus-filter-reset' onClick={onReset}>
                            Reset semua
                        </button>
                    ) : null}
                </div>
            ) : null}
        </div>
    )
}
