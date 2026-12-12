import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
    Check,
    CheckSquare,
    FileSpreadsheet,
    FileText,
    History,
    RefreshCw,
    Settings2,
    X,
} from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import {
    getChecklistHistory,
    getPekerjaanChecklist,
} from '@/features/checklist/api/checklist'
import type {
    ChecklistHistoryItem,
    ChecklistItem,
    PekerjaanChecklist,
} from '@/features/checklist/types'
import {
    useChecklistItems,
    useExportChecklistExcel,
    useExportChecklistPdf,
    useToggleChecklist,
} from '@/features/checklist/hooks/useChecklist'
import AddColumnDialog from '@/features/checklist/components/AddColumnDialog'
import EditColumnDialog from '@/features/checklist/components/EditColumnDialog'
import { BadgeSeluruhBidang } from '@/features/plus/PlusSide'
import { PlusShell } from '@/features/plus/plus-shell'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, labelBidangPenuh, persen, useJudulPlus } from '@/features/plus/format'
import { paginasiKlien } from '@/features/plus/progres-laporan-bidang'
import { CariPlus, PagerPlus } from '@/features/plus/paket-shared'
import {
    ringkasChecklist,
    saringChecklistBidang,
    saringRiwayatChecklist,
} from '@/features/plus/lapangan-bidang'
import { useIdLingkupPaket, usePeranPlus } from '@/features/plus/lapangan-hooks'

export type PlusChecklistSearch = {
    bidang?: string
    q?: string
    kegiatan?: number
    page?: number
    riwayatQ?: string
    riwayatPage?: number
}

const PER_HALAMAN = 20
const RIWAYAT_PER_HALAMAN = 15

function unduhBlob(blob: Blob, nama: string) {
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', nama)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
}

