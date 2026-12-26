import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, ShieldCheck, X } from 'lucide-react'
import {
    SKALA_DOUBLE_TAP,
    arahSwipe,
    batasiGeser,
    batasiIndeks,
    batasiSkala,
    indeksBerikutnya,
    indeksSebelumnya,
    skalaDariPinch,
} from '../lib/viewer-foto'

export interface FotoViewerItem {
    id: number
    /** URL foto ukuran penuh. */
    url: string
    label: string
    tanggal?: string | null
    terverifikasi?: boolean
    koordinat?: string | null
}

type Titik = { x: number; y: number }

/**
 * Viewer foto layar penuh untuk /m: ketuk foto di grid membuka overlay
 * hitam di atas navigasi bawah. Geser kiri/kanan atau tombol
 * sebelum/sesudah untuk pindah foto, ketuk dua kali atau cubit
 * (pinch) untuk zoom, geser untuk pan saat zoom (swipe antar foto
 * nonaktif selama zoom). Tombol X, Esc, klik latar, dan tombol
 * kembali Android/browser menutup viewer lebih dulu: saat dibuka
 * satu entri riwayat ditambahkan, jadi back memunculkan popstate
 * yang menutup viewer tanpa keluar halaman (ShellNative meneruskan
 * tombol kembali Android ke history.back()).
 *
 * Berbeda dari PlusPreviewFoto di arumanis+ (klik latar, panah
 * keyboard, tanpa gestur sentuh), viewer ini khusus sentuh mobile,
 * jadi tidak memakai ulang komponen itu.
 */
