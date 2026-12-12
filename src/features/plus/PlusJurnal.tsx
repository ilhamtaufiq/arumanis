import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    FileDown,
    List,
    Plus,
    RefreshCw,
    Settings2,
    UserCheck,
} from 'lucide-react'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useDeleteJurnal, useJurnalList } from '@/features/jurnal-kegiatan/hooks/useJurnalKegiatan'
import {
    formatTanggal,
    MONTH_NAMES_ID,
    periodKey,
    shiftMonth,
    sortJurnalNewestFirst,
} from '@/features/jurnal-kegiatan/lib/jurnal-helpers'
import type { JurnalEntry } from '@/features/jurnal-kegiatan/types'
import JurnalFormDialog from '@/features/jurnal-kegiatan/components/JurnalFormDialog'
import JurnalCalendar, { JurnalDayHeader } from '@/features/jurnal-kegiatan/components/JurnalCalendar'
import JurnalList from '@/features/jurnal-kegiatan/components/JurnalList'
import JurnalSummaryCards from '@/features/jurnal-kegiatan/components/JurnalSummaryCards'
import ExportPptxDialog from '@/features/jurnal-kegiatan/components/ExportPptxDialog'
import FotoPreviewDialog, {
    type FotoPreviewState,
} from '@/features/jurnal-kegiatan/components/FotoPreviewDialog'
import JurnalBuktiSection from '@/features/jurnal-kegiatan/components/JurnalBuktiSection'
import PejabatPenilaiDialog from '@/features/jurnal-kegiatan/components/PejabatPenilaiDialog'
import RhkSettingsDialog from '@/features/jurnal-kegiatan/components/RhkSettingsDialog'
import { PlusShell } from '@/features/plus/plus-shell'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { useJudulPlus } from '@/features/plus/format'

export type PlusJurnalSearch = {
    bidang?: string
    tahun?: number
    bulan?: number
    view?: 'list' | 'calendar'
}

/**
 * Jurnal Kegiatan di arumanis+ (klasik /jurnal-kegiatan).
 *
 * Lingkup bidang: jurnal adalah catatan SKP pribadi per akun (`/skp/*`)
 * dan tidak punya dimensi bidang — yang tampil selalu jurnal milik user
 * yang sedang masuk, apa pun bidangnya. Filter bidang sidebar tidak
 * mengubah isi halaman ini; gerbang belum-ditugaskan tetap berlaku.
 * Komponen kalender/daftar/dialog klasik dipakai ulang apa adanya di dalam
 * shell plus; periode dan tampilan tersimpan di URL.
 */
