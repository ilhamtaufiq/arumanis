import { useEffect } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react'

export interface FotoPreview {
    url: string
    keterangan?: string | null
    sub?: string | null
}

/**
 * Pratinjau foto layar penuh untuk arumanis+: klik thumbnail membuka
 * overlay ini, bisa geser foto sebelumnya/berikutnya (tombol atau panah
 * keyboard), Esc atau klik latar menutup, dan ada tautan buka asli.
 */
export function PlusPreviewFoto({
    foto,
    indeks,
    onIndeks,
    onTutup,
}: {
    foto: FotoPreview[]
    indeks: number | null
    onIndeks: (i: number) => void
    onTutup: () => void
}) {
    const aktif = indeks !== null && indeks >= 0 && indeks < foto.length ? foto[indeks] : null

    useEffect(() => {
        if (!aktif || indeks === null) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onTutup()
            if (e.key === 'ArrowRight' && indeks < foto.length - 1) onIndeks(indeks + 1)
            if (e.key === 'ArrowLeft' && indeks > 0) onIndeks(indeks - 1)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [aktif, foto.length, indeks, onIndeks, onTutup])

    if (!aktif || indeks === null) return null

    return (
        <div
            className='plus-preview-foto'
            role='dialog'
            aria-modal='true'
            aria-label={aktif.keterangan ?? 'Pratinjau foto'}
            onClick={onTutup}
        >
            <figure onClick={(e) => e.stopPropagation()}>
                <img src={aktif.url} alt={aktif.keterangan ?? 'Foto dokumentasi'} />
                <figcaption>
                    <span>
                        <b>{aktif.keterangan ?? 'Foto dokumentasi'}</b>
                        {aktif.sub ? <small>{aktif.sub}</small> : null}
                    </span>
                    <span className='plus-preview-aksi'>
                        <small>
                            {indeks + 1} / {foto.length}
                        </small>
                        <a href={aktif.url} target='_blank' rel='noreferrer' title='Buka foto asli'>
                            <ExternalLink size={16} aria-hidden='true' />
                        </a>
                        <button type='button' onClick={onTutup} title='Tutup' aria-label='Tutup pratinjau'>
                            <X size={18} aria-hidden='true' />
                        </button>
                    </span>
                </figcaption>
            </figure>
            {indeks > 0 ? (
                <button
                    type='button'
                    className='plus-preview-nav kiri'
                    onClick={(e) => {
                        e.stopPropagation()
                        onIndeks(indeks - 1)
                    }}
                    aria-label='Foto sebelumnya'
                >
                    <ChevronLeft size={22} aria-hidden='true' />
                </button>
            ) : null}
            {indeks < foto.length - 1 ? (
                <button
                    type='button'
                    className='plus-preview-nav kanan'
                    onClick={(e) => {
                        e.stopPropagation()
                        onIndeks(indeks + 1)
                    }}
                    aria-label='Foto berikutnya'
                >
                    <ChevronRight size={22} aria-hidden='true' />
                </button>
            ) : null}
        </div>
    )
}
