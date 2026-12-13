import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    MessageSquare,
    Pencil,
    PlusCircle,
    Save,
    Send,
    Trash2,
    X,
} from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { getTiketList } from '@/features/tiket/api/tiket'
import {
    useBulkUpdateTiket,
    useCreateTiketComment,
    useDeleteTiket,
    useTiketDetail,
} from '@/features/tiket/hooks/useTiket'
import { createTiket, updateTiket } from '@/features/tiket/api/tiket'
import type {
    Tiket,
    TiketKategori,
    TiketPrioritas,
    TiketStatus,
} from '@/features/tiket/types'
import { PlusShell } from '@/features/plus/plus-shell'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, labelBidangPenuh, tanggalSingkat, useJudulPlus } from '@/features/plus/format'
import { paginasiKlien } from '@/features/plus/progres-laporan-bidang'
import { usePaketBidang } from '@/features/plus/use-paket-bidang'
import { CariPlus, PagerPlus } from '@/features/plus/paket-shared'
import { ringkasTiket, saringTiketBidang } from '@/features/plus/lapangan-bidang'
import { useIdLingkupPaket, usePeranPlus } from '@/features/plus/lapangan-hooks'

export type PlusTiketSearch = {
    bidang?: string
    q?: string
    status?: 'aktif' | TiketStatus | 'semua'
    kategori?: TiketKategori
    tiket?: number
    page?: number
}

const PER_HALAMAN = 20

const STATUS_LABEL: Record<TiketStatus, string> = {
    open: 'Open',
    pending: 'Pending',
    closed: 'Closed',
}
const KATEGORI_LABEL: Record<TiketKategori, string> = {
    bug: 'Bug',
    request: 'Permintaan',
    lapangan: 'Lapangan',
    document: 'Dokumen',
    other: 'Lainnya',
}
const PRIORITAS_LABEL: Record<TiketPrioritas, string> = {
    low: 'Rendah',
    medium: 'Sedang',
    high: 'Tinggi',
}
const SARAN_SUBJEK = [
    'Nama Pekerjaan Belum Muncul',
    'Upload Foto Gagal',
    'Tidak Bisa Menambahkan Penerima',
    'Lokasi Desa/Kecamatan Tidak Muncul',
    'Permasalahan di lapangan',
    'Permohonan NPHD',
    'Request BAP',
    'Ringkasan Kontrak',
    'Addendum Kontrak',
]

function ChipStatus({ status }: { status: TiketStatus }) {
    return (
        <span className={`plus-chip ${status === 'closed' ? 'ok' : status === 'pending' ? 'warn' : 'muted'}`}>
            {status === 'closed' ? (
                <CheckCircle2 size={12} aria-hidden='true' />
            ) : (
                <Clock size={12} aria-hidden='true' />
            )}
            {STATUS_LABEL[status]}
        </span>
    )
}

/**
 * Tiket & Laporan di arumanis+ (klasik /tiket).
 *
 * Lingkup bidang: endpoint klasik tidak membawa bidang; non-admin menerima
 * tiketnya sendiri dari server, admin semua. Di plus daftar disaring irisan
 * id paket bidang lingkup (TA aktif): tiket terkait paket bidang lain
 * disembunyikan, tiket umum tanpa paket tetap tampil untuk pemiliknya.
 * Form buat/ubah non-admin hanya bisa mengaitkan paket bidangnya. Admin
 * dengan filter bidang aktif hanya melihat tiket paket bidang itu.
 * Penegakan server-side endpoint klasik = follow-up backend.
 */
