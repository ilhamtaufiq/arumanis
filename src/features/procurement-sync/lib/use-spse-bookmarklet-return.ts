import { useCallback, useEffect, useRef, useState } from 'react'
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

type PersistedNotice = {
    notice: SpseBookmarkletNotice
    manualRequested: boolean
    savedAt: number
}

/**
 * Notice hasil balik bookmarklet disimpan di sessionStorage (per tab)
 * supaya bertahan melewati remount halaman.
 *
 * Bukti video user 2026-12-23: bookmarklet kembali ke
 * /procurement-sync?spse_diagnose=login-try,_ga_... lalu query bersih,
 * tetapi notice diagnose tidak tampil dan panduan manual tetap tertutup.
 * State notice/manual yang hanya hidup di memori komponen hilang saat
 * pembersihan query lewat navigasi router me-remount halaman, dan query
 * yang sudah bersih tidak memproses diagnose ulang.
 *
 * Yang disimpan hanya notice non-sensitif: pesan diagnose memuat nama
 * cookie terbaca (bukan nilainya), pesan gagal hanya alasan simpan.
 * Nilai session TIDAK pernah masuk storage/log/UI lewat jalur ini.
 */
export const SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY = 'arumanis:spse-bookmarklet-notice:v1'
const NOTICE_TTL_MS = 60 * 60 * 1000
const NOTICE_EVENT = 'arumanis:spse-bookmarklet-notice'

