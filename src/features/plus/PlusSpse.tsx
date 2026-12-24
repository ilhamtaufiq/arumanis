import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { BookmarkPlus, Copy, FileDown, Link2, ListChecks, Loader2, RefreshCw, Unplug, X } from 'lucide-react'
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
import { SpseBulkDocumentImportDialog } from '@/features/procurement-sync/components/SpseBulkDocumentImportDialog'
import { SpseDocumentImportDialog } from '@/features/procurement-sync/components/SpseDocumentImportDialog'
import { SpseManualMapDialog } from '@/features/procurement-sync/components/SpseManualMapDialog'
import { SpseStagingDetailDialog } from '@/features/procurement-sync/components/SpseStagingDetailDialog'
import {
    buildSpseBookmarkletHref,
    buildSpseCookieHeader,
    normalizeSpseSessionValueInput,
    omitSpseBookmarkletParams,
    resolveSpseReturnUrl,
    SPSE_BOOKMARKLET_TITLE,
} from '@/features/procurement-sync/lib/spse-session'
import { useSpseBookmarkletReturn } from '@/features/procurement-sync/lib/use-spse-bookmarklet-return'
import {
    countSpseSelection,
    fetchAllSpseStagingRows,
    mergeSpseSelection,
    setSpsePageSelection,
    spseStagingRange,
    toggleSpseSelection,
    SPSE_STAGING_PER_PAGE_OPTIONS,
    type SpseSelection,
} from '@/features/procurement-sync/lib/spse-staging-list'
import type {
    ProcurementStagingPaket,
    ProcurementSyncRun,
    SpseSessionStatus,
} from '@/features/procurement-sync/types'
import { PlusShell } from '@/features/plus/plus-shell'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, useJudulPlus } from '@/features/plus/format'
import { CariPlus, PagerPlus } from '@/features/plus/paket-shared'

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
 * Sync SPSE di arumanis+ — per user. Session SPSE, sync run, dan staging
 * terikat akun masing-masing di server; pencocokan dan apply hanya ke
 * pekerjaan bidang user (admin semua bidang), ditegakkan apiamis.
 * User belum ditugaskan bidang ditolak gerbang bidang seperti halaman plus
 * lain. Bookmarklet versi plus kembali ke /plus/spse.
 */