export function PlusTiket({ search }: { search: PlusTiketSearch }) {
    useJudulPlus('arumanis+ — Tiket & Laporan')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const { isAdmin } = usePeranPlus()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const status = search.status ?? 'aktif'
    const kategori = search.kategori
    const page = search.page && search.page > 0 ? search.page : 1

    const queryClient = useQueryClient()
    const [editing, setEditing] = useState<Tiket | null>(null)
    const [formKey, setFormKey] = useState(0)
    const [menghapus, setMenghapus] = useState<Tiket | null>(null)
    const [terpilih, setTerpilih] = useState<Set<number>>(new Set())

    const ubah = (patch: Partial<PlusTiketSearch>) => {
        const berikut: PlusTiketSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/tiket', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/tiket',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const lingkup = useIdLingkupPaket(aktif)
    // Opsi paket form non-admin: paket bidang lingkup (query yang sama
    // dengan irisan lingkup, ter-dedupe react-query).
    const paketForm = usePaketBidang({
        tahun: lingkup.tahunAnggaran,
        akses,
        aktif,
        enabled: !isAdmin && !belumDitugaskan,
    })

    const tiketQuery = useQuery({
        queryKey: ['tiket', 'list', 'plus'],
        queryFn: async () => {
            const semua: Tiket[] = []
            for (let p = 1; p <= 5; p++) {
                const res = await getTiketList({ page: p, per_page: 100 })
                semua.push(...(res.data ?? []))
                if (!res.meta || p >= res.meta.last_page) break
            }
            return semua
        },
        enabled: !belumDitugaskan,
        staleTime: 30_000,
    })

    const dalamLingkup = useMemo(
        () =>
            saringTiketBidang(
                tiketQuery.data ?? [],
                lingkup.idLingkup,
                // Tiket umum: milik sendiri untuk user terbatas; admin yang
                // memfilter satu bidang tidak menyertakannya.
                !(isAdmin && aktif !== null),
            ),
        [tiketQuery.data, lingkup.idLingkup, isAdmin, aktif],
    )
    const ringkas = useMemo(() => ringkasTiket(dalamLingkup), [dalamLingkup])

    const tersaring = useMemo(() => {
        const term = q.trim().toLowerCase()
        return dalamLingkup.filter((t) => {
            if (status === 'aktif' && t.status === 'closed') return false
            if (status !== 'aktif' && status !== 'semua' && t.status !== status) return false
            if (kategori && t.kategori !== kategori) return false
            if (!term) return true
            return [t.subjek, t.deskripsi, t.user?.name, t.pekerjaan?.nama_paket]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(term)
        })
    }, [dalamLingkup, q, status, kategori])

    const { tampil, halamanTampil, totalHalaman, dari, sampai } = paginasiKlien(
        tersaring,
        page,
        PER_HALAMAN,
    )
    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const memuat = tiketQuery.isLoading || !lingkup.siap
    const adaFilter = Boolean(
        (aktif && !akses.satuBidang) || q.trim() || status !== 'aktif' || kategori,
    )

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        setTerpilih(new Set())
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }
    const resetFilter = () =>
        void navigate({
            to: '/plus/tiket',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [{ kunci: 'bidang', label: labelBidangPenuh(aktif), onCabut: () => ubah({ bidang: undefined }) }]
            : []),
        ...(q.trim()
            ? [{ kunci: 'q', label: `Pencarian “${q.trim()}”`, onCabut: () => ubah({ q: undefined }) }]
            : []),
        ...(status !== 'aktif'
            ? [
                  {
                      kunci: 'status',
                      label: status === 'semua' ? 'Semua status' : STATUS_LABEL[status],
                      onCabut: () => ubah({ status: undefined }),
                  },
              ]
            : []),
        ...(kategori
            ? [
                  {
                      kunci: 'kategori',
                      label: KATEGORI_LABEL[kategori],
                      onCabut: () => ubah({ kategori: undefined }),
                  },
              ]
            : []),
    ]

    const hapusMutation = useDeleteTiket()
    const bulkMutation = useBulkUpdateTiket()
    const bulkStatus = (s: TiketStatus) => {
        const ids = [...terpilih]
        if (ids.length === 0) return
        bulkMutation.mutate(
            { ids, status: s },
            {
                onSuccess: () => {
                    toast.success(`${ids.length} tiket diubah menjadi ${STATUS_LABEL[s]}`)
                    setTerpilih(new Set())
                },
                onError: (e) => toast.error(getApiErrorMessage(e, 'Gagal melakukan update massal')),
            },
        )
    }

    const detailId = search.tiket
    const detailDariDaftar = detailId ? dalamLingkup.find((t) => t.id === detailId) : undefined
    const detailQuery = useTiketDetail(detailId ?? 0, Boolean(detailId) && !detailDariDaftar && !memuat)
    // Hook resource klasik tidak membawa tipe respons detail; bentuknya { data: Tiket }.
    const detailMentah =
        detailDariDaftar ?? (detailQuery.data as { data: Tiket } | undefined)?.data
    const detailDiLuarLingkup =
        detailMentah != null &&
        saringTiketBidang([detailMentah], lingkup.idLingkup, !(isAdmin && aktif !== null)).length === 0
    const detail = detailDiLuarLingkup ? undefined : detailMentah

    return (
        <PlusShell
            nav='tiket'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Tiket &amp; Laporan</b>
                    <span>
                        {memuat
                            ? 'memuat tiket…'
                            : `${angka(ringkas.open + ringkas.pending)} tiket aktif · ${lingkupLabel}`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Tiket &amp; Laporan</h1>
                    <p aria-live='polite'>
                        {isAdmin
                            ? `Kelola laporan bug dan permintaan pengawas lapangan untuk ${lingkupLabel}.`
                            : `Laporkan kendala atau permintaan terkait pekerjaan ${lingkupLabel}. Tiket terkait paket bidang lain tidak ditampilkan di sini.`}
                    </p>
                </div>
            </header>

            <section className='plus-kpi plus-sipd-kpi' aria-label='Ringkasan tiket'>
                <div className='plus-card'>
                    <small>
                        <MessageSquare size={13} aria-hidden='true' /> Tiket aktif
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(ringkas.open + ringkas.pending)}
                    </div>
                    <div className='plus-sub'>
                        {angka(ringkas.open)} open · {angka(ringkas.pending)} pending · {lingkupLabel}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>
                        <AlertTriangle size={13} aria-hidden='true' /> Prioritas tinggi
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(ringkas.prioritasTinggiAktif)}
                    </div>
                    <div className='plus-sub'>tiket aktif berprioritas tinggi</div>
                </div>
                <div className='plus-card'>
                    <small>
                        <CheckCircle2 size={13} aria-hidden='true' /> Selesai
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(ringkas.closed)}
                    </div>
                    <div className='plus-sub'>tiket closed dalam lingkup</div>
                </div>
            </section>

            <div className='plus-dua-kolom'>
                <section className='plus-card' aria-label='Formulir tiket'>
                    <FormTiketPlus
                        key={`${editing?.id ?? 'baru'}-${formKey}`}
                        editing={editing}
                        isAdmin={isAdmin}
                        paketOpsi={paketForm.rows}
                        onSelesai={() => {
                            setEditing(null)
                            setFormKey((k) => k + 1)
                            void queryClient.invalidateQueries({ queryKey: ['tiket'] })
                        }}
                        onBatal={() => setEditing(null)}
                    />
                </section>

                <section className='plus-card plus-card-daftar' aria-label='Daftar tiket'>
                    <div className='plus-seksi-judul'>
                        <div>
                            <h2>{isAdmin ? 'Semua Tiket' : 'Tiket Anda'}</h2>
                            <p>{angka(tersaring.length)} dari {angka(dalamLingkup.length)} tiket dalam lingkup</p>
                        </div>
                        {isAdmin && terpilih.size > 0 ? (
                            <div className='plus-aksi-baris' aria-label='Aksi massal'>
                                {(['open', 'pending', 'closed'] as TiketStatus[]).map((s) => (
                                    <button
                                        key={s}
                                        type='button'
                                        className='plus-btn plus-btn-kecil'
                                        disabled={bulkMutation.isPending}
                                        onClick={() => bulkStatus(s)}
                                    >
                                        {STATUS_LABEL[s]} ({terpilih.size})
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <PlusFilterBar chipAktif={chipAktif} onReset={adaFilter ? resetFilter : undefined}>
                        <div className='plus-list-bar'>
                            <CariPlus
                                nilai={q}
                                onCommit={(baru) => ubah({ q: baru || undefined })}
                                label='Cari tiket'
                                placeholder='Cari subjek, deskripsi, pelapor, paket…'
                            />
                            <label className='plus-filter-label'>
                                Kategori
                                <select
                                    className='plus-sipd-select'
                                    value={kategori ?? ''}
                                    onChange={(e) =>
                                        ubah({
                                            kategori: (e.target.value || undefined) as TiketKategori | undefined,
                                        })
                                    }
                                >
                                    <option value=''>Semua kategori</option>
                                    {(Object.keys(KATEGORI_LABEL) as TiketKategori[]).map((k) => (
                                        <option key={k} value={k}>
                                            {KATEGORI_LABEL[k]}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <div className='plus-filter-chips plus-list-bar-kedua' aria-label='Filter status tiket'>
                            {(
                                [
                                    ['aktif', 'Aktif'],
                                    ['open', 'Open'],
                                    ['pending', 'Pending'],
                                    ['closed', 'Closed'],
                                    ['semua', 'Semua'],
                                ] as [NonNullable<PlusTiketSearch['status']>, string][]
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    type='button'
                                    className={`plus-chip plus-chip-btn${status === key ? ' ok' : ''}`}
                                    aria-pressed={status === key}
                                    onClick={() => ubah({ status: key === 'aktif' ? undefined : key })}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </PlusFilterBar>

                    {memuat ? (
                        <div className='plus-skeleton-list' aria-label='Memuat daftar tiket'>
                            {Array.from({ length: 5 }).map((_, i) => (
                                <span key={i} className='plus-skeleton plus-skeleton-blok' />
                            ))}
                        </div>
                    ) : tiketQuery.isError ? (
                        <PesanErrorPlus
                            error={tiketQuery.error}
                            fallback='Daftar tiket gagal dimuat.'
                            onRetry={() => void tiketQuery.refetch()}
                        />
                    ) : tersaring.length === 0 ? (
                        <div className='plus-empty'>
                            <p>
                                {dalamLingkup.length === 0
                                    ? `Belum ada tiket untuk ${lingkupLabel}.`
                                    : 'Tidak ada tiket yang cocok dengan filter ini.'}
                            </p>
                            {adaFilter ? (
                                <button type='button' className='plus-btn' onClick={resetFilter}>
                                    Reset semua filter
                                </button>
                            ) : null}
                        </div>
                    ) : (
                        <>
                            <div className='plus-table-wrap'>
                                <table className='plus-table plus-table-paket'>
                                    <thead>
                                        <tr>
                                            {isAdmin ? (
                                                <th aria-label='Pilih tiket'>
                                                    <input
                                                        type='checkbox'
                                                        className='plus-centang-besar'
                                                        aria-label='Pilih semua tiket tampil'
                                                        checked={tampil.length > 0 && tampil.every((t) => terpilih.has(t.id))}
                                                        onChange={(e) =>
                                                            setTerpilih(
                                                                e.target.checked
                                                                    ? new Set(tampil.map((t) => t.id))
                                                                    : new Set(),
                                                            )
                                                        }
                                                    />
                                                </th>
                                            ) : null}
                                            <th>Status</th>
                                            <th>Subjek &amp; deskripsi</th>
                                            <th>Kategori</th>
                                            <th>Prioritas</th>
                                            <th>Tanggal</th>
                                            <th className='num'>Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {tampil.map((t) => (
                                            <tr key={t.id}>
                                                {isAdmin ? (
                                                    <td>
                                                        <input
                                                            type='checkbox'
                                                            className='plus-centang-besar'
                                                            aria-label={`Pilih tiket ${t.subjek}`}
                                                            checked={terpilih.has(t.id)}
                                                            onChange={(e) =>
                                                                setTerpilih((prev) => {
                                                                    const next = new Set(prev)
                                                                    if (e.target.checked) next.add(t.id)
                                                                    else next.delete(t.id)
                                                                    return next
                                                                })
                                                            }
                                                        />
                                                    </td>
                                                ) : null}
                                                <td>
                                                    <ChipStatus status={t.status} />
                                                </td>
                                                <td>
                                                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                                                        {t.image_url ? (
                                                            <img className='plus-thumb' src={t.image_url} alt='' />
                                                        ) : null}
                                                        <div>
                                                            <b>{t.subjek}</b>
                                                            <div className='plus-cell-sub'>{t.deskripsi}</div>
                                                            {t.pekerjaan?.nama_paket ? (
                                                                <div className='plus-cell-sub'>
                                                                    Paket: {t.pekerjaan.nama_paket}
                                                                </div>
                                                            ) : t.pekerjaan_id == null ? (
                                                                <div className='plus-cell-sub'>Laporan umum (tanpa paket)</div>
                                                            ) : null}
                                                            {t.admin_notes ? (
                                                                <div className='plus-catatan-admin' style={{ marginTop: 6 }}>
                                                                    <b>Catatan admin:</b> {t.admin_notes}
                                                                </div>
                                                            ) : null}
                                                            {isAdmin && t.user?.name ? (
                                                                <div className='plus-cell-sub'>Oleh: {t.user.name}</div>
                                                            ) : null}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className='plus-chip muted'>{KATEGORI_LABEL[t.kategori] ?? t.kategori}</span>
                                                </td>
                                                <td>
                                                    {t.prioritas === 'high' ? (
                                                        <span className='plus-chip warn'>
                                                            <AlertTriangle size={12} aria-hidden='true' /> Tinggi
                                                        </span>
                                                    ) : (
                                                        PRIORITAS_LABEL[t.prioritas]
                                                    )}
                                                </td>
                                                <td>{tanggalSingkat(t.created_at)}</td>
                                                <td className='num'>
                                                    <div className='plus-aksi-baris'>
                                                        <button
                                                            type='button'
                                                            className='plus-ikon-btn'
                                                            title='Diskusi & detail'
                                                            aria-label={`Diskusi tiket ${t.subjek}`}
                                                            onClick={() => ubah({ tiket: t.id })}
                                                        >
                                                            <MessageSquare size={16} aria-hidden='true' />
                                                        </button>
                                                        {isAdmin || t.status === 'open' ? (
                                                            <button
                                                                type='button'
                                                                className='plus-ikon-btn'
                                                                title={isAdmin ? 'Review tiket' : 'Edit tiket'}
                                                                aria-label={`Edit tiket ${t.subjek}`}
                                                                onClick={() => setEditing(t)}
                                                            >
                                                                <Pencil size={16} aria-hidden='true' />
                                                            </button>
                                                        ) : null}
                                                        <button
                                                            type='button'
                                                            className='plus-ikon-btn bahaya'
                                                            title='Hapus tiket'
                                                            aria-label={`Hapus tiket ${t.subjek}`}
                                                            disabled={!isAdmin && t.status !== 'open'}
                                                            onClick={() => setMenghapus(t)}
                                                        >
                                                            <Trash2 size={16} aria-hidden='true' />
                                                        </button>
                                                    </div>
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
                                satuan='tiket'
                                onHalaman={(p) => ubah({ page: p === 1 ? undefined : p })}
                            />
                        </>
                    )}
                    <p className='plus-footnote'>
                        Lingkup bidang dihitung dari paket TA {lingkup.tahunAnggaran}; tiket terkait paket
                        tahun anggaran lain tetap tersedia di halaman Tiket klasik.
                    </p>
                </section>
            </div>

            <Dialog
                open={detailId != null}
                onOpenChange={(open) => {
                    if (!open) ubah({ tiket: undefined })
                }}
            >
                <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
                    {detail ? (
                        <DetailTiketPlus tiket={detail} onKomentar={() => void tiketQuery.refetch()} />
                    ) : detailDiLuarLingkup ? (
                        <>
                            <DialogHeader>
                                <DialogTitle>Tiket di luar bidang Anda</DialogTitle>
                            </DialogHeader>
                            <p>
                                Tiket ini terkait paket di luar {lingkupLabel}, jadi detailnya tidak
                                ditampilkan di arumanis+.
                            </p>
                        </>
                    ) : (
                        <>
                            <DialogHeader>
                                <DialogTitle>Memuat tiket…</DialogTitle>
                            </DialogHeader>
                            {detailQuery.isError ? (
                                <PesanErrorPlus
                                    error={detailQuery.error}
                                    fallback='Detail tiket gagal dimuat.'
                                    onRetry={() => void detailQuery.refetch()}
                                />
                            ) : (
                                <div className='plus-skeleton-list' aria-label='Memuat detail tiket'>
                                    <span className='plus-skeleton plus-skeleton-blok' />
                                </div>
                            )}
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={menghapus !== null}
                onOpenChange={(open) => {
                    if (!open) setMenghapus(null)
                }}
                title='Hapus tiket ini?'
                desc='Tiket dan diskusinya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.'
                confirmText='Hapus'
                destructive
                isLoading={hapusMutation.isPending}
                handleConfirm={() => {
                    if (!menghapus) return
                    hapusMutation.mutate(menghapus.id, {
                        onSuccess: () => setMenghapus(null),
                    })
                }}
            />
        </PlusShell>
    )
}

function FormTiketPlus({
    editing,
    isAdmin,
    paketOpsi,
    onSelesai,
    onBatal,
}: {
    editing: Tiket | null
    isAdmin: boolean
    paketOpsi: { id: number; nama_paket: string }[]
    onSelesai: () => void
    onBatal: () => void
}) {
    const [subjek, setSubjek] = useState(editing?.subjek ?? '')
    const [deskripsi, setDeskripsi] = useState(editing?.deskripsi ?? '')
    const [kategori, setKategori] = useState<TiketKategori>(editing?.kategori ?? 'other')
    const [prioritas, setPrioritas] = useState<TiketPrioritas>(editing?.prioritas ?? 'medium')
    const [pekerjaanId, setPekerjaanId] = useState<string>(
        editing?.pekerjaan_id != null ? String(editing.pekerjaan_id) : '',
    )
    const [statusAdmin, setStatusAdmin] = useState<TiketStatus>(editing?.status ?? 'open')
    const [catatanAdmin, setCatatanAdmin] = useState(editing?.admin_notes ?? '')
    const [file, setFile] = useState<File | null>(null)
    const [pratinjau, setPratinjau] = useState<string | null>(editing?.image_url ?? null)
    const [menyimpan, setMenyimpan] = useState(false)
    const terkunci = !isAdmin && editing !== null && editing.status !== 'open'

    if (isAdmin && !editing) {
        return (
            <>
                <div className='plus-seksi-judul'>
                    <div>
                        <h2>Review Tiket</h2>
                        <p>Pilih tiket di daftar untuk mengubah status dan memberi catatan admin.</p>
                    </div>
                </div>
                <div className='plus-empty'>
                    <p>Belum ada tiket dipilih.</p>
                </div>
            </>
        )
    }

    const kirim = async (e: React.FormEvent) => {
        e.preventDefault()
        const data = new FormData()
        setMenyimpan(true)
        try {
            if (isAdmin) {
                if (!editing) return
                data.append('status', statusAdmin)
                data.append('admin_notes', catatanAdmin)
                await updateTiket(editing.id, data)
                toast.success('Tiket berhasil diperbarui')
            } else {
                if (!subjek.trim() || !deskripsi.trim()) {
                    toast.error('Silakan isi subjek dan deskripsi')
                    return
                }
                data.append('subjek', subjek.trim())
                data.append('deskripsi', deskripsi.trim())
                data.append('kategori', kategori)
                data.append('prioritas', prioritas)
                if (pekerjaanId) data.append('pekerjaan_id', pekerjaanId)
                if (file) data.append('attachment', file)
                if (editing) {
                    await updateTiket(editing.id, data)
                    toast.success('Tiket berhasil diperbarui')
                } else {
                    await createTiket(data)
                    toast.success('Tiket berhasil diajukan')
                }
            }
            onSelesai()
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menyimpan tiket'))
        } finally {
            setMenyimpan(false)
        }
    }

    return (
        <>
            <div className='plus-seksi-judul'>
                <div>
                    <h2>
                        {isAdmin ? 'Review Tiket' : editing ? 'Edit Tiket' : 'Buat Tiket Baru'}
                    </h2>
                    <p>
                        {isAdmin
                            ? 'Berikan catatan admin dan ubah status tiket dari pengawas.'
                            : 'Laporkan kendala, bug, atau permintaan terkait pekerjaan bidang Anda.'}
                    </p>
                </div>
                {editing ? <PlusCircle size={20} aria-hidden='true' /> : null}
            </div>
            <form className='plus-form' onSubmit={(e) => void kirim(e)}>
                {isAdmin && editing ? (
                    <>
                        <div className='plus-catatan-admin'>
                            <b>{editing.subjek}</b>
                            <div className='plus-cell-sub'>
                                Oleh: {editing.user?.name ?? '—'} · {KATEGORI_LABEL[editing.kategori]}
                            </div>
                            <p style={{ margin: '6px 0 0' }}>{editing.deskripsi}</p>
                        </div>
                        <label className='plus-field'>
                            Update status
                            <select
                                className='plus-input'
                                value={statusAdmin}
                                onChange={(e) => setStatusAdmin(e.target.value as TiketStatus)}
                            >
                                <option value='open'>Open (Menunggu)</option>
                                <option value='pending'>Pending (Dalam Proses)</option>
                                <option value='closed'>Closed (Selesai)</option>
                            </select>
                        </label>
                        <label className='plus-field'>
                            Catatan admin (akan dilihat pengawas)
                            <textarea
                                className='plus-input'
                                value={catatanAdmin}
                                onChange={(e) => setCatatanAdmin(e.target.value)}
                                placeholder='Berikan jawaban atau catatan untuk pengawas…'
                                rows={3}
                            />
                        </label>
                    </>
                ) : (
                    <>
                        <div className='plus-field'>
                            Subjek *
                            <div className='plus-saran'>
                                {SARAN_SUBJEK.map((saran) => (
                                    <button
                                        key={saran}
                                        type='button'
                                        disabled={terkunci}
                                        onClick={() => setSubjek(saran)}
                                    >
                                        {saran}
                                    </button>
                                ))}
                            </div>
                            <input
                                className='plus-input'
                                value={subjek}
                                onChange={(e) => setSubjek(e.target.value)}
                                placeholder='Apa kendala Anda?'
                                required
                                disabled={terkunci}
                            />
                        </div>
                        <div className='plus-form-grid'>
                            <label className='plus-field'>
                                Kategori
                                <select
                                    className='plus-input'
                                    value={kategori}
                                    onChange={(e) => setKategori(e.target.value as TiketKategori)}
                                    disabled={terkunci}
                                >
                                    <option value='bug'>Bug / Error Aplikasi</option>
                                    <option value='request'>Permintaan Pekerjaan</option>
                                    <option value='lapangan'>Permasalahan Lapangan</option>
                                    <option value='document'>Request Dokumen</option>
                                    <option value='other'>Lainnya</option>
                                </select>
                            </label>
                            <label className='plus-field'>
                                Prioritas
                                <select
                                    className='plus-input'
                                    value={prioritas}
                                    onChange={(e) => setPrioritas(e.target.value as TiketPrioritas)}
                                    disabled={terkunci}
                                >
                                    <option value='low'>Rendah</option>
                                    <option value='medium'>Sedang</option>
                                    <option value='high'>Tinggi</option>
                                </select>
                            </label>
                        </div>
                        <label className='plus-field'>
                            Terkait paket (opsional, hanya paket bidang Anda)
                            <select
                                className='plus-input'
                                value={pekerjaanId}
                                onChange={(e) => setPekerjaanId(e.target.value)}
                                disabled={terkunci}
                            >
                                <option value=''>Laporan umum (tanpa paket)</option>
                                {editing?.pekerjaan_id != null &&
                                !paketOpsi.some((p) => p.id === editing.pekerjaan_id) ? (
                                    <option value={editing.pekerjaan_id}>
                                        {editing.pekerjaan?.nama_paket ?? `Paket #${editing.pekerjaan_id}`}
                                    </option>
                                ) : null}
                                {paketOpsi.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.nama_paket}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className='plus-field'>
                            Deskripsi detail *
                            <textarea
                                className='plus-input'
                                value={deskripsi}
                                onChange={(e) => setDeskripsi(e.target.value)}
                                placeholder='Contoh: Nama Pekerjaan [Nama], Lokasi [Lokasi], Desa [Desa], Kecamatan [Kecamatan] belum muncul di sistem…'
                                rows={4}
                                required
                                disabled={terkunci}
                            />
                        </label>
                        <label className='plus-field'>
                            Lampiran (foto / screenshot)
                            <input
                                className='plus-input'
                                type='file'
                                accept='image/*'
                                disabled={terkunci}
                                onChange={(e) => {
                                    const f = e.target.files?.[0] ?? null
                                    setFile(f)
                                    setPratinjau(f ? URL.createObjectURL(f) : (editing?.image_url ?? null))
                                }}
                            />
                        </label>
                        {pratinjau ? (
                            <div>
                                <img className='plus-thumb-besar' src={pratinjau} alt='Pratinjau lampiran' />
                                {!terkunci ? (
                                    <div className='plus-form-aksi' style={{ justifyContent: 'flex-start', marginTop: 8 }}>
                                        <button
                                            type='button'
                                            className='plus-btn plus-btn-kecil'
                                            onClick={() => {
                                                setFile(null)
                                                setPratinjau(editing?.image_url ?? null)
                                            }}
                                        >
                                            <X size={14} aria-hidden='true' /> Hapus pilihan file
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        ) : null}
                        {editing?.admin_notes ? (
                            <div className='plus-catatan-admin'>
                                <b>Catatan admin:</b> {editing.admin_notes}
                            </div>
                        ) : null}
                    </>
                )}
                <div className='plus-form-aksi'>
                    {editing ? (
                        <button type='button' className='plus-btn' onClick={onBatal} disabled={menyimpan}>
                            <X size={15} aria-hidden='true' /> Batal
                        </button>
                    ) : null}
                    <button type='submit' className='plus-btn plus-btn-primary' disabled={menyimpan}>
                        <Save size={15} aria-hidden='true' />
                        {menyimpan
                            ? 'Memproses…'
                            : isAdmin
                              ? 'Update Status & Catatan'
                              : editing
                                ? 'Update Tiket'
                                : 'Kirim Tiket'}
                    </button>
                </div>
            </form>
        </>
    )
}

function DetailTiketPlus({ tiket, onKomentar }: { tiket: Tiket; onKomentar: () => void }) {
    const [pesan, setPesan] = useState('')
    const komentarMutation = useCreateTiketComment()
    const komentar = tiket.comments ?? []

    return (
        <>
            <DialogHeader>
                <DialogTitle>{tiket.subjek}</DialogTitle>
            </DialogHeader>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <ChipStatus status={tiket.status} />
                <span className='plus-chip muted'>{KATEGORI_LABEL[tiket.kategori]}</span>
                <span className='plus-chip muted'>Prioritas {PRIORITAS_LABEL[tiket.prioritas]}</span>
            </div>
            <div className='plus-detail-grid'>
                <div>
                    <h4>Deskripsi</h4>
                    <p>{tiket.deskripsi}</p>
                    {tiket.admin_notes ? (
                        <div className='plus-catatan-admin' style={{ marginTop: 10 }}>
                            <b>Catatan admin:</b> {tiket.admin_notes}
                        </div>
                    ) : null}
                </div>
                <div>
                    <h4>Pelapor</h4>
                    <p>{tiket.user?.name ?? '—'}</p>
                    <h4 style={{ marginTop: 12 }}>Dibuat</h4>
                    <p>
                        {new Date(tiket.created_at).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                        })}
                    </p>
                    {tiket.pekerjaan?.nama_paket ? (
                        <>
                            <h4 style={{ marginTop: 12 }}>Terkait pekerjaan</h4>
                            <p>
                                <a className='plus-row-link' href={`/plus/pekerjaan/${tiket.pekerjaan.id}`}>
                                    {tiket.pekerjaan.nama_paket}
                                </a>
                            </p>
                        </>
                    ) : null}
                    {tiket.image_url ? (
                        <>
                            <h4 style={{ marginTop: 12 }}>Lampiran</h4>
                            <a href={tiket.image_url} target='_blank' rel='noreferrer'>
                                <img className='plus-thumb-besar' src={tiket.image_url} alt='Lampiran tiket' />
                            </a>
                        </>
                    ) : null}
                </div>
            </div>
            <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <MessageSquare size={16} aria-hidden='true' /> Diskusi &amp; Balasan
            </h3>
            {komentar.length === 0 ? (
                <p className='plus-cell-sub'>Belum ada balasan.</p>
            ) : (
                <div className='plus-komentar'>
                    {komentar.map((k) => {
                        const dariAdmin = k.user?.roles?.some((r) => r.name === 'admin')
                        return (
                            <div key={k.id} className={`plus-komentar-item${dariAdmin ? ' admin' : ''}`}>
                                <small>
                                    {k.user?.name ?? 'Pengguna'} ·{' '}
                                    {new Date(k.created_at).toLocaleString('id-ID', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}
                                </small>
                                {k.message}
                            </div>
                        )
                    })}
                </div>
            )}
            <form
                className='plus-form'
                onSubmit={(e) => {
                    e.preventDefault()
                    if (!pesan.trim()) return
                    komentarMutation.mutate(
                        { tiketId: tiket.id, message: pesan.trim() },
                        {
                            onSuccess: () => {
                                setPesan('')
                                toast.success('Komentar terkirim')
                                onKomentar()
                            },
                            onError: (err) =>
                                toast.error(getApiErrorMessage(err, 'Gagal mengirim komentar')),
                        },
                    )
                }}
            >
                <label className='plus-field'>
                    Balasan
                    <textarea
                        className='plus-input'
                        value={pesan}
                        onChange={(e) => setPesan(e.target.value)}
                        placeholder='Tulis balasan atau komentar…'
                        rows={3}
                        disabled={komentarMutation.isPending}
                    />
                </label>
                <div className='plus-form-aksi'>
                    <button
                        type='submit'
                        className='plus-btn plus-btn-primary'
                        disabled={komentarMutation.isPending || !pesan.trim()}
                    >
                        <Send size={15} aria-hidden='true' /> Kirim Balasan
                    </button>
                </div>
            </form>
        </>
    )
}
