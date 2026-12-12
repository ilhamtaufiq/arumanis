import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type MouseEvent,
} from 'react'
import { useNavigate } from '@tanstack/react-router'
import { BookmarkPlus, Copy, FileDown, Link2, RefreshCw, Unplug } from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import {
    applySpseStaging,
    fetchSpseStaging,
    fetchSpseStatus,
    fetchSpseSyncRuns,
    promoteSpseStagingDraft,
    revokeSpseSession,
    saveSpseSession,
    triggerSpseSync,
} from '@/features/procurement-sync/api'
import { SpseDocumentImportDialog } from '@/features/procurement-sync/components/SpseDocumentImportDialog'
import { SpseManualMapDialog } from '@/features/procurement-sync/components/SpseManualMapDialog'
import { SpseStagingDetailDialog } from '@/features/procurement-sync/components/SpseStagingDetailDialog'
import {
    buildSpseBookmarkletHref,
    buildSpseCookieHeader,
    normalizeSpseSessionValueInput,
    readSpseSessionFromSearchParams,
    resolveSpseReturnUrl,
    SPSE_BOOKMARKLET_TITLE,
} from '@/features/procurement-sync/lib/spse-session'
import type {
    ProcurementStagingPaket,
    ProcurementSyncRun,
    SpseSessionStatus,
} from '@/features/procurement-sync/types'
import { BadgeSeluruhBidang } from '@/features/plus/PlusSide'
import { PlusShell } from '@/features/plus/plus-shell'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, labelBidangPenuh, useJudulPlus } from '@/features/plus/format'
import { CariPlus, PagerPlus } from '@/features/plus/paket-shared'
import { PenolakanAdminPlus } from '@/features/plus/lapangan-shared'
import { usePeranPlus } from '@/features/plus/lapangan-hooks'

export type PlusSpseSearch = {
    bidang?: string
    q?: string
    match?: string
    page?: number
    /** Nilai SPSE_SESSION dari bookmarklet. */
    spse_session?: string
    spse_cookie?: string
    spse_diagnose?: string
}

const SPSE_URL = 'https://spse.inaproc.id/cianjurkab'
const STAGING_PER_PAGE = 20

function ChipMatch({ status }: { status: string }) {
    if (status === 'unmatched') return <span className='plus-chip warn'>Belum cocok</span>
    if (status === 'manual_map') return <span className='plus-chip muted'>Manual</span>
    if (status === 'promoted_draft') return <span className='plus-chip muted'>Draft</span>
    return <span className='plus-chip ok'>Cocok</span>
}

/**
 * Sync SPSE di arumanis+ (klasik /procurement-sync) — khusus admin.
 *
 * Alasan admin-only: sync ini global dan tidak bisa disaring per bidang
 * dari frontend. Session SPSE dipakai bersama, tombol sync menarik seluruh
 * paket PPK (semua bidang), baris staging tidak membawa bidang (paket
 * belum cocok bahkan belum punya pekerjaan), Apply menulis kode_paket ke
 * kontrak yang cocok, dan Promote Draft membuat draft pekerjaan+kontrak
 * baru. User satu bidang tidak boleh men-sync/meng-apply data bidang lain,
 * jadi di plus halaman ini hanya untuk admin (menu tersembunyi + route
 * menolak + tidak memanggil API SPSE untuk non-admin), bertanda
 * "Seluruh bidang". Bookmarklet versi plus kembali ke /plus/spse.
 */