function readPersistedNotice(): PersistedNotice | null {
    try {
        const raw = sessionStorage.getItem(SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as Partial<PersistedNotice>
        const kind = parsed.notice?.kind
        if (
            (kind !== 'menyimpan' && kind !== 'tersimpan' && kind !== 'gagal' && kind !== 'diagnose') ||
            typeof parsed.notice?.message !== 'string' ||
            typeof parsed.savedAt !== 'number' ||
            Date.now() - parsed.savedAt > NOTICE_TTL_MS
        ) {
            sessionStorage.removeItem(SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY)
            return null
        }
        return {
            notice: { kind, message: parsed.notice.message },
            manualRequested: parsed.manualRequested === true,
            savedAt: parsed.savedAt,
        }
    } catch {
        return null
    }
}

function persistNotice(notice: SpseBookmarkletNotice, manualRequested: boolean) {
    try {
        const value: PersistedNotice = { notice, manualRequested, savedAt: Date.now() }
        sessionStorage.setItem(SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY, JSON.stringify(value))
    } catch {
        // Storage tidak tersedia: notice in-memory tetap ditampilkan.
    }
    // Instance hook hasil remount di tab yang sama tidak menerima event
    // `storage` bawaan, jadi beri tahu lewat event khusus.
    window.dispatchEvent(new Event(NOTICE_EVENT))
}

function clearPersistedNoticeStorage() {
    try {
        sessionStorage.removeItem(SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY)
    } catch {
        // Abaikan: tidak ada yang perlu dibersihkan.
    }
}

type UseSpseBookmarkletReturnOptions = {
    /** False menunda penanganan (mis. gerbang bidang belum lolos), tanpa menandainya selesai. */
    enabled: boolean
    /** Search dari router halaman ini. */
    routerSearch: Record<string, unknown>
    /** Session SPSE sudah terhubung; notice diagnose/gagal lama dibersihkan. */
    connected?: boolean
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
 * hanya toast yang bisa terlewat. Notice + permintaan membuka panduan
 * manual dipersist ke sessionStorage dan dipulihkan saat mount, jadi
 * remount akibat pembersihan query tidak menghapusnya.
 *
 * Query session dibersihkan segera sesudah payload tertangkap, sebelum
 * simpan async selesai, supaya nilai session tidak lama bertengger di
 * address bar. Penyelesaian async tidak diguard flag cleanup effect:
 * perubahan search (termasuk pembersihan query itu sendiri) tidak boleh
 * menelan hasil simpan, dan hasil yang selesai sesudah unmount tetap
 * dipersist + disiarkan ke instance hasil remount.
 */
export function useSpseBookmarkletReturn(options: UseSpseBookmarkletReturnOptions) {
    const [notice, setNotice] = useState<SpseBookmarkletNotice | null>(
        () => readPersistedNotice()?.notice ?? null,
    )
    const [manualRequested, setManualRequested] = useState<boolean>(
        () => readPersistedNotice()?.manualRequested ?? false,
    )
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

    const showNotice = useCallback((next: SpseBookmarkletNotice, manual: boolean) => {
        persistNotice(next, manual)
        if (mounted.current) {
            setNotice(next)
            setManualRequested(manual)
        }
    }, [])

    /** Tutup notice: hilang dari UI dan storage, tidak menghantui kunjungan berikut. */
    const dismissNotice = useCallback(() => {
        clearPersistedNoticeStorage()
        setNotice(null)
        setManualRequested(false)
    }, [])

    /**
     * Hapus salinan storage saja (mis. user menutup panduan manual);
     * notice yang sedang tampil tetap terlihat kunjungan ini.
     */
    const clearPersistedNotice = useCallback(() => {
        clearPersistedNoticeStorage()
    }, [])

    // Instance hasil remount menerima notice yang ditulis penyelesaian
    // async dari instance lama (simpan selesai sesudah unmount).
    useEffect(() => {
        const onNotice = () => {
            const persisted = readPersistedNotice()
            if (!persisted) return
            setNotice(persisted.notice)
            setManualRequested(persisted.manualRequested)
            if (persisted.notice.kind !== 'menyimpan') setImporting(false)
        }
        window.addEventListener(NOTICE_EVENT, onNotice)
        return () => window.removeEventListener(NOTICE_EVENT, onNotice)
    }, [])

    const { connected } = options
    useEffect(() => {
        if (!connected) return
        // Session sudah terhubung (mis. tempel manual berhasil): salinan
        // storage tidak boleh memulihkan notice lama kunjungan berikut,
        // dan notice diagnose/gagal yang tampil ikut dibersihkan.
        clearPersistedNoticeStorage()
        setNotice((prev) =>
            prev && (prev.kind === 'diagnose' || prev.kind === 'gagal') ? null : prev,
        )
        setManualRequested(false)
    }, [connected])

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
        // Notice dipersist sebelum/sesudahnya tetap bertahan bila
        // navigasi pembersihan ini me-remount halaman.
        clearQuery()

        if (result.kind === 'diagnose') {
            const message = spseDiagnoseMessage(result.visibleCookies)
            showNotice({ kind: 'diagnose', message }, true)
            openManual()
            toast.warning(message, { duration: 10000 })
            return
        }

        const { input } = result.payload
        if (mounted.current) setImporting(true)
        showNotice(
            { kind: 'menyimpan', message: 'Menyimpan session dari bookmarklet…' },
            false,
        )

        void (async () => {
            try {
                await saveSession(input)
                showNotice(
                    {
                        kind: 'tersimpan',
                        message: 'Session SPSE dari bookmarklet tersimpan.',
                    },
                    false,
                )
            } catch (error) {
                const reason = formatError(error)
                // Input manual hanya terisi bila instance ini masih hidup;
                // sesudah remount nilai session sengaja tidak dipersist,
                // jadi pesannya meminta tempel ulang.
                const message = mounted.current
                    ? `Gagal simpan session dari bookmarklet: ${reason} Nilai session sudah diisikan ke cadangan manual di bawah — periksa lalu simpan manual.`
                    : `Gagal simpan session dari bookmarklet: ${reason} Buka cadangan manual di bawah lalu tempel ulang nilai SPSE_SESSION via DevTools.`
                showNotice({ kind: 'gagal', message }, true)
                if (mounted.current) {
                    openManual(normalizeSpseSessionValueInput(input))
                    toast.error(reason)
                }
            } finally {
                if (mounted.current) setImporting(false)
            }
        })()
        // result/resultKey adalah identitas payload; callback dibaca dari ref
        // agar perubahan search tidak membatalkan penyelesaian async.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, resultKey])

    return { notice, importing, manualRequested, dismissNotice, clearPersistedNotice }
}