export function FotoViewer({
    foto,
    indeks,
    onIndeks,
    onTutup,
}: {
    foto: FotoViewerItem[]
    indeks: number | null
    onIndeks: (i: number) => void
    onTutup: () => void
}) {
    const terbuka = indeks !== null && foto.length > 0
    const aktifIndeks = terbuka ? batasiIndeks(indeks, foto.length) : 0
    const aktif = terbuka ? foto[aktifIndeks] : null

    const [skala, setSkala] = useState(1)
    const [geser, setGeser] = useState<Titik>({ x: 0, y: 0 })
    /** Geseran swipe yang sedang berjalan (skala 1), untuk umpan balik visual. */
    const [seretX, setSeretX] = useState(0)

    const panggungRef = useRef<HTMLDivElement | null>(null)
    const penunjukRef = useRef(new Map<number, Titik>())
    const awalRef = useRef<{
        titik: Titik
        geser: Titik
        skala: number
        jarakPinch: number
        waktu: number
        bergerak: boolean
    } | null>(null)
    const ketukTerakhirRef = useRef<{ waktu: number; titik: Titik } | null>(null)
    const sudahTutupRef = useRef(false)

    const resetZoom = useCallback(() => {
        setSkala(1)
        setGeser({ x: 0, y: 0 })
        setSeretX(0)
    }, [])

    // Pindah foto selalu mulai dari skala normal.
    useEffect(() => {
        resetZoom()
    }, [aktifIndeks, resetZoom])

    const tutup = useCallback(() => {
        if (sudahTutupRef.current) return
        sudahTutupRef.current = true
        // Entri riwayat viewer masih di atas: mundur satu langkah,
        // popstate di bawah yang benar-benar menutup viewer.
        if ((window.history.state as { arumanisFotoViewer?: boolean } | null)?.arumanisFotoViewer) {
            window.history.back()
        } else {
            onTutup()
        }
    }, [onTutup])

    useEffect(() => {
        if (!terbuka) return
        sudahTutupRef.current = false
        window.history.pushState({ arumanisFotoViewer: true }, '')
        const onPop = () => {
            sudahTutupRef.current = true
            onTutup()
        }
        window.addEventListener('popstate', onPop)
        const overflowAwal = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => {
            window.removeEventListener('popstate', onPop)
            document.body.style.overflow = overflowAwal
        }
        // Hanya saat viewer dibuka/ditutup, bukan tiap pindah foto.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [terbuka])

    useEffect(() => {
        if (!terbuka) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') tutup()
            if (e.key === 'ArrowRight') onIndeks(indeksBerikutnya(aktifIndeks, foto.length))
            if (e.key === 'ArrowLeft') onIndeks(indeksSebelumnya(aktifIndeks, foto.length))
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [terbuka, aktifIndeks, foto.length, onIndeks, tutup])

    if (!aktif || indeks === null) return null

    const ukuranPanggung = () => {
        const el = panggungRef.current
        return { lebar: el?.clientWidth ?? window.innerWidth, tinggi: el?.clientHeight ?? window.innerHeight }
    }

    const jarakDuaJari = () => {
        const [a, b] = [...penunjukRef.current.values()]
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
    }

    const onPointerDown = (e: React.PointerEvent) => {
        ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
        penunjukRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        awalRef.current = {
            titik: { x: e.clientX, y: e.clientY },
            geser,
            skala,
            jarakPinch: jarakDuaJari(),
            waktu: Date.now(),
            bergerak: false,
        }
    }

    const onPointerMove = (e: React.PointerEvent) => {
        if (!penunjukRef.current.has(e.pointerId) || !awalRef.current) return
        penunjukRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const awal = awalRef.current

        if (penunjukRef.current.size >= 2) {
            // Pinch: skala mengikuti rasio jarak dua jari.
            awal.bergerak = true
            const skalaBaru = skalaDariPinch(awal.skala, awal.jarakPinch, jarakDuaJari())
            setSkala(skalaBaru)
            const { lebar, tinggi } = ukuranPanggung()
            setGeser((g) => batasiGeser(g, skalaBaru, lebar, tinggi))
            return
        }

        const dx = e.clientX - awal.titik.x
        const dy = e.clientY - awal.titik.y
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) awal.bergerak = true

        if (skala > 1) {
            // Zoom aktif: geser = pan, swipe antar foto nonaktif.
            const { lebar, tinggi } = ukuranPanggung()
            setGeser(batasiGeser({ x: awal.geser.x + dx, y: awal.geser.y + dy }, skala, lebar, tinggi))
        } else {
            setSeretX(dx)
        }
    }

    const onPointerUp = (e: React.PointerEvent) => {
        const awal = awalRef.current
        penunjukRef.current.delete(e.pointerId)
        if (penunjukRef.current.size > 0) {
            // Satu jari pinch terangkat: mulai ulang acuan dari jari tersisa.
            const [sisa] = [...penunjukRef.current.values()]
            if (sisa) {
                awalRef.current = { titik: sisa, geser, skala, jarakPinch: 0, waktu: Date.now(), bergerak: true }
            }
            if (skala <= 1) resetZoom()
            return
        }
        awalRef.current = null
        if (!awal) return

        const dx = e.clientX - awal.titik.x
        const dy = e.clientY - awal.titik.y

        if (!awal.bergerak && Date.now() - awal.waktu < 300) {
            // Ketukan singkat: cek ketuk dua kali untuk zoom.
            const kini = Date.now()
            const terakhir = ketukTerakhirRef.current
            if (
                terakhir &&
                kini - terakhir.waktu < 320 &&
                Math.hypot(e.clientX - terakhir.titik.x, e.clientY - terakhir.titik.y) < 48
            ) {
                ketukTerakhirRef.current = null
                if (skala > 1) resetZoom()
                else setSkala(SKALA_DOUBLE_TAP)
            } else {
                ketukTerakhirRef.current = { waktu: kini, titik: { x: e.clientX, y: e.clientY } }
            }
            setSeretX(0)
            return
        }

        if (skala <= 1) {
            const arah = arahSwipe(dx, dy)
            setSeretX(0)
            if (arah === 1) onIndeks(indeksBerikutnya(aktifIndeks, foto.length))
            else if (arah === -1) onIndeks(indeksSebelumnya(aktifIndeks, foto.length))
        }
    }

    const onPointerCancel = (e: React.PointerEvent) => {
        penunjukRef.current.delete(e.pointerId)
        if (penunjukRef.current.size === 0) {
            awalRef.current = null
            setSeretX(0)
            if (skala <= 1) resetZoom()
        }
    }

    const transform =
        skala > 1
            ? `translate(${geser.x}px, ${geser.y}px) scale(${batasiSkala(skala)})`
            : `translateX(${seretX}px)`

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Foto ${aktif.label}, ${aktifIndeks + 1} dari ${foto.length}`}
            className="fixed inset-0 z-[100] flex flex-col bg-black text-white"
        >
            <div
                className="flex items-center justify-between gap-3 px-4 pb-2"
                style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
            >
                <span className="text-sm font-bold tabular-nums" aria-live="polite">
                    {aktifIndeks + 1} / {foto.length}
                </span>
                <button
                    type="button"
                    onClick={tutup}
                    aria-label="Tutup viewer foto"
                    className="grid h-11 w-11 place-items-center rounded-full bg-white/10 active:bg-white/20"
                >
                    <X className="h-6 w-6" aria-hidden />
                </button>
            </div>

            <div
                ref={panggungRef}
                className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
            >
                <img
                    key={aktif.id}
                    src={aktif.url}
                    alt={aktif.label}
                    draggable={false}
                    className="h-full w-full object-contain"
                    style={{ transform, transition: penunjukRef.current.size > 0 ? 'none' : 'transform 160ms ease-out' }}
                />
                {aktifIndeks > 0 ? (
                    <button
                        type="button"
                        aria-label="Foto sebelumnya"
                        onClick={() => onIndeks(indeksSebelumnya(aktifIndeks, foto.length))}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 active:bg-white/20"
                    >
                        <ChevronLeft className="h-6 w-6" aria-hidden />
                    </button>
                ) : null}
                {aktifIndeks < foto.length - 1 ? (
                    <button
                        type="button"
                        aria-label="Foto berikutnya"
                        onClick={() => onIndeks(indeksBerikutnya(aktifIndeks, foto.length))}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 active:bg-white/20"
                    >
                        <ChevronRight className="h-6 w-6" aria-hidden />
                    </button>
                ) : null}
            </div>

            <figcaption
                className="flex flex-col gap-1 px-4 pt-2"
                style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
            >
                <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">{aktif.label}</span>
                    {aktif.terverifikasi ? (
                        <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                            <ShieldCheck className="h-3 w-3" aria-hidden /> Terverifikasi
                        </span>
                    ) : null}
                </span>
                <span className="text-xs text-white/70">
                    {[`Foto ${aktif.id}`, aktif.tanggal, aktif.koordinat].filter(Boolean).join(' · ')}
                </span>
            </figcaption>
        </div>,
        document.body,
    )
}