export function PlusJurnal({ search }: { search: PlusJurnalSearch }) {
    useJudulPlus('arumanis+ — Jurnal Kegiatan')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)

    const sekarang = new Date()
    const tahun = search.tahun && search.tahun > 2000 ? search.tahun : sekarang.getFullYear()
    const bulan =
        search.bulan && search.bulan >= 1 && search.bulan <= 12
            ? search.bulan
            : sekarang.getMonth() + 1
    const view = search.view ?? 'calendar'
    const period = useMemo(() => ({ tahun, bulan }), [tahun, bulan])

    const [formOpen, setFormOpen] = useState(false)
    const [editing, setEditing] = useState<JurnalEntry | null>(null)
    const [deleting, setDeleting] = useState<JurnalEntry | null>(null)
    const [rhkOpen, setRhkOpen] = useState(false)
    const [exportOpen, setExportOpen] = useState(false)
    const [atasanOpen, setAtasanOpen] = useState(false)
    const [preview, setPreview] = useState<FotoPreviewState | null>(null)
    const [selectedIso, setSelectedIso] = useState<string | null>(null)
    const [formDefaultTanggal, setFormDefaultTanggal] = useState<string | null>(null)

    const ubah = (patch: Partial<PlusJurnalSearch>) => {
        void navigate({ to: '/plus/jurnal-kegiatan', search: { ...search, ...patch } })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/jurnal-kegiatan',
            search: { ...search, bidang: aktif ?? undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const { data, isLoading, isError, error, isFetching, refetch } = useJurnalList(period)
    const deleteMutation = useDeleteJurnal()
    const entries = useMemo(() => sortJurnalNewestFirst(data?.data ?? []), [data])

    const panelIso =
        selectedIso && selectedIso.startsWith(periodKey(tahun, bulan)) ? selectedIso : null
    const dayEntries = panelIso
        ? entries.filter((entry) => entry.tanggal === panelIso).sort((a, b) => a.id - b.id)
        : []

    const openCreate = (tanggal?: string) => {
        setEditing(null)
        setFormDefaultTanggal(tanggal ?? null)
        setFormOpen(true)
    }
    const openEdit = (entry: JurnalEntry) => {
        setEditing(entry)
        setFormOpen(true)
    }
    const changeMonth = (delta: number) => {
        const berikut = shiftMonth(tahun, bulan, delta)
        ubah({ tahun: berikut.tahun, bulan: berikut.bulan })
    }
    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    return (
        <PlusShell
            nav='jurnal-kegiatan'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Jurnal Kegiatan</b>
                    <span>
                        {MONTH_NAMES_ID[bulan - 1]} {tahun} · catatan SKP pribadi Anda
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Jurnal Kegiatan</h1>
                    <p>
                        Catatan kegiatan harian untuk SKP. Jurnal ini pribadi per akun dan tidak
                        terikat bidang — filter bidang tidak mengubah isinya.
                    </p>
                </div>
            </header>

            <section className='plus-card' aria-label='Kontrol jurnal kegiatan'>
                <div
                    style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 14,
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    <div className='plus-periode'>
                        <button
                            type='button'
                            className='plus-ikon-btn'
                            onClick={() => changeMonth(-1)}
                            aria-label='Bulan sebelumnya'
                        >
                            <ChevronLeft size={16} aria-hidden='true' />
                        </button>
                        <label className='plus-filter-label'>
                            <span className='plus-sr-only'>Pilih bulan</span>
                            <select
                                className='plus-sipd-select'
                                value={bulan}
                                onChange={(e) => ubah({ bulan: Number(e.target.value) })}
                                aria-label='Pilih bulan'
                            >
                                {MONTH_NAMES_ID.map((name, index) => (
                                    <option key={name} value={index + 1}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <b>{tahun}</b>
                        <button
                            type='button'
                            className='plus-ikon-btn'
                            onClick={() => changeMonth(1)}
                            aria-label='Bulan berikutnya'
                        >
                            <ChevronRight size={16} aria-hidden='true' />
                        </button>
                    </div>
                    <div className='plus-jurnal-aksi'>
                        <button type='button' className='plus-btn' onClick={() => setRhkOpen(true)}>
                            <Settings2 size={15} aria-hidden='true' /> Atur RHK
                        </button>
                        <button type='button' className='plus-btn' onClick={() => setExportOpen(true)}>
                            <FileDown size={15} aria-hidden='true' /> Export PPTX
                        </button>
                        <button type='button' className='plus-btn' onClick={() => setAtasanOpen(true)}>
                            <UserCheck size={15} aria-hidden='true' /> Pejabat Penilai
                        </button>
                        <button
                            type='button'
                            className='plus-btn plus-btn-primary'
                            onClick={() => openCreate(panelIso ?? undefined)}
                        >
                            <Plus size={15} aria-hidden='true' /> Tambah Kegiatan
                        </button>
                    </div>
                </div>
            </section>

            <JurnalSummaryCards ringkasan={data?.ringkasan} isLoading={isLoading} />

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div role='group' aria-label='Tampilan kegiatan' className='plus-filter-chips'>
                    <button
                        type='button'
                        className={`plus-chip plus-chip-btn${view === 'list' ? ' ok' : ''}`}
                        aria-pressed={view === 'list'}
                        onClick={() => ubah({ view: 'list' })}
                    >
                        <List size={14} aria-hidden='true' /> Daftar
                    </button>
                    <button
                        type='button'
                        className={`plus-chip plus-chip-btn${view === 'calendar' ? ' ok' : ''}`}
                        aria-pressed={view === 'calendar'}
                        onClick={() => ubah({ view: undefined })}
                    >
                        <CalendarDays size={14} aria-hidden='true' /> Kalender
                    </button>
                </div>
            </div>

            <section className='plus-card' aria-label={`Kegiatan ${MONTH_NAMES_ID[bulan - 1]} ${tahun}`}>
                <div className='plus-seksi-judul'>
                    <div>
                        <h2>
                            Kegiatan {MONTH_NAMES_ID[bulan - 1]} {tahun}
                        </h2>
                        <p>Urutan terbaru di atas</p>
                    </div>
                    {isFetching && !isLoading ? (
                        <RefreshCw size={16} className='plus-putar' aria-hidden='true' />
                    ) : null}
                </div>
                {isError ? (
                    <PesanErrorPlus
                        error={error}
                        fallback='Gagal memuat jurnal kegiatan.'
                        onRetry={() => void refetch()}
                    />
                ) : view === 'calendar' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <JurnalCalendar
                            tahun={tahun}
                            bulan={bulan}
                            entries={entries}
                            selectedIso={panelIso}
                            onSelectDate={(iso) => setSelectedIso(iso)}
                        />
                        {panelIso ? (
                            <div style={{ borderTop: '1px solid var(--p-line)', paddingTop: 16 }}>
                                <JurnalDayHeader
                                    iso={panelIso}
                                    entries={dayEntries}
                                    onAdd={(iso) => openCreate(iso)}
                                />
                                {dayEntries.length > 0 ? (
                                    <JurnalList
                                        entries={dayEntries}
                                        isLoading={false}
                                        onEdit={openEdit}
                                        onDelete={setDeleting}
                                        onPreview={(photos, index) => setPreview({ photos, index })}
                                    />
                                ) : (
                                    <div className='plus-empty'>
                                        <p>Belum ada kegiatan pada tanggal ini.</p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p className='plus-cell-sub' style={{ textAlign: 'center' }}>
                                Pilih tanggal di kalender untuk melihat kegiatan pada tanggal itu.
                            </p>
                        )}
                    </div>
                ) : (
                    <JurnalList
                        entries={entries}
                        isLoading={isLoading}
                        onEdit={openEdit}
                        onDelete={setDeleting}
                        onPreview={(photos, index) => setPreview({ photos, index })}
                    />
                )}
            </section>

            <JurnalBuktiSection
                tahun={tahun}
                bulan={bulan}
                onOpenRhkSettings={() => setRhkOpen(true)}
            />

            {formOpen && (
                <JurnalFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    entry={editing}
                    defaultTanggal={formDefaultTanggal ?? undefined}
                    onOpenRhkSettings={() => setRhkOpen(true)}
                />
            )}
            {atasanOpen && <PejabatPenilaiDialog open={atasanOpen} onOpenChange={setAtasanOpen} />}
            {rhkOpen && (
                <RhkSettingsDialog open={rhkOpen} onOpenChange={setRhkOpen} tahun={tahun} />
            )}
            {exportOpen && (
                <ExportPptxDialog
                    open={exportOpen}
                    onOpenChange={setExportOpen}
                    tahun={tahun}
                    bulan={bulan}
                    onOpenRhkSettings={() => {
                        setExportOpen(false)
                        setRhkOpen(true)
                    }}
                />
            )}
            <FotoPreviewDialog
                preview={preview}
                onChange={setPreview}
                onClose={() => setPreview(null)}
            />
            <ConfirmDialog
                open={deleting !== null}
                onOpenChange={(open) => {
                    if (!open) setDeleting(null)
                }}
                title='Hapus kegiatan ini?'
                desc={
                    deleting
                        ? `Kegiatan tanggal ${formatTanggal(deleting.tanggal)} dan ${deleting.foto?.length ?? 0} foto kegiatan akan dihapus permanen.`
                        : ''
                }
                confirmText='Hapus'
                destructive
                isLoading={deleteMutation.isPending}
                handleConfirm={() => {
                    if (!deleting) return
                    deleteMutation.mutate(deleting.id, {
                        onSuccess: () => setDeleting(null),
                    })
                }}
            />
        </PlusShell>
    )
}