function waktuSingkat(value?: string | null) {
    if (!value) return '—'
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return value
    return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

/**
 * Checklist Pekerjaan di arumanis+ (klasik /checklist).
 *
 * Lingkup bidang: endpoint checklist tidak membawa bidang, jadi seluruh
 * baris TA aktif diambil (per halaman server, digabung) lalu disaring
 * irisan id paket bidang lingkup; centang hanya bisa diubah pada paket
 * bidang user. Riwayat disaring dengan irisan yang sama (500 perubahan
 * terakhir). Definisi kolom bersifat global untuk semua paket dan ekspor
 * server tanpa parameter bidang — keduanya khusus admin/manager di plus,
 * ekspor bertanda "Seluruh bidang". Penegakan server-side = follow-up.
 */
export function PlusChecklist({ search }: { search: PlusChecklistSearch }) {
    useJudulPlus('arumanis+ — Checklist Pekerjaan')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const { isAdmin, adminAtauManager } = usePeranPlus()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const kegiatanId = search.kegiatan
    const page = search.page && search.page > 0 ? search.page : 1
    const riwayatQ = search.riwayatQ ?? ''
    const riwayatPage = search.riwayatPage && search.riwayatPage > 0 ? search.riwayatPage : 1

    const [kolomTersembunyi, setKolomTersembunyi] = useState<Set<number>>(new Set())
    const [panelKolom, setPanelKolom] = useState(false)

    const ubah = (patch: Partial<PlusChecklistSearch>) => {
        const berikut: PlusChecklistSearch = { ...search, ...patch }
        if (!('page' in patch) && !('riwayatPage' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/checklist', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/checklist',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const lingkup = useIdLingkupPaket(aktif)

    const checklistQuery = useQuery({
        queryKey: ['checklist', 'pekerjaan', 'plus', tahunAnggaran],
        queryFn: async () => {
            const semua: PekerjaanChecklist[] = []
            let columns: ChecklistItem[] = []
            for (let p = 1; p <= 10; p++) {
                const res = await getPekerjaanChecklist({
                    tahun: tahunAnggaran,
                    page: p,
                    per_page: 100,
                })
                columns = res.columns ?? columns
                semua.push(...(res.data ?? []))
                if (!res.meta || p >= res.meta.last_page) break
            }
            return { columns, data: semua }
        },
        enabled: !belumDitugaskan && Boolean(tahunAnggaran),
        staleTime: 30_000,
    })
    const riwayatQuery = useQuery({
        queryKey: ['checklist', 'history', 'plus', tahunAnggaran],
        queryFn: async () => {
            const semua: ChecklistHistoryItem[] = []
            let total = 0
            for (let p = 1; p <= 5; p++) {
                const res = await getChecklistHistory({
                    tahun: tahunAnggaran,
                    page: p,
                    per_page: 100,
                })
                semua.push(...(res.data ?? []))
                total = res.meta?.total ?? semua.length
                if (!res.meta || p >= res.meta.last_page) break
            }
            return { data: semua, total }
        },
        enabled: !belumDitugaskan && Boolean(tahunAnggaran),
        staleTime: 30_000,
    })
    const kolomQuery = useChecklistItems()
    const toggleMutation = useToggleChecklist()
    const exportExcel = useExportChecklistExcel()
    const exportPdf = useExportChecklistPdf()

    const kolom = useMemo(
        () => kolomQuery.data?.data ?? checklistQuery.data?.columns ?? [],
        [kolomQuery.data, checklistQuery.data],
    )
    const kolomTerlihat = useMemo(
        () => kolom.filter((c) => !kolomTersembunyi.has(c.id)),
        [kolom, kolomTersembunyi],
    )

    const dalamLingkup = useMemo(
        () => saringChecklistBidang(checklistQuery.data?.data ?? [], lingkup.idLingkup),
        [checklistQuery.data, lingkup.idLingkup],
    )
    const kegiatanOpsi = useMemo(() => {
        const peta = new Map<number, string>()
        for (const row of dalamLingkup) {
            if (row.kegiatan) peta.set(row.kegiatan.id, row.kegiatan.nama_sub_kegiatan)
        }
        return [...peta.entries()]
            .map(([id, nama]) => ({ id, nama }))
            .sort((a, b) => a.nama.localeCompare(b.nama))
    }, [dalamLingkup])

    const tersaring = useMemo(() => {
        const term = q.trim().toLowerCase()
        return dalamLingkup.filter((row) => {
            if (kegiatanId && row.kegiatan?.id !== kegiatanId) return false
            if (!term) return true
            return [row.nama_paket, row.kegiatan?.nama_sub_kegiatan]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(term)
        })
    }, [dalamLingkup, q, kegiatanId])

    const ringkas = useMemo(
        () => ringkasChecklist(dalamLingkup, kolomTerlihat.map((c) => c.id)),
        [dalamLingkup, kolomTerlihat],
    )
    const { tampil, halamanTampil, totalHalaman, dari, sampai } = paginasiKlien(
        tersaring,
        page,
        PER_HALAMAN,
    )

    const riwayatLingkup = useMemo(
        () => saringRiwayatChecklist(riwayatQuery.data?.data ?? [], lingkup.idLingkup),
        [riwayatQuery.data, lingkup.idLingkup],
    )
    const riwayatTersaring = useMemo(() => {
        const term = riwayatQ.trim().toLowerCase()
        if (!term) return riwayatLingkup
        return riwayatLingkup.filter((r) =>
            [r.pekerjaan_nama, r.kegiatan, r.checklist_item_name, r.user_name]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(term),
        )
    }, [riwayatLingkup, riwayatQ])
    const riwayatPager = paginasiKlien(riwayatTersaring, riwayatPage, RIWAYAT_PER_HALAMAN)

    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const memuat = checklistQuery.isLoading || !lingkup.siap
    const adaFilter = Boolean((aktif && !akses.satuBidang) || q.trim() || kegiatanId)
    const eksporSibuk = exportExcel.isPending || exportPdf.isPending

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih, kegiatan: undefined })
    }
    const resetFilter = () =>
        void navigate({
            to: '/plus/checklist',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })
    const segarkan = () => {
        void checklistQuery.refetch()
        void riwayatQuery.refetch()
        void kolomQuery.refetch()
    }

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [{ kunci: 'bidang', label: labelBidangPenuh(aktif), onCabut: () => ubah({ bidang: undefined }) }]
            : []),
        ...(q.trim()
            ? [{ kunci: 'q', label: `Pencarian “${q.trim()}”`, onCabut: () => ubah({ q: undefined }) }]
            : []),
        ...(kegiatanId
            ? [
                  {
                      kunci: 'kegiatan',
                      label: kegiatanOpsi.find((k) => k.id === kegiatanId)?.nama ?? 'Sub kegiatan terpilih',
                      onCabut: () => ubah({ kegiatan: undefined }),
                  },
              ]
            : []),
    ]

    const toggle = (pekerjaanId: number, kolomId: number, sekarang: boolean) => {
        toggleMutation.mutate(
            { pekerjaan_id: pekerjaanId, checklist_item_id: kolomId, is_checked: !sekarang },
            {
                onSuccess: () => toast.success(!sekarang ? 'Ditandai selesai' : 'Tanda dihapus'),
                onError: (e) =>
                    toast.error(getApiErrorMessage(e, 'Gagal mengubah status checklist')),
            },
        )
    }

    const ekspor = async (jenis: 'excel' | 'pdf') => {
        try {
            const params = {
                tahun: tahunAnggaran,
                kegiatan_id: kegiatanId,
                search: q.trim() || undefined,
            }
            const blob =
                jenis === 'excel'
                    ? await exportExcel.mutateAsync(params)
                    : await exportPdf.mutateAsync(params)
            unduhBlob(
                blob,
                `checklist_pekerjaan_${tahunAnggaran || 'all'}_${new Date().toISOString().slice(0, 10)}.${jenis === 'excel' ? 'xlsx' : 'pdf'}`,
            )
            toast.success(`Export ${jenis === 'excel' ? 'Excel' : 'PDF'} berhasil`)
        } catch (error) {
            toast.error(
                getApiErrorMessage(error, `Gagal export ${jenis === 'excel' ? 'Excel' : 'PDF'}`),
            )
        }
    }

    return (
        <PlusShell
            nav='checklist'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Checklist TA {tahunAnggaran}</b>
                    <span>
                        {memuat
                            ? 'memuat checklist…'
                            : `${angka(ringkas.paket)} paket · ${persen(ringkas.persenSel, 1)} sel tercentang · ${lingkupLabel}`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Checklist Pekerjaan</h1>
                    <p aria-live='polite'>
                        Kelengkapan berkas per paket TA {tahunAnggaran} untuk {lingkupLabel}. Centang
                        hanya bisa diubah pada paket bidang Anda.
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <button type='button' className='plus-btn' onClick={segarkan}>
                        <RefreshCw size={15} aria-hidden='true' /> Muat ulang
                    </button>
                    {adminAtauManager ? (
                        <>
                            <button
                                type='button'
                                className='plus-btn'
                                disabled={eksporSibuk}
                                onClick={() => void ekspor('excel')}
                            >
                                <FileSpreadsheet size={15} aria-hidden='true' /> Excel
                                <BadgeSeluruhBidang tampil={lingkup.perluSaring} />
                            </button>
                            <button
                                type='button'
                                className='plus-btn'
                                disabled={eksporSibuk}
                                onClick={() => void ekspor('pdf')}
                            >
                                <FileText size={15} aria-hidden='true' /> PDF
                                <BadgeSeluruhBidang tampil={lingkup.perluSaring} />
                            </button>
                        </>
                    ) : null}
                </div>
            </header>

            <section className='plus-kpi plus-sipd-kpi' aria-label='Ringkasan checklist'>
                <div className='plus-card'>
                    <small>
                        <CheckSquare size={13} aria-hidden='true' /> Sel tercentang
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : persen(ringkas.persenSel, 1)}
                    </div>
                    <div className='plus-sub'>
                        {angka(ringkas.paket)} paket · {angka(kolomTerlihat.length)} kolom terlihat · {lingkupLabel}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>
                        <Check size={13} aria-hidden='true' /> Lengkap
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(ringkas.lengkap)}
                    </div>
                    <div className='plus-sub'>paket dengan semua kolom terlihat tercentang</div>
                </div>
                <div className='plus-card'>
                    <small>
                        <X size={13} aria-hidden='true' /> Belum mulai
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(ringkas.belumMulai)}
                    </div>
                    <div className='plus-sub'>paket belum ada satu pun centang</div>
                </div>
            </section>

            <section className='plus-card plus-card-daftar' aria-label='Tabel checklist pekerjaan'>
                <div className='plus-seksi-judul'>
                    <div>
                        <h2>Checklist per Paket</h2>
                        <p>
                            {angka(tersaring.length)} dari {angka(dalamLingkup.length)} paket dalam lingkup
                            {adminAtauManager
                                ? ''
                                : ' · ekspor dan ubah kolom khusus admin/manager'}
                        </p>
                    </div>
                    <div className='plus-aksi-baris'>
                        <button
                            type='button'
                            className='plus-btn plus-btn-kecil'
                            aria-expanded={panelKolom}
                            onClick={() => setPanelKolom((v) => !v)}
                        >
                            <Settings2 size={15} aria-hidden='true' /> Kolom terlihat
                        </button>
                        {isAdmin ? <AddColumnDialog onSuccess={segarkan} /> : null}
                    </div>
                </div>

                {panelKolom ? (
                    <div className='plus-saran' style={{ marginBottom: 14 }} aria-label='Pilih kolom terlihat'>
                        {kolom.map((c) => {
                            const terlihat = !kolomTersembunyi.has(c.id)
                            return (
                                <button
                                    key={c.id}
                                    type='button'
                                    aria-pressed={terlihat}
                                    onClick={() =>
                                        setKolomTersembunyi((prev) => {
                                            const next = new Set(prev)
                                            if (next.has(c.id)) next.delete(c.id)
                                            else next.add(c.id)
                                            return next
                                        })
                                    }
                                >
                                    {terlihat ? '✓ ' : ''}
                                    {c.name}
                                </button>
                            )
                        })}
                    </div>
                ) : null}

                <PlusFilterBar chipAktif={chipAktif} onReset={adaFilter ? resetFilter : undefined}>
                    <div className='plus-list-bar'>
                        <CariPlus
                            nilai={q}
                            onCommit={(baru) => ubah({ q: baru || undefined })}
                            label='Cari paket checklist'
                            placeholder='Cari nama paket atau sub kegiatan…'
                        />
                        <label className='plus-filter-label'>
                            Sub kegiatan
                            <select
                                className='plus-sipd-select'
                                value={kegiatanId ?? ''}
                                onChange={(e) =>
                                    ubah({
                                        kegiatan: e.target.value ? Number(e.target.value) : undefined,
                                    })
                                }
                            >
                                <option value=''>Semua sub kegiatan</option>
                                {kegiatanOpsi.map((k) => (
                                    <option key={k.id} value={k.id}>
                                        {k.nama}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                </PlusFilterBar>

                {memuat ? (
                    <div className='plus-skeleton-list' aria-label='Memuat checklist'>
                        {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : checklistQuery.isError ? (
                    <PesanErrorPlus
                        error={checklistQuery.error}
                        fallback='Data checklist gagal dimuat.'
                        onRetry={() => void checklistQuery.refetch()}
                    />
                ) : kolom.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            Belum ada kolom checklist.
                            {isAdmin
                                ? ' Klik “Tambah Kolom” untuk membuat kolom baru.'
                                : ' Hubungi admin untuk membuat kolom checklist.'}
                        </p>
                    </div>
                ) : tersaring.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            {dalamLingkup.length === 0
                                ? `Belum ada paket ${lingkupLabel} pada TA ${tahunAnggaran}.`
                                : 'Tidak ada paket yang cocok dengan filter ini.'}
                        </p>
                        {adaFilter ? (
                            <button type='button' className='plus-btn' onClick={resetFilter}>
                                Reset semua filter
                            </button>
                        ) : null}
                    </div>
                ) : (
                    <>
                        <div className='plus-checklist-wrap'>
                            <table className='plus-table plus-table-checklist'>
                                <thead>
                                    <tr>
                                        <th>Paket</th>
                                        {kolomTerlihat.map((c) => (
                                            <th key={c.id} title={c.description ?? undefined}>
                                                <span className='plus-kolom-kepala'>
                                                    {c.name}
                                                    {isAdmin ? (
                                                        <EditColumnDialog column={c} onSuccess={segarkan} />
                                                    ) : null}
                                                </span>
                                            </th>
                                        ))}
                                        <th>Terakhir diubah</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tampil.map((row) => (
                                        <tr key={row.id}>
                                            <td>
                                                <a className='plus-row-link' href={`/plus/pekerjaan/${row.id}`}>
                                                    {row.nama_paket}
                                                </a>
                                                {row.kegiatan?.nama_sub_kegiatan ? (
                                                    <div className='plus-cell-sub'>
                                                        {row.kegiatan.nama_sub_kegiatan}
                                                    </div>
                                                ) : null}
                                            </td>
                                            {kolomTerlihat.map((c) => {
                                                const status = row.checklist[c.id]
                                                const tercentang = Boolean(status?.is_checked)
                                                return (
                                                    <td key={c.id}>
                                                        <input
                                                            type='checkbox'
                                                            className='plus-centang-besar'
                                                            checked={tercentang}
                                                            disabled={toggleMutation.isPending}
                                                            aria-label={`${c.name} untuk ${row.nama_paket}`}
                                                            title={
                                                                status?.checked_by_name
                                                                    ? `Oleh ${status.checked_by_name} · ${waktuSingkat(status.updated_at ?? status.checked_at)}`
                                                                    : undefined
                                                            }
                                                            onChange={() => toggle(row.id, c.id, tercentang)}
                                                        />
                                                    </td>
                                                )
                                            })}
                                            <td>
                                                {waktuSingkat(row.last_updated_at)}
                                                {row.last_updated_by_name ? (
                                                    <div className='plus-cell-sub'>
                                                        oleh {row.last_updated_by_name}
                                                    </div>
                                                ) : null}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <PagerPlus
                            halaman={halamanTampil}
                            totalHalaman={totalHalaman}
                            dari={dari}
                            sampai={sampai}
                            total={tersaring.length}
                            satuan='paket'
                            onHalaman={(p) => ubah({ page: p === 1 ? undefined : p })}
                        />
                    </>
                )}
            </section>

            <section className='plus-card plus-card-daftar' aria-label='Riwayat checklist'>
                <div className='plus-seksi-judul'>
                    <div>
                        <h2>
                            <History size={17} aria-hidden='true' /> Riwayat Perubahan
                        </h2>
                        <p>
                            {angka(riwayatTersaring.length)} perubahan paket {lingkupLabel} dari 500
                            perubahan terakhir TA {tahunAnggaran}
                        </p>
                    </div>
                </div>
                <div className='plus-list-bar'>
                    <CariPlus
                        nilai={riwayatQ}
                        onCommit={(baru) => ubah({ riwayatQ: baru || undefined, riwayatPage: undefined })}
                        label='Cari riwayat checklist'
                        placeholder='Cari paket, kolom, atau pengubah…'
                    />
                </div>
                {riwayatQuery.isLoading || !lingkup.siap ? (
                    <div className='plus-skeleton-list' aria-label='Memuat riwayat checklist'>
                        {Array.from({ length: 3 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : riwayatQuery.isError ? (
                    <PesanErrorPlus
                        error={riwayatQuery.error}
                        fallback='Riwayat checklist gagal dimuat.'
                        onRetry={() => void riwayatQuery.refetch()}
                    />
                ) : riwayatTersaring.length === 0 ? (
                    <div className='plus-empty'>
                        <p>Belum ada riwayat perubahan checklist untuk {lingkupLabel}.</p>
                    </div>
                ) : (
                    <>
                        <div className='plus-table-wrap'>
                            <table className='plus-table plus-table-paket'>
                                <thead>
                                    <tr>
                                        <th>Waktu</th>
                                        <th>Pekerjaan</th>
                                        <th>Kolom checklist</th>
                                        <th>Status</th>
                                        <th>Diubah oleh</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {riwayatPager.tampil.map((item) => (
                                        <tr key={item.id}>
                                            <td>{waktuSingkat(item.created_at)}</td>
                                            <td>
                                                {item.pekerjaan_nama ?? `Paket #${item.pekerjaan_id}`}
                                                {item.kegiatan ? (
                                                    <div className='plus-cell-sub'>{item.kegiatan}</div>
                                                ) : null}
                                            </td>
                                            <td>{item.checklist_item_name ?? '—'}</td>
                                            <td>
                                                <span className={`plus-chip ${item.is_checked ? 'ok' : 'muted'}`}>
                                                    {item.is_checked ? 'Tercentang' : 'Dihapus'}
                                                </span>
                                            </td>
                                            <td>{item.user_name ?? '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <PagerPlus
                            halaman={riwayatPager.halamanTampil}
                            totalHalaman={riwayatPager.totalHalaman}
                            dari={riwayatPager.dari}
                            sampai={riwayatPager.sampai}
                            total={riwayatTersaring.length}
                            satuan='perubahan'
                            onHalaman={(p) => ubah({ riwayatPage: p === 1 ? undefined : p })}
                        />
                    </>
                )}
            </section>
        </PlusShell>
    )
}
