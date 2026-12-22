import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
    normalizeSpseSessionValueInput,
    readSpseBookmarkletReturnWithFallback,
    spseDiagnoseMessage,
} from './spse-session'

export type SpseBookmarkletNotice = {
    kind: 'menyimpan' | 'tersimpan' | 'gagal' | 'diagnose'
    message: string
}

type UseSpseBookmarkletReturnOptions = {
    /** False menunda penanganan (mis. gerbang bidang belum lolos), tanpa menandainya selesai. */
    enabled: boolean
    /** Search dari router halaman ini. */
    routerSearch: Record<string, unknown>
    /** Simpan session; melempar error bila gagal. Toast sukses urusan pemanggil. */
    saveSession: (input: string) => Promise<void>
    /** Bersihkan parameter bookmarklet dari URL, parameter lain dipertahankan. */
    clearQuery: () => void
    /** Buka panduan tempel manual; input terisi bila payload session gagal disimpan. */
    openManual: (input?: string) => void
    /** Ubah error simpan menjadi pesan yang aman ditampilkan. */
    formatError: (error: unknown) => string
}

/**
 * Tangani kembalinya bookmarklet session SPSE di halaman klasik dan plus.
 *
 * Aturan utamanya: tidak pernah diam. Setiap hasil balik bookmarklet
 * menghasilkan pemberitahuan inline persisten (menyimpan / tersimpan /
 * gagal + alasan / diagnose HttpOnly + panduan manual terbuka), bukan
 * hanya toast yang bisa terlewat.
 *
 * Query session dibersihkan segera sesudah payload tertangkap, sebelum
 * simpan async selesai, supaya nilai session tidak lama bertengger di
 * address bar. Penyelesaian async tidak diguard flag cleanup effect:
 * perubahan search (termasuk pembersihan query itu sendiri) tidak boleh
 * menelan hasil simpan. Hanya unmount sungguhan yang menghentikan
 * pembaruan UI, agar user yang sudah pindah halaman tidak ditarik balik.
 */
export function useSpseBookmarkletReturn(options: UseSpseBookmarkletReturnOptions) {
    const [notice, setNotice] = useState<SpseBookmarkletNotice | null>(null)
    const [importing, setImporting] = useState(false)
    const processedKeys = useRef<Set<string>>(new Set())
    const mounted = useRef(true)
    const optionsRef = useRef(options)
    optionsRef.current = options

    useEffect(() => {
        mounted.current = true
        return () => {
            mounted.current = false
        }
    }, [])

    const result = readSpseBookmarkletReturnWithFallback(
        options.routerSearch,
        typeof window !== 'undefined' ? window.location.search : null,
    )
    const resultKey = result?.key ?? null
    const { enabled } = options

    useEffect(() => {
        if (!enabled || !result || !resultKey) return
        if (processedKeys.current.has(resultKey)) return
        processedKeys.current.add(resultKey)

        const { saveSession, clearQuery, openManual, formatError } = optionsRef.current

        // Payload sudah tertangkap di closure; bersihkan URL sekarang juga.
        clearQuery()

        if (result.kind === 'diagnose') {
            const message = spseDiagnoseMessage(result.visibleCookies)
            setNotice({ kind: 'diagnose', message })
            openManual()
            toast.warning(message, { duration: 10000 })
            return
        }

        const { input } = result.payload
        setImporting(true)
        setNotice({ kind: 'menyimpan', message: 'Menyimpan session dari bookmarklet…' })

        void (async () => {
            try {
                await saveSession(input)
                if (!mounted.current) return
                setNotice({
                    kind: 'tersimpan',
                    message: 'Session SPSE dari bookmarklet tersimpan.',
                })
            } catch (error) {
                if (!mounted.current) return
                const reason = formatError(error)
                setNotice({
                    kind: 'gagal',
                    message: `Gagal simpan session dari bookmarklet: ${reason} Nilai session sudah diisikan ke cadangan manual di bawah — periksa lalu simpan manual.`,
                })
                openManual(normalizeSpseSessionValueInput(input))
                toast.error(reason)
            } finally {
                if (mounted.current) setImporting(false)
            }
        })()
        // result/resultKey adalah identitas payload; callback dibaca dari ref
        // agar perubahan search tidak membatalkan penyelesaian async.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, resultKey])

    return { notice, importing }
}