export function PlusSpse({ search }: { search: PlusSpseSearch }) {
    useJudulPlus('arumanis+ — Sync SPSE')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const bolehSync = akses.mode !== 'belum-ditugaskan'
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
    const [selectedRows, setSelectedRows] = useState<SpseSelection>(new Map())
    const [syncRuns, setSyncRuns] = useState<ProcurementSyncRun[]>([])
    const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
    const [loading, setLoading] = useState(false)
    const [syncing, setSyncing] = useState(false)
    const [manualOpen, setManualOpen] = useState(false)
    const [importRow, setImportRow] = useState<ProcurementStagingPaket | null>(null)
    const [importOpen, setImportOpen] = useState(false)
    const [mapRow, setMapRow] = useState<ProcurementStagingPaket | null>(null)
    const [mapOpen, setMapOpen] = useState(false)
    const [detailRow, setDetailRow] = useState<ProcurementStagingPaket | null>(null)
    const [detailOpen, setDetailOpen] = useState(false)
    const [perPage, setPerPage] = useState<number>(STAGING_PER_PAGE)
    const [selectingAll, setSelectingAll] = useState(false)
    const [bulkRows, setBulkRows] = useState<ProcurementStagingPaket[]>([])
    const [bulkOpen, setBulkOpen] = useState(false)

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
            search: (prev) => omitSpseBookmarkletParams(prev),
            replace: true,
        })
    }, [navigate])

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
                    per_page: perPage,
                })
                setStaging(res.data)
                setPagination({
                    current_page: res.current_page,
                    last_page: res.last_page,
                    total: res.total,
                })
            } catch (e) {
                toast.error(getApiErrorMessage(e, 'Gagal memuat staging'))
            } finally {
                setLoading(false)
            }
        },
        [q, match, tahunAnggaran, page, perPage],
    )

    const loadSyncRuns = useCallback(async () => {
        try {
            setSyncRuns((await fetchSpseSyncRuns()).data)
        } catch {
            // Riwayat sync opsional — tabel staging tetap utama.
        }
    }, [])

    useEffect(() => {
        if (bolehSync) void loadStatus()
    }, [bolehSync, loadStatus])

    useEffect(() => {
        if (bolehSync && connected) {
            void loadStaging()
            void loadSyncRuns()
        }
    }, [bolehSync, connected, loadStaging, loadSyncRuns])

    // Hasil balik bookmarklet (?spse_session= / ?spse_cookie= / ?spse_diagnose=)
    // selalu ditangani terlihat: notice inline di kartu Session, bukan diam.
    const {
        notice: bookmarkletNotice,
        importing: importingSession,
        manualRequested,
        dismissNotice,
        clearPersistedNotice,
    } = useSpseBookmarkletReturn({
        enabled: bolehSync,
        connected,
        routerSearch: search,
        saveSession: (input) => persistSession(input, 'Session SPSE dari bookmarklet tersimpan'),
        clearQuery: clearSessionQuery,
        openManual: (input) => {
            setManualOpen(true)
            if (input !== undefined) setSessionValue(input)
        },
        formatError: (e) => getApiErrorMessage(e, 'Gagal simpan session dari bookmarklet'),
    })

    // Notice diagnose/gagal yang dipulihkan sesudah remount (query sudah
    // bersih) tetap membuka panduan manual.
    useEffect(() => {
        if (manualRequested) setManualOpen(true)
    }, [manualRequested])

    // Filter/pencarian/tahun berubah: centang hasil filter lama dibersihkan.
    // Pindah halaman, ganti per halaman, dan muat ulang tidak menghapusnya.
    useEffect(() => {
        setSelectedRows(new Map())
    }, [q, match, tahunAnggaran])

    // Hitungan aksi dari semua baris tercentang lintas halaman.
    const selectedList = useMemo(() => [...selectedRows.values()], [selectedRows])
    const selectionCounts = useMemo(() => countSpseSelection(selectedList), [selectedList])
    const pageSelectedCount = useMemo(
        () => staging.filter((row) => selectedRows.has(row.id)).length,
        [staging, selectedRows],
    )
    const range = spseStagingRange(pagination.current_page, perPage, pagination.total, staging.length)

    const handleSelectAllFiltered = async () => {
        setSelectingAll(true)
        try {
            const rows = await fetchAllSpseStagingRows((fetchPage, fetchPerPage) =>
                fetchSpseStaging({
                    search: q.trim() || undefined,
                    match_status: match || undefined,
                    tahun: tahunAnggaran || undefined,
                    page: fetchPage,
                    per_page: fetchPerPage,
                }),
            )
            setSelectedRows((prev) => mergeSpseSelection(prev, rows))
            toast.success(`${rows.length} paket hasil filter tercentang`)
        } catch (e) {
            toast.error(getApiErrorMessage(e, 'Centang semua hasil filter gagal'))
        } finally {
            setSelectingAll(false)
        }
    }

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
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
            description: 'Lalu buka SPSE (login), klik bookmark "Kirim Session → arumanis".',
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
        const ids = selectedList.filter((row) => row.match_status !== 'unmatched').map((r) => r.id)
        if (ids.length === 0) {
            toast.error('Pilih minimal satu baris yang sudah cocok (Apply lewati yang belum cocok)')
            return
        }
        try {
            const res = await applySpseStaging(ids, false)
            toast.success(res.message)
            setSelectedRows(new Map())
            await loadStaging()
        } catch (e) {
            toast.error(getApiErrorMessage(e, 'Apply gagal'))
        }
    }

    const handlePromoteDraft = async () => {
        const ids = selectedList.filter((row) => row.match_status === 'unmatched').map((r) => r.id)
        if (ids.length === 0) {
            toast.error('Pilih minimal satu baris yang belum cocok untuk Promote Draft')
            return
        }
        try {
            const res = await promoteSpseStagingDraft(ids, { is_konsultan: true })
            toast.success(res.message)
            setSelectedRows(new Map())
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
                            ? `${angka(pagination.total)} paket staging milik Anda`
                            : 'session SPSE belum terhubung'}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>
                        Sync SPSE Cianjur
                    </h1>
                    <p>
                        Login manual di SPSE (CAPTCHA) dengan akun Anda sendiri, simpan session,
                        lalu tarik daftar paket PPK ke arumanis. Session, riwayat, dan staging
                        terikat akun Anda; pencocokan dan apply hanya ke pekerjaan bidang Anda.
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

                {bookmarkletNotice ? (
                    <p
                        className={
                            bookmarkletNotice.kind === 'gagal' ||
                            bookmarkletNotice.kind === 'diagnose'
                                ? 'plus-peringatan'
                                : 'plus-catatan-admin'
                        }
                        role={bookmarkletNotice.kind === 'gagal' ? 'alert' : 'status'}
                        aria-live='polite'
                    >
                        {importingSession ? 'Menyimpan session dari bookmarklet… ' : null}
                        {bookmarkletNotice.kind === 'menyimpan' ? null : bookmarkletNotice.message}{' '}
                        <button
                            type='button'
                            aria-label='Tutup pemberitahuan bookmarklet'
                            onClick={dismissNotice}
                            style={{ verticalAlign: 'middle', opacity: 0.7 }}
                        >
                            <X size={14} aria-hidden='true' />
                        </button>
                    </p>
                ) : null}

                {!connected ? (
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
                                terkirim ke arumanis otomatis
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
                            (/plus/spse). Bookmark lama dari halaman klasik kembali ke
                            /procurement-sync — seret ulang dari halaman yang Anda pakai bila
                            tujuannya tidak sesuai. Pastikan arumanis dibuka di browser yang sama
                            (sudah login).
                        </p>
                        <button
                            type='button'
                            className='plus-btn plus-btn-kecil'
                            aria-expanded={manualOpen}
                            onClick={() => {
                                if (manualOpen) clearPersistedNotice()
                                setManualOpen((v) => !v)
                            }}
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
                    <div className='plus-aksi-bawah'>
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
                                    Centang baris (bertahan lintas halaman): <b>Apply</b> mengisi
                                    kode_paket ke kontrak yang cocok; <b>Promote Draft</b> membuat
                                    draft untuk paket belum cocok; <b>Import ke Berkas</b>{' '}
                                    mengimport dokumen semua pekerjaan tercentang sekaligus. Tahun:{' '}
                                    {tahunAnggaran}.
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
                                    onClick={() => void handleSelectAllFiltered()}
                                    disabled={selectingAll || pagination.total === 0}
                                    title='Centang semua paket sesuai filter, pencarian, dan tahun aktif (lintas halaman)'
                                >
                                    {selectingAll ? (
                                        <Loader2 size={14} className='plus-putar' aria-hidden='true' />
                                    ) : (
                                        <ListChecks size={14} aria-hidden='true' />
                                    )}{' '}
                                    Centang semua {angka(pagination.total)} hasil filter
                                </button>
                                {selectionCounts.total > 0 ? (
                                    <>
                                        <span className='plus-cell-sub' aria-live='polite'>
                                            {angka(selectionCounts.total)} tercentang
                                        </span>
                                        <button
                                            type='button'
                                            className='plus-btn plus-btn-kecil'
                                            onClick={() => setSelectedRows(new Map())}
                                        >
                                            Batalkan centang ({angka(selectionCounts.total)})
                                        </button>
                                    </>
                                ) : null}
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-kecil'
                                    onClick={() => void handleApply()}
                                    disabled={selectionCounts.total === 0}
                                >
                                    Apply ({angka(selectionCounts.matched)})
                                </button>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-kecil'
                                    onClick={() => void handlePromoteDraft()}
                                    disabled={selectionCounts.total === 0}
                                    title='Buat draft pekerjaan + kontrak dari staging yang belum cocok'
                                >
                                    Promote Draft ({angka(selectionCounts.unmatched)})
                                </button>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-kecil plus-btn-primary'
                                    onClick={() => {
                                        setBulkRows(selectedList)
                                        setBulkOpen(true)
                                    }}
                                    disabled={selectionCounts.importable === 0}
                                    title='Import dokumen SPSE semua pekerjaan tercentang ke Berkas sekaligus'
                                >
                                    <FileDown size={14} aria-hidden='true' /> Import ke Berkas (
                                    {angka(selectionCounts.importable)})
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
                                                        aria-label='Centang semua baris halaman ini'
                                                        ref={(el) => {
                                                            if (el) {
                                                                el.indeterminate =
                                                                    pageSelectedCount > 0 &&
                                                                    pageSelectedCount < staging.length
                                                            }
                                                        }}
                                                        checked={
                                                            staging.length > 0 &&
                                                            pageSelectedCount === staging.length
                                                        }
                                                        onChange={(e) =>
                                                            setSelectedRows((prev) =>
                                                                setSpsePageSelection(
                                                                    prev,
                                                                    staging,
                                                                    e.target.checked,
                                                                ),
                                                            )
                                                        }
                                                    />
                                                </th>
                                                <th>Kode paket</th>
                                                <th>Nama paket</th>
                                                <th>Status</th>
                                                <th>Metode</th>
                                                <th>Match</th>
                                                <th>Pekerjaan arumanis</th>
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
                                                            checked={selectedRows.has(row.id)}
                                                            onChange={(e) =>
                                                                setSelectedRows((prev) =>
                                                                    toggleSpseSelection(
                                                                        prev,
                                                                        row,
                                                                        e.target.checked,
                                                                    ),
                                                                )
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
                                                                title='Map manual ke pekerjaan arumanis'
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
                                <div
                                    style={{
                                        display: 'flex',
                                        flexWrap: 'wrap',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 10,
                                    }}
                                >
                                    <label className='plus-filter-label'>
                                        Per halaman
                                        <select
                                            className='plus-sipd-select'
                                            value={perPage}
                                            onChange={(e) => {
                                                setPerPage(Number(e.target.value))
                                                ubah({ page: undefined })
                                            }}
                                            title='Jumlah paket per halaman'
                                        >
                                            {SPSE_STAGING_PER_PAGE_OPTIONS.map((option) => (
                                                <option key={option} value={option}>
                                                    {option}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {pagination.last_page <= 1 ? (
                                        <span className='plus-cell-sub' aria-live='polite'>
                                            Menampilkan {angka(range.dari)}–{angka(range.sampai)} dari{' '}
                                            {angka(pagination.total)} paket
                                        </span>
                                    ) : null}
                                </div>
                                <PagerPlus
                                    halaman={pagination.current_page}
                                    totalHalaman={pagination.last_page}
                                    dari={range.dari}
                                    sampai={range.sampai}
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
                                <p>Riwayat penarikan paket dari SPSE oleh akun Anda.</p>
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
            <SpseBulkDocumentImportDialog rows={bulkRows} open={bulkOpen} onOpenChange={setBulkOpen} />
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