export function PlusSpse({ search }: { search: PlusSpseSearch }) {
    useJudulPlus('arumanis+ — Sync SPSE')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const { isAdmin } = usePeranPlus()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const match = search.match ?? ''
    const page = search.page && search.page > 0 ? search.page : 1

    const [status, setStatus] = useState<SpseSessionStatus | null>(null)
    const [statusGagal, setStatusGagal] = useState<string | null>(null)
    const [sessionValue, setSessionValue] = useState('')
    const [staging, setStaging] = useState<ProcurementStagingPaket[]>([])
    const [selected, setSelected] = useState<Set<number>>(new Set())
    const [syncRuns, setSyncRuns] = useState<ProcurementSyncRun[]>([])
    const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
    const [loading, setLoading] = useState(false)
    const [syncing, setSyncing] = useState(false)
    const [importingSession, setImportingSession] = useState(false)
    const [manualOpen, setManualOpen] = useState(false)
    const [importRow, setImportRow] = useState<ProcurementStagingPaket | null>(null)
    const [importOpen, setImportOpen] = useState(false)
    const [mapRow, setMapRow] = useState<ProcurementStagingPaket | null>(null)
    const [mapOpen, setMapOpen] = useState(false)
    const [detailRow, setDetailRow] = useState<ProcurementStagingPaket | null>(null)
    const [detailOpen, setDetailOpen] = useState(false)
    const lastImportedKey = useRef<string | null>(null)

    const connected = Boolean(status?.connected && status?.is_active)

    const ubah = (patch: Partial<PlusSpseSearch>) => {
        const berikut: PlusSpseSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/spse', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/spse',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const bookmarkletHref = useMemo(() => {
        if (typeof window === 'undefined') return '#'
        return buildSpseBookmarkletHref(resolveSpseReturnUrl(window.location.origin, '/plus/spse'))
    }, [])

    // React 19 memblokir href="javascript:..." — set atribut langsung ke DOM
    // agar bookmark hasil seret benar-benar bekerja (sama seperti klasik).
    const bookmarkletRef = useCallback(
        (el: HTMLAnchorElement | null) => {
            if (el && bookmarkletHref !== '#') el.setAttribute('href', bookmarkletHref)
        },
        [bookmarkletHref],
    )

    const loadStatus = useCallback(async () => {
        try {
            setStatus(await fetchSpseStatus())
            setStatusGagal(null)
        } catch (e) {
            setStatusGagal(getApiErrorMessage(e, 'Gagal cek status SPSE'))
        }
    }, [])

    const clearSessionQuery = useCallback(() => {
        void navigate({
            to: '/plus/spse',
            search: { bidang: search.bidang },
            replace: true,
        })
    }, [navigate, search.bidang])

    const persistSession = useCallback(
        async (rawInput: string, successMessage: string) => {
            const cookieHeader = buildSpseCookieHeader(rawInput)
            if (!cookieHeader) throw new Error('Nilai SPSE_SESSION kosong.')
            await saveSpseSession({ cookie_header: cookieHeader, lpse_slug: 'cianjurkab' })
            toast.success(successMessage)
            setSessionValue('')
            await loadStatus()
        },
        [loadStatus],
    )

    const loadStaging = useCallback(
        async (pageOverride?: number) => {
            setLoading(true)
            try {
                const res = await fetchSpseStaging({
                    search: q.trim() || undefined,
                    match_status: match || undefined,
                    tahun: tahunAnggaran || undefined,
                    page: pageOverride ?? page,
                    per_page: STAGING_PER_PAGE,
                })
                setStaging(res.data)
                setPagination({
                    current_page: res.current_page,
                    last_page: res.last_page,
                    total: res.total,
                })
                setSelected(new Set())
            } catch (e) {
                toast.error(getApiErrorMessage(e, 'Gagal memuat staging'))
            } finally {
                setLoading(false)
            }
        },
        [q, match, tahunAnggaran, page],
    )

    const loadSyncRuns = useCallback(async () => {
        try {
            setSyncRuns((await fetchSpseSyncRuns()).data)
        } catch {
            // Riwayat sync opsional — tabel staging tetap utama.
        }
    }, [])

    useEffect(() => {
        if (isAdmin) void loadStatus()
    }, [isAdmin, loadStatus])

    useEffect(() => {
        if (isAdmin && connected) {
            void loadStaging()
            void loadSyncRuns()
        }
    }, [isAdmin, connected, loadStaging, loadSyncRuns])

    // Auto-import session dari bookmarklet (?spse_session= / ?spse_cookie=).
    useEffect(() => {
        if (!isAdmin) return
        const payload = readSpseSessionFromSearchParams({
            spse_session: search.spse_session,
            spse_cookie: search.spse_cookie,
            spse_diagnose: search.spse_diagnose,
        })
        if (!payload) return
        const importKey = `${payload.source}:${payload.input}`
        if (lastImportedKey.current === importKey) return
        lastImportedKey.current = importKey
        let cancelled = false
        void (async () => {
            setImportingSession(true)
            try {
                await persistSession(payload.input, 'Session SPSE dari bookmarklet tersimpan')
                if (!cancelled) clearSessionQuery()
            } catch (e) {
                if (!cancelled) {
                    toast.error(getApiErrorMessage(e, 'Gagal simpan session dari bookmarklet'))
                    clearSessionQuery()
                    setManualOpen(true)
                    setSessionValue(normalizeSpseSessionValueInput(payload.input))
                }
            } finally {
                if (!cancelled) setImportingSession(false)
            }
        })()
        return () => {
            cancelled = true
        }
    }, [isAdmin, search, persistSession, clearSessionQuery])

    // Bookmarklet fallback: SPSE_SESSION tak terbaca dari JS (HttpOnly).
    useEffect(() => {
        if (!isAdmin) return
        const flag = search.spse_diagnose
        if (flag === undefined) return
        if (lastImportedKey.current === `diagnose:${flag}`) return
        lastImportedKey.current = `diagnose:${flag}`
        const visible = flag
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        toast.warning(
            visible.length > 0
                ? `SPSE_SESSION tak terbaca JS; cookie terbaca: ${visible.join(', ')}. Kemungkinan SPSE_SESSION HttpOnly — salin manual via DevTools.`
                : 'SPSE_SESSION tak terbaca JS sama sekali (kemungkinan HttpOnly) — salin manual via DevTools.',
            { duration: 10000 },
        )
        setManualOpen(true)
        clearSessionQuery()
    }, [isAdmin, search.spse_diagnose, clearSessionQuery])

    const matchedIds = useMemo(
        () => staging.filter((row) => row.match_status !== 'unmatched').map((r) => r.id),
        [staging],
    )
    const unmatchedIds = useMemo(
        () => staging.filter((row) => row.match_status === 'unmatched').map((r) => r.id),
        [staging],
    )

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    if (!isAdmin) {
        return (
            <PlusShell nav='spse' aktif={aktif} onToggleBidang={pilihBidang} tanpaGerbang>
                <header className='plus-hero plus-hero-ringkas'>
                    <div>
                        <h1>Sync SPSE</h1>
                        <p>Login manual di SPSE (CAPTCHA), simpan session, lalu tarik daftar paket PPK ke Arumanis.</p>
                    </div>
                </header>
                <PenolakanAdminPlus
                    judul='Sync SPSE khusus admin'
                    alasan='Sync SPSE menarik seluruh paket PPK semua bidang dengan session bersama, dan baris staging-nya tidak membawa bidang — jadi tidak bisa dibatasi ke satu bidang dari arumanis+. Halaman ini hanya untuk admin agar user satu bidang tidak men-sync atau meng-apply data bidang lain.'
                />
            </PlusShell>
        )
    }

    const handleConnect = async () => {
        if (!sessionValue.trim()) {
            toast.error('Tempel nilai cookie SPSE_SESSION, atau gunakan bookmarklet.')
            return
        }
        try {
            await persistSession(sessionValue, 'Session SPSE tersimpan')
        } catch (e) {
            toast.error(getApiErrorMessage(e, 'Gagal simpan session'))
        }
    }

    const handleCopyBookmarklet = async () => {
        try {
            await navigator.clipboard.writeText(bookmarkletHref)
            toast.success('Bookmarklet disalin. Buat bookmark baru dan tempel ke URL-nya.')
        } catch {
            toast.error('Gagal menyalin. Seret tautan ke bookmark bar secara manual.')
        }
    }

    const handleBookmarkletClick = (e: MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault()
        toast.message('Seret tautan ini ke bookmark bar browser — jangan diklik di sini.', {
            description: 'Lalu buka SPSE (login), klik bookmark "Kirim Session → Arumanis".',
        })
    }

    const handleDisconnect = async () => {
        try {
            await revokeSpseSession()
            toast.success('Session SPSE dihapus')
            setStaging([])
            await loadStatus()
        } catch (e) {
            toast.error(getApiErrorMessage(e, 'Gagal hapus session'))
        }
    }

    const handleSync = async () => {
        setSyncing(true)
        try {
            const res = await triggerSpseSync(100)
            if (res.run.item_count === 0 && res.run.error_log) {
                toast.error(res.run.error_log)
            } else {
                toast.success(`${res.message} (${res.run.item_count} paket)`)
            }
            ubah({ page: undefined })
            await loadStaging(1)
            await loadSyncRuns()
            await loadStatus()
        } catch (e) {
            toast.error(getApiErrorMessage(e, 'Sync gagal'))
        } finally {
            setSyncing(false)
        }
    }

    const handleApply = async () => {
        const ids = [...selected].filter((id) => matchedIds.includes(id))
        if (ids.length === 0) {
            toast.error('Pilih minimal satu baris yang sudah cocok (Apply lewati yang belum cocok)')
            return
        }
        try {
            const res = await applySpseStaging(ids, false)
            toast.success(res.message)
            await loadStaging()
        } catch (e) {
            toast.error(getApiErrorMessage(e, 'Apply gagal'))
        }
    }

    const handlePromoteDraft = async () => {
        const ids = [...selected].filter((id) => unmatchedIds.includes(id))
        if (ids.length === 0) {
            toast.error('Pilih minimal satu baris yang belum cocok untuk Promote Draft')
            return
        }
        try {
            const res = await promoteSpseStagingDraft(ids, { is_konsultan: true })
            toast.success(res.message)
            setSelected(new Set())
            await loadStaging()
        } catch (e) {
            toast.error(getApiErrorMessage(e, 'Promote draft gagal'))
        }
    }

    const adaFilter = Boolean(q.trim() || match)
    const chipAktif: ChipFilterAktif[] = [
        ...(q.trim()
            ? [{ kunci: 'q', label: `Pencarian “${q.trim()}”`, onCabut: () => ubah({ q: undefined }) }]
            : []),
        ...(match
            ? [
                  {
                      kunci: 'match',
                      label: `Status match: ${match}`,
                      onCabut: () => ubah({ match: undefined }),
                  },
              ]
            : []),
    ]

    return (
        <PlusShell
            nav='spse'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Sync SPSE TA {tahunAnggaran}</b>
                    <span>
                        {connected
                            ? `${angka(pagination.total)} paket staging · seluruh bidang`
                            : 'session SPSE belum terhubung'}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>
                        Sync SPSE Cianjur
                        <BadgeSeluruhBidang tampil />
                    </h1>
                    <p>
                        Login manual di SPSE (CAPTCHA), simpan session, lalu tarik daftar paket PPK
                        ke Arumanis. Khusus admin: sync ini mencakup seluruh bidang
                        {aktif ? ` (filter ${labelBidangPenuh(aktif)} di sidebar tidak menyaring staging SPSE)` : ''}.
                    </p>
                </div>
            </header>

            <section className='plus-card' aria-label='Session SPSE'>
                <div className='plus-seksi-judul'>
                    <div>
                        <h2>
                            <Link2 size={17} aria-hidden='true' /> Session SPSE
                        </h2>
                        <p aria-live='polite'>
                            Status: {statusGagal ?? status?.message ?? 'Memuat…'}
                            {status?.expires_at ? ` · Kadaluarsa: ${status.expires_at}` : ''}
                        </p>
                    </div>
                </div>

                {importingSession ? (
                    <p className='plus-catatan-admin' aria-live='polite'>
                        Menyimpan session dari bookmarklet…
                    </p>
                ) : null}

                {!connected && !importingSession ? (
                    <>
                        <ol className='plus-langkah'>
                            <li>
                                <b>Sekali saja:</b> seret bookmarklet di bawah ke bookmark bar browser
                            </li>
                            <li>
                                Buka{' '}
                                <a href={SPSE_URL} target='_blank' rel='noreferrer'>
                                    SPSE Cianjur
                                </a>{' '}
                                → login + CAPTCHA
                            </li>
                            <li>
                                Di tab SPSE, klik bookmark <b>{SPSE_BOOKMARKLET_TITLE}</b> — session
                                terkirim ke Arumanis otomatis
                            </li>
                        </ol>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                            <a
                                ref={bookmarkletRef}
                                href='#spse-bookmarklet'
                                onClick={handleBookmarkletClick}
                                title='Seret ke bookmark bar'
                                className='plus-bookmarklet'
                                style={{ flex: '1 1 280px' }}
                            >
                                <BookmarkPlus size={17} aria-hidden='true' />
                                {SPSE_BOOKMARKLET_TITLE}
                                <small>(seret ke bookmark bar)</small>
                            </a>
                            <button
                                type='button'
                                className='plus-btn'
                                onClick={() => void handleCopyBookmarklet()}
                            >
                                <Copy size={15} aria-hidden='true' /> Salin
                            </button>
                        </div>
                        <p className='plus-footnote'>
                            Bookmarklet hanya berjalan di domain SPSE dan kembali ke halaman ini
                            (/plus/spse). Pastikan Arumanis dibuka di browser yang sama (sudah login
                            sebagai admin).
                        </p>
                        <button
                            type='button'
                            className='plus-btn plus-btn-kecil'
                            aria-expanded={manualOpen}
                            onClick={() => setManualOpen((v) => !v)}
                        >
                            {manualOpen ? 'Sembunyikan' : 'Cadangan:'} tempel value manual (DevTools)
                        </button>
                        {manualOpen ? (
                            <div className='plus-form' style={{ marginTop: 14 }}>
                                <p className='plus-cell-sub'>
                                    DevTools → Application → Cookies →{' '}
                                    <code className='plus-mono'>spse.inaproc.id</code> → salin kolom{' '}
                                    <b>Value</b> baris <code className='plus-mono'>SPSE_SESSION</code>.
                                </p>
                                <label className='plus-field'>
                                    Nilai session (SPSE_SESSION=…)
                                    <textarea
                                        className='plus-input plus-mono'
                                        value={sessionValue}
                                        onChange={(e) =>
                                            setSessionValue(normalizeSpseSessionValueInput(e.target.value))
                                        }
                                        onPaste={(e) => {
                                            const text = e.clipboardData.getData('text')?.trim()
                                            if (!text) return
                                            e.preventDefault()
                                            setSessionValue(
                                                text.includes(';')
                                                    ? text
                                                    : normalizeSpseSessionValueInput(text),
                                            )
                                        }}
                                        placeholder='temp|eyJhbGciOi...  (value cookie saja)'
                                        rows={4}
                                        autoComplete='off'
                                        spellCheck={false}
                                    />
                                </label>
                                <div className='plus-form-aksi'>
                                    <button
                                        type='button'
                                        className='plus-btn plus-btn-primary'
                                        onClick={() => void handleConnect()}
                                    >
                                        Simpan session
                                    </button>
                                </div>
                            </div>
                        ) : null}
                    </>
                ) : null}

                {connected ? (
                    <div className='plus-jurnal-aksi'>
                        <button
                            type='button'
                            className='plus-btn plus-btn-primary'
                            onClick={() => void handleSync()}
                            disabled={syncing}
                        >
                            <RefreshCw
                                size={15}
                                className={syncing ? 'plus-putar' : undefined}
                                aria-hidden='true'
                            />
                            Sync paket dari SPSE
                        </button>
                        <button
                            type='button'
                            className='plus-btn'
                            onClick={() => void handleDisconnect()}
                        >
                            <Unplug size={15} aria-hidden='true' /> Putuskan session
                        </button>
                    </div>
                ) : null}
            </section>

            {connected ? (
                <>
                    <section className='plus-card plus-card-daftar' aria-label='Preview staging SPSE'>
                        <div className='plus-seksi-judul'>
                            <div>
                                <h2>Preview Staging</h2>
                                <p>
                                    Centang baris: <b>Apply</b> mengisi kode_paket ke kontrak yang
                                    cocok; <b>Promote Draft</b> membuat draft pekerjaan + kontrak
                                    untuk paket belum cocok. Tahun: {tahunAnggaran}.
                                </p>
                            </div>
                            <div className='plus-aksi-baris'>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-kecil'
                                    onClick={() => void loadStaging()}
                                    disabled={loading}
                                >
                                    <RefreshCw size={14} aria-hidden='true' /> Muat ulang
                                </button>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-kecil'
                                    onClick={() => void handleApply()}
                                    disabled={selected.size === 0}
                                >
                                    Apply ({[...selected].filter((id) => matchedIds.includes(id)).length})
                                </button>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-kecil'
                                    onClick={() => void handlePromoteDraft()}
                                    disabled={selected.size === 0}
                                    title='Buat draft pekerjaan + kontrak dari staging yang belum cocok'
                                >
                                    Promote Draft (
                                    {[...selected].filter((id) => unmatchedIds.includes(id)).length})
                                </button>
                            </div>
                        </div>

                        <PlusFilterBar
                            chipAktif={chipAktif}
                            onReset={
                                adaFilter
                                    ? () => ubah({ q: undefined, match: undefined })
                                    : undefined
                            }
                        >
                            <div className='plus-list-bar'>
                                <CariPlus
                                    nilai={q}
                                    onCommit={(baru) => ubah({ q: baru || undefined })}
                                    label='Cari staging SPSE'
                                    placeholder='Cari nama / kode paket…'
                                />
                                <label className='plus-filter-label'>
                                    Status match
                                    <select
                                        className='plus-sipd-select'
                                        value={match}
                                        onChange={(e) => ubah({ match: e.target.value || undefined })}
                                    >
                                        <option value=''>Semua status</option>
                                        <option value='unmatched'>Belum cocok</option>
                                        <option value='exact_kode_paket'>Cocok (kode)</option>
                                        <option value='fuzzy_nama_paket'>Cocok (nama)</option>
                                        <option value='manual_map'>Manual</option>
                                        <option value='promoted_draft'>Draft</option>
                                    </select>
                                </label>
                            </div>
                        </PlusFilterBar>

                        {loading && staging.length === 0 ? (
                            <div className='plus-skeleton-list' aria-label='Memuat staging SPSE'>
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <span key={i} className='plus-skeleton plus-skeleton-blok' />
                                ))}
                            </div>
                        ) : staging.length === 0 ? (
                            <div className='plus-empty'>
                                <p>
                                    {adaFilter
                                        ? 'Tidak ada paket staging yang cocok dengan filter ini.'
                                        : `Belum ada paket staging untuk tahun ${tahunAnggaran}. Jalankan Sync paket dari SPSE.`}
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className='plus-table-wrap'>
                                    <table className='plus-table plus-table-paket'>
                                        <thead>
                                            <tr>
                                                <th aria-label='Pilih baris staging'>
                                                    <input
                                                        type='checkbox'
                                                        className='plus-centang-besar'
                                                        aria-label='Pilih semua baris tampil'
                                                        checked={
                                                            staging.length > 0 &&
                                                            selected.size === staging.length
                                                        }
                                                        onChange={(e) =>
                                                            setSelected(
                                                                e.target.checked
                                                                    ? new Set(staging.map((r) => r.id))
                                                                    : new Set(),
                                                            )
                                                        }
                                                    />
                                                </th>
                                                <th>Kode paket</th>
                                                <th>Nama paket</th>
                                                <th>Status</th>
                                                <th>Metode</th>
                                                <th>Match</th>
                                                <th>Pekerjaan Arumanis</th>
                                                <th className='num'>Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {staging.map((row) => (
                                                <tr key={row.id}>
                                                    <td>
                                                        <input
                                                            type='checkbox'
                                                            className='plus-centang-besar'
                                                            aria-label={`Pilih paket ${row.nama_paket}`}
                                                            checked={selected.has(row.id)}
                                                            onChange={(e) =>
                                                                setSelected((prev) => {
                                                                    const next = new Set(prev)
                                                                    if (e.target.checked) next.add(row.id)
                                                                    else next.delete(row.id)
                                                                    return next
                                                                })
                                                            }
                                                        />
                                                    </td>
                                                    <td className='plus-mono'>{row.kode_paket}</td>
                                                    <td>
                                                        <button
                                                            type='button'
                                                            className='plus-row-link'
                                                            style={{
                                                                background: 'none',
                                                                border: 0,
                                                                padding: 0,
                                                                font: 'inherit',
                                                                textAlign: 'left',
                                                                cursor: 'pointer',
                                                                minHeight: 40,
                                                            }}
                                                            title={row.nama_paket}
                                                            onClick={() => {
                                                                setDetailRow(row)
                                                                setDetailOpen(true)
                                                            }}
                                                        >
                                                            {row.nama_paket}
                                                        </button>
                                                    </td>
                                                    <td>{row.status_paket ?? '—'}</td>
                                                    <td>{row.metode_pengadaan ?? row.jenis_paket ?? '—'}</td>
                                                    <td>
                                                        <ChipMatch status={row.match_status} />
                                                    </td>
                                                    <td>{row.pekerjaan?.nama_paket ?? '—'}</td>
                                                    <td className='num'>
                                                        <div className='plus-aksi-baris'>
                                                            <button
                                                                type='button'
                                                                className='plus-btn plus-btn-kecil'
                                                                title='Map manual ke pekerjaan Arumanis'
                                                                onClick={() => {
                                                                    setMapRow(row)
                                                                    setMapOpen(true)
                                                                }}
                                                            >
                                                                Map
                                                            </button>
                                                            <button
                                                                type='button'
                                                                className='plus-btn plus-btn-kecil'
                                                                disabled={
                                                                    row.match_status === 'unmatched' ||
                                                                    !row.matched_pekerjaan_id
                                                                }
                                                                onClick={() => {
                                                                    setImportRow(row)
                                                                    setImportOpen(true)
                                                                }}
                                                            >
                                                                <FileDown size={14} aria-hidden='true' /> Import
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <PagerPlus
                                    halaman={pagination.current_page}
                                    totalHalaman={pagination.last_page}
                                    dari={
                                        staging.length === 0
                                            ? 0
                                            : (pagination.current_page - 1) * STAGING_PER_PAGE + 1
                                    }
                                    sampai={
                                        (pagination.current_page - 1) * STAGING_PER_PAGE +
                                        staging.length
                                    }
                                    total={pagination.total}
                                    satuan='paket'
                                    onHalaman={(p) => ubah({ page: p === 1 ? undefined : p })}
                                />
                            </>
                        )}
                    </section>

                    <section className='plus-card plus-card-daftar' aria-label='Riwayat sync SPSE'>
                        <div className='plus-seksi-judul'>
                            <div>
                                <h2>Riwayat Sync</h2>
                                <p>Riwayat penarikan paket dari SPSE (seluruh bidang).</p>
                            </div>
                        </div>
                        {syncRuns.length === 0 ? (
                            <div className='plus-empty'>
                                <p>Belum ada riwayat sync.</p>
                            </div>
                        ) : (
                            <div className='plus-table-wrap'>
                                <table className='plus-table plus-table-paket'>
                                    <thead>
                                        <tr>
                                            <th>ID</th>
                                            <th>Status</th>
                                            <th className='num'>Paket</th>
                                            <th className='num'>Cocok</th>
                                            <th>Selesai</th>
                                            <th>Error</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {syncRuns.map((run) => (
                                            <tr key={run.id}>
                                                <td className='plus-mono'>#{run.id}</td>
                                                <td>{run.status}</td>
                                                <td className='num'>{angka(run.item_count)}</td>
                                                <td className='num'>{angka(run.matched_count)}</td>
                                                <td>
                                                    {run.finished_at
                                                        ? new Date(run.finished_at).toLocaleString('id-ID')
                                                        : '—'}
                                                </td>
                                                <td title={run.error_log ?? undefined}>
                                                    {run.error_log ?? '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            ) : null}

            <SpseManualMapDialog
                row={mapRow}
                open={mapOpen}
                onOpenChange={setMapOpen}
                onMapped={() => void loadStaging()}
            />
            <SpseDocumentImportDialog row={importRow} open={importOpen} onOpenChange={setImportOpen} />
            <SpseStagingDetailDialog
                row={detailRow}
                open={detailOpen}
                onOpenChange={setDetailOpen}
                onImportDocuments={(row) => {
                    setImportRow(row)
                    setImportOpen(true)
                }}
            />
        </PlusShell>
    )
}
