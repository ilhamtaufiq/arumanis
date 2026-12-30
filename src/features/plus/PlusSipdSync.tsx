import { useMemo, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, CheckSquare, Eye, RefreshCw, Search, Square, Unlink, X } from 'lucide-react'
import { toast } from 'sonner'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { createKegiatan, getAllKegiatan, updateKegiatan } from '@/features/kegiatan/api/kegiatan'
import { kegiatanKeys } from '@/features/kegiatan/hooks/useKegiatan'
import {
    buildApplyPayload,
    buildKegiatanSyncRows,
    countSyncSummary,
    isSipdHierarchyMissing,
    type KegiatanSyncFieldKey,
    type KegiatanSyncRow,
} from '@/features/sipd-renja/lib/kegiatan-sync'
import {
    batalAbaikanSync,
    catatAbaikanSync,
    getDaftarAbaikanSync,
} from '@/features/sipd-renja/api/sync-abaikan'
import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { angka, kodeBidangTampil, rupiah, useJudulPlus } from '@/features/plus/format'
import { bidangDariKodeSipd, saringItemSipd } from '@/features/plus/sipd-bidang'
import { ErrorSipdPlus, PlusSipdShell } from '@/features/plus/sipd-shared'
import { useSipdRenjaQuery } from '@/features/plus/sipd-hooks'
import '@/features/plus/plus.css'

export type PlusSipdSyncSearch = { bidang?: string }

type HasilBaris = { id: string; nama: string; aksi: string; ok: boolean; pesan: string }

function formatSel(value: string | number | null | undefined) {
    if (value == null || value === '') return '—'
    if (typeof value === 'number') return rupiah(value)
    return value
}

/**
 * Review sync sub kegiatan SIPD → master Program Kegiatan di arumanis+.
 * Alur sama dengan halaman klasik (susun review → pilih baris/field →
 * terapkan, tanpa auto-overwrite) memakai lib kegiatan-sync yang sama,
 * ditambah konfirmasi jumlah create/update, laporan hasil per baris, dan
 * lingkup bidang: non-admin hanya melihat/menerapkan baris bidangnya,
 * baris belum terpetakan hanya admin.
 */
export function PlusSipdSync({ search }: { search: PlusSipdSyncSearch }) {
    useJudulPlus('arumanis+ — Review Sync SIPD')
    const { tahunAnggaran } = useAppSettingsValues()
    const akses = useAksesBidang()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)

    const [cari, setCari] = useState('')
    const [rows, setRows] = useState<KegiatanSyncRow[] | null>(null)
    const [menerapkan, setMenerapkan] = useState(false)
    const [konfirmasi, setKonfirmasi] = useState(false)
    const [hasil, setHasil] = useState<HasilBaris[] | null>(null)
    const [konfirmasiAbaikan, setKonfirmasiAbaikan] = useState<{
        row: KegiatanSyncRow
        jenis: 'unsync' | 'abaikan'
    } | null>(null)
    const [memprosesAbaikan, setMemprosesAbaikan] = useState(false)

    const { query: renjaQuery, tahun } = useSipdRenjaQuery()
    const kegiatanQuery = useQuery({
        queryKey: [...kegiatanKeys.lists(), 'all', tahunAnggaran],
        queryFn: () => getAllKegiatan(tahunAnggaran || undefined),
        enabled: !!tahunAnggaran && akses.mode !== 'belum-ditugaskan',
        staleTime: 60_000,
    })

    const abaikanQuery = useQuery({
        queryKey: ['sipd-sync-abaikan', tahunAnggaran],
        queryFn: () => getDaftarAbaikanSync(tahunAnggaran as string),
        enabled: !!tahunAnggaran && akses.mode !== 'belum-ditugaskan',
        staleTime: 60_000,
    })

    const itemLingkup = useMemo(
        () => saringItemSipd(renjaQuery.data?.data ?? [], akses, aktif),
        [renjaQuery.data?.data, akses, aktif],
    )

    const susunReview = () => {
        const next = buildKegiatanSyncRows(itemLingkup, kegiatanQuery.data || [], {
            abaikan: abaikanQuery.data || [],
        })
        setRows(next)
        setHasil(null)
        setKonfirmasi(false)
        setKonfirmasiAbaikan(null)
        const s = countSyncSummary(next)
        toast.success(
            `Review siap: ${s.create} baru, ${s.update} update, ${s.unchanged} sama` +
                (s.diabaikan > 0 ? `, ${s.diabaikan} diabaikan` : ''),
        )
    }

    /** Muat ulang master + daftar abaikan, lalu susun ulang baris review. */
    const segarkanReview = async () => {
        const [kegiatan, abaikan] = await Promise.all([
            getAllKegiatan(tahunAnggaran || undefined),
            tahunAnggaran ? getDaftarAbaikanSync(tahunAnggaran) : Promise.resolve([]),
        ])
        await queryClient.invalidateQueries({ queryKey: kegiatanKeys.all })
        await queryClient.invalidateQueries({ queryKey: ['sipd-sync-abaikan'] })
        await queryClient.invalidateQueries({ queryKey: ['plus-ringkasan'] })
        await queryClient.invalidateQueries({ queryKey: ['plus-pekerjaan'] })
        await queryClient.invalidateQueries({ queryKey: ['plus-kontrak'] })
        setRows(buildKegiatanSyncRows(itemLingkup, kegiatan, { abaikan }))
    }

    const jalankanKonfirmasiAbaikan = async () => {
        if (!konfirmasiAbaikan) return
        const { row, jenis } = konfirmasiAbaikan
        setMemprosesAbaikan(true)
        try {
            const hasilAbaikan = await catatAbaikanSync({
                idSubBl: row.id_sub_bl,
                tahunAnggaran: row.tahun || (tahunAnggaran as string),
                kodeSubGiat: row.kode_sub_giat,
                namaSubKegiatan: row.sipd.nama_sub_kegiatan || null,
                subBidang: row.sipd.sub_bidang,
                kegiatanId: jenis === 'unsync' ? row.kegiatanId : null,
            })
            setKonfirmasiAbaikan(null)
            await segarkanReview()
            toast.success(
                hasilAbaikan.message ||
                    (jenis === 'unsync'
                        ? 'Kegiatan hasil sync dihapus dan sub kegiatan diabaikan'
                        : 'Sub kegiatan diabaikan'),
            )
        } catch (e) {
            // Pesan server (mis. penolakan karena masih ada pekerjaan) apa adanya.
            setKonfirmasiAbaikan(null)
            toast.error(e instanceof Error ? e.message : 'Gagal memproses sub kegiatan')
        } finally {
            setMemprosesAbaikan(false)
        }
    }

    const tampilkanLagi = async (row: KegiatanSyncRow) => {
        if (row.abaikanId == null) return
        setMemprosesAbaikan(true)
        try {
            const hasilBatal = await batalAbaikanSync(row.abaikanId)
            await segarkanReview()
            toast.success(
                hasilBatal.message || 'Sub kegiatan ditampilkan lagi pada sync berikutnya',
            )
        } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Gagal menampilkan lagi sub kegiatan')
        } finally {
            setMemprosesAbaikan(false)
        }
    }

    const displayRows = useMemo(() => {
        const list = rows || []
        const needle = cari.trim().toLowerCase()
        if (!needle) return list
        return list.filter((r) =>
            [r.sipd.nama_program, r.sipd.nama_kegiatan, r.sipd.nama_sub_kegiatan, r.kode_sub_giat, String(r.id_sub_bl)]
                .join(' ')
                .toLowerCase()
                .includes(needle),
        )
    }, [rows, cari])

    const summary = useMemo(() => countSyncSummary(rows || []), [rows])
    const terpilih = useMemo(
        () =>
            (rows || []).filter(
                (r) => r.selected && (r.action === 'create' || r.action === 'update'),
            ),
        [rows],
    )
    const jumlahCreate = terpilih.filter((r) => r.action === 'create').length
    const jumlahUpdate = terpilih.filter((r) => r.action === 'update').length
    const hierarchyMissingCount = useMemo(
        () => (rows || []).filter((r) => isSipdHierarchyMissing(r)).length,
        [rows],
    )

    const toggleRow = (id: string, selected: boolean) =>
        setRows((prev) => (prev || []).map((r) => (r.id === id ? { ...r, selected } : r)))
    const toggleField = (id: string, key: KegiatanSyncFieldKey, apply: boolean) =>
        setRows((prev) =>
            (prev || []).map((r) =>
                r.id !== id
                    ? r
                    : {
                          ...r,
                          fields: r.fields.map((f) =>
                              f.key === key && f.changed ? { ...f, apply } : f,
                          ),
                      },
            ),
        )
    const pilihSemuaBerubah = (selected: boolean) =>
        setRows((prev) =>
            (prev || []).map((r) =>
                r.action === 'create' || r.action === 'update' ? { ...r, selected } : r,
            ),
        )

    const terapkan = async () => {
        if (terpilih.length === 0) {
            toast.message('Tidak ada baris yang dipilih')
            return
        }
        setMenerapkan(true)
        setKonfirmasi(false)
        const hasilBaris: HasilBaris[] = []
        try {
            for (const row of terpilih) {
                const nama = row.sipd.nama_sub_kegiatan || `id_sub_bl ${row.id_sub_bl}`
                try {
                    if (row.action === 'create') {
                        const payload = buildApplyPayload(row)
                        if (!payload.nama_sub_kegiatan && !payload.nama_program) {
                            throw new Error('Nama sub kegiatan kosong')
                        }
                        await createKegiatan(payload as Parameters<typeof createKegiatan>[0])
                    } else if (row.action === 'update' && row.kegiatanId) {
                        const payload = buildApplyPayload(row)
                        await updateKegiatan(row.kegiatanId, payload)
                    }
                    hasilBaris.push({
                        id: row.id,
                        nama,
                        aksi: row.action === 'create' ? 'Buat baru' : 'Update',
                        ok: true,
                        pesan: 'Berhasil diterapkan',
                    })
                } catch (e) {
                    hasilBaris.push({
                        id: row.id,
                        nama,
                        aksi: row.action === 'create' ? 'Buat baru' : 'Update',
                        ok: false,
                        pesan: e instanceof Error ? e.message : 'Gagal diterapkan',
                    })
                }
            }
            setHasil(hasilBaris)
            const ok = hasilBaris.filter((h) => h.ok).length
            const gagal = hasilBaris.length - ok
            if (gagal === 0) toast.success(`${ok} baris berhasil diterapkan ke Program Kegiatan`)
            else toast.error(`${ok} berhasil, ${gagal} gagal — lihat laporan per baris di bawah`)

            // Refresh master + data plus yang bergantung padanya.
            await segarkanReview()
        } finally {
            setMenerapkan(false)
        }
    }

    const memuat = renjaQuery.isLoading || kegiatanQuery.isLoading || abaikanQuery.isLoading
    const siap = Boolean(renjaQuery.data && kegiatanQuery.data && !abaikanQuery.isLoading)

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        setRows(null)
        setHasil(null)
        setKonfirmasiAbaikan(null)
        void navigate({
            to: '/plus/sipd/sync-kegiatan',
            search: { bidang: aktif === bersih ? undefined : bersih },
        })
    }

    return (
        <PlusSipdShell
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Review sync SIPD</b>
                    <span>
                        {memuat
                            ? 'memuat…'
                            : `${angka(itemLingkup.length)} sub kegiatan · ${labelGabunganBidang(akses)}`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <p className='pd-crumb'>
                        <Link to='/plus/sipd' search={aktif ? { bidang: aktif } : {}}>
                            Sync SIPD
                        </Link>{' '}
                        / Review sync kegiatan
                    </p>
                    <h1>Review sync → Program Kegiatan</h1>
                    <p>
                        Bandingkan sub kegiatan SIPD Penganggaran dengan master Program Kegiatan
                        {tahun ? ` TA ${tahun}` : ''} untuk {labelGabunganBidang(akses)}. Pilih baris
                        dan field yang diubah — tidak ada auto-overwrite, dan tidak ada data berubah
                        sebelum Anda menekan Terapkan.
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <Link className='plus-btn' to='/plus/sipd' search={aktif ? { bidang: aktif } : {}}>
                        <ArrowLeft size={15} aria-hidden='true' /> Kembali ke Sync SIPD
                    </Link>
                </div>
            </header>

            <section className='plus-card' aria-label='Sumber data sync SIPD'>
                <h2>Sumber data</h2>
                <p className='plus-hint'>
                    Cache SIPD Penganggaran vs master kegiatan tahun {tahunAnggaran || '—'}. Field yang
                    dibandingkan: nama program, nama kegiatan, sub kegiatan, dan total pagu. Baris di
                    luar bidang Anda tidak ditampilkan dan tidak bisa diterapkan
                    {akses.mode === 'semua' ? '; baris belum terpetakan hanya tampil untuk admin' : ''}.
                </p>
                <div className='plus-sipd-status'>
                    {memuat ? (
                        <span className='plus-chip muted'>Memuat…</span>
                    ) : (
                        <>
                            <span className='plus-chip'>
                                SIPD {angka(itemLingkup.length)} sub kegiatan dalam lingkup Anda
                            </span>
                            <span className='plus-chip'>
                                Master {angka((kegiatanQuery.data || []).length)} kegiatan
                            </span>
                        </>
                    )}
                    {tahun ? <span className='plus-chip'>TA {tahun}</span> : null}
                    {abaikanQuery.isError ? (
                        <span className='plus-chip warn'>Daftar abaikan gagal dimuat</span>
                    ) : null}
                </div>
                {renjaQuery.isError ? (
                    <ErrorSipdPlus error={renjaQuery.error} onRetry={() => void renjaQuery.refetch()} />
                ) : kegiatanQuery.isError ? (
                    <ErrorSipdPlus
                        error={kegiatanQuery.error}
                        onRetry={() => void kegiatanQuery.refetch()}
                    />
                ) : (
                    <div className='plus-sipd-aksi'>
                        <button
                            type='button'
                            className='plus-btn plus-btn-primary'
                            onClick={susunReview}
                            disabled={!siap || menerapkan}
                        >
                            <RefreshCw size={15} aria-hidden='true' /> Susun review
                        </button>
                        {rows ? (
                            <>
                                <button
                                    type='button'
                                    className='plus-btn'
                                    onClick={() => pilihSemuaBerubah(true)}
                                >
                                    <CheckSquare size={15} aria-hidden='true' /> Pilih semua berubah
                                </button>
                                <button
                                    type='button'
                                    className='plus-btn'
                                    onClick={() => pilihSemuaBerubah(false)}
                                >
                                    <Square size={15} aria-hidden='true' /> Kosongkan pilihan
                                </button>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-primary'
                                    onClick={() => setKonfirmasi(true)}
                                    disabled={menerapkan || terpilih.length === 0}
                                >
                                    {menerapkan
                                        ? 'Menerapkan…'
                                        : `Terapkan ${angka(terpilih.length)} baris`}
                                </button>
                            </>
                        ) : null}
                    </div>
                )}

                {konfirmasi && terpilih.length > 0 ? (
                    <div className='plus-sipd-konfirmasi' role='alertdialog' aria-label='Konfirmasi terapkan sync SIPD'>
                        <p>
                            Terapkan <b>{angka(jumlahCreate)} baris buat baru</b> dan{' '}
                            <b>{angka(jumlahUpdate)} baris update</b> ke master Program Kegiatan?
                            Field yang tidak Anda centang tidak diubah, dan nilai kosong dari SIPD
                            tidak menimpa master.
                        </p>
                        <div className='plus-sipd-aksi'>
                            <button
                                type='button'
                                className='plus-btn plus-btn-primary'
                                onClick={() => void terapkan()}
                                disabled={menerapkan}
                            >
                                Ya, terapkan {angka(terpilih.length)} baris
                            </button>
                            <button
                                type='button'
                                className='plus-btn'
                                onClick={() => setKonfirmasi(false)}
                                disabled={menerapkan}
                            >
                                Batal
                            </button>
                        </div>
                    </div>
                ) : null}

                {hasil ? (
                    <div className='plus-sipd-hasil' aria-label='Laporan hasil terapkan'>
                        <h3 className='plus-sipd-subjudul'>
                            Laporan hasil: {angka(hasil.filter((h) => h.ok).length)} berhasil,{' '}
                            {angka(hasil.filter((h) => !h.ok).length)} gagal
                        </h3>
                        <ul>
                            {hasil.map((h) => (
                                <li key={h.id} className={h.ok ? 'ok' : 'gagal'}>
                                    <b>{h.aksi}</b> · {h.nama} — {h.pesan}
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
            </section>

            {rows ? (
                <section className='plus-card plus-card-daftar' aria-label='Hasil review sync SIPD'>
                    <h2>Ringkasan review</h2>
                    <p className='plus-hint' aria-live='polite'>
                        {angka(summary.create)} buat baru · {angka(summary.update)} update ·{' '}
                        {angka(summary.unchanged)} sudah sama
                        {summary.diabaikan > 0
                            ? ` · ${angka(summary.diabaikan)} diabaikan`
                            : ''}{' '}
                        · {angka(summary.selected)} dipilih
                    </p>
                    {hierarchyMissingCount > 0 ? (
                        <div className='plus-sipd-peringatan' role='alert'>
                            {angka(hierarchyMissingCount)} baris SIPD tanpa{' '}
                            <b>nama program / kegiatan</b> (cache lama atau service belum di-restart).
                            Field kosong tidak menimpa master — hanya pagu/sub yang terisi yang bisa
                            diterapkan. Restart layanan sipd-lite, lalu susun review ulang.
                        </div>
                    ) : null}
                    {konfirmasiAbaikan ? (
                        <div
                            className='plus-sipd-konfirmasi'
                            role='alertdialog'
                            aria-label={
                                konfirmasiAbaikan.jenis === 'unsync'
                                    ? 'Konfirmasi unsync sub kegiatan'
                                    : 'Konfirmasi abaikan sub kegiatan'
                            }
                        >
                            <p>
                                {konfirmasiAbaikan.jenis === 'unsync' ? (
                                    <>
                                        Kegiatan hasil sync untuk{' '}
                                        <b>
                                            {konfirmasiAbaikan.row.sipd.nama_sub_kegiatan ||
                                                `id_sub_bl ${konfirmasiAbaikan.row.id_sub_bl}`}
                                        </b>{' '}
                                        akan dihapus dari arumanis, dan sub kegiatan SIPD ini
                                        diabaikan pada sync berikutnya sehingga tidak ditawarkan
                                        lagi. Unsync ditolak bila kegiatan masih terhubung dengan
                                        pekerjaan atau pemetaan role kegiatan.
                                    </>
                                ) : (
                                    <>
                                        Sub kegiatan{' '}
                                        <b>
                                            {konfirmasiAbaikan.row.sipd.nama_sub_kegiatan ||
                                                `id_sub_bl ${konfirmasiAbaikan.row.id_sub_bl}`}
                                        </b>{' '}
                                        tidak akan ditawarkan lagi pada sync SIPD berikutnya dan
                                        tidak dibuatkan Program Kegiatan. Anda bisa
                                        menampilkannya lagi kapan saja dari halaman ini.
                                    </>
                                )}
                            </p>
                            <div className='plus-sipd-aksi'>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-primary'
                                    onClick={() => void jalankanKonfirmasiAbaikan()}
                                    disabled={memprosesAbaikan}
                                >
                                    {memprosesAbaikan
                                        ? 'Memproses…'
                                        : konfirmasiAbaikan.jenis === 'unsync'
                                          ? 'Ya, unsync'
                                          : 'Ya, abaikan'}
                                </button>
                                <button
                                    type='button'
                                    className='plus-btn'
                                    onClick={() => setKonfirmasiAbaikan(null)}
                                    disabled={memprosesAbaikan}
                                >
                                    Batal
                                </button>
                            </div>
                        </div>
                    ) : null}
                    <div className='plus-list-bar'>
                        <label className='plus-search'>
                            <Search size={15} aria-hidden='true' />
                            <input
                                value={cari}
                                onChange={(e) => setCari(e.target.value)}
                                placeholder='Cari program, kegiatan, kode…'
                                aria-label='Cari baris review sync'
                            />
                            {cari ? (
                                <button
                                    type='button'
                                    className='plus-search-clear'
                                    aria-label='Bersihkan pencarian'
                                    onClick={() => setCari('')}
                                >
                                    <X size={15} aria-hidden='true' />
                                </button>
                            ) : null}
                        </label>
                    </div>
                    {displayRows.length === 0 ? (
                        <div className='plus-empty'>
                            <p>Tidak ada baris yang cocok.</p>
                        </div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table plus-sipd-sync'>
                                <thead>
                                    <tr>
                                        <th aria-label='Pilih baris'>✓</th>
                                        <th>Status</th>
                                        <th>SIPD (usulan)</th>
                                        <th>arumanis (saat ini)</th>
                                        <th>Field diubah</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {displayRows.map((row) => {
                                        const kode = bidangDariKodeSipd({
                                            kode_sub_giat: row.kode_sub_giat,
                                            sub_bidang: row.sipd.sub_bidang,
                                        })
                                        return (
                                            <tr key={row.id}>
                                                <td>
                                                    {row.action === 'unchanged' ||
                                                    row.action === 'diabaikan' ? (
                                                        <span aria-hidden='true'>—</span>
                                                    ) : (
                                                        <input
                                                            type='checkbox'
                                                            className='plus-sipd-check'
                                                            checked={row.selected}
                                                            onChange={(e) =>
                                                                toggleRow(row.id, e.target.checked)
                                                            }
                                                            aria-label={`Pilih baris ${row.sipd.nama_sub_kegiatan || row.id_sub_bl}`}
                                                        />
                                                    )}
                                                </td>
                                                <td>
                                                    <span
                                                        className={`plus-chip${row.action === 'create' ? ' ok' : row.action === 'update' ? ' warn' : ' muted'}`}
                                                    >
                                                        {row.action === 'create'
                                                            ? 'Baru'
                                                            : row.action === 'update'
                                                              ? 'Update'
                                                              : row.action === 'diabaikan'
                                                                ? 'Diabaikan'
                                                                : 'Sama'}
                                                    </span>
                                                    <small className='plus-sipd-sub pd-mono'>
                                                        {row.kode_sub_giat || '—'}
                                                    </small>
                                                    <small className='plus-sipd-sub'>
                                                        {kode
                                                            ? `Bidang ${kodeBidangTampil(kode)}`
                                                            : 'Belum terpetakan'}
                                                        {row.kegiatanId ? ` · master #${row.kegiatanId}` : ''}
                                                    </small>
                                                    {row.action === 'diabaikan' ? (
                                                        <button
                                                            type='button'
                                                            className='plus-btn plus-btn-kecil'
                                                            disabled={memprosesAbaikan}
                                                            onClick={() => void tampilkanLagi(row)}
                                                        >
                                                            <Eye size={14} aria-hidden='true' /> Tampilkan
                                                            lagi
                                                        </button>
                                                    ) : row.kegiatanId ? (
                                                        <button
                                                            type='button'
                                                            className='plus-btn plus-btn-kecil'
                                                            disabled={memprosesAbaikan}
                                                            onClick={() =>
                                                                setKonfirmasiAbaikan({
                                                                    row,
                                                                    jenis: 'unsync',
                                                                })
                                                            }
                                                        >
                                                            <Unlink size={14} aria-hidden='true' /> Unsync
                                                        </button>
                                                    ) : row.action === 'create' ? (
                                                        <button
                                                            type='button'
                                                            className='plus-btn plus-btn-kecil'
                                                            disabled={memprosesAbaikan}
                                                            onClick={() =>
                                                                setKonfirmasiAbaikan({
                                                                    row,
                                                                    jenis: 'abaikan',
                                                                })
                                                            }
                                                        >
                                                            <Ban size={14} aria-hidden='true' /> Abaikan
                                                        </button>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    <b>{row.sipd.nama_sub_kegiatan || '—'}</b>
                                                    <small className='plus-sipd-sub'>
                                                        Kegiatan: {row.sipd.nama_kegiatan || '(tidak di cache)'}
                                                    </small>
                                                    <small className='plus-sipd-sub'>
                                                        Program: {row.sipd.nama_program || '(tidak di cache)'}
                                                    </small>
                                                    <b>{rupiah(row.sipd.pagu)}</b>
                                                </td>
                                                <td>
                                                    {row.action === 'create' ||
                                                    (row.action === 'diabaikan' && !row.kegiatanId) ? (
                                                        <span className='plus-hint'>Belum ada di master</span>
                                                    ) : (
                                                        row.fields.map((f) => (
                                                            <small key={f.key} className='plus-sipd-sub'>
                                                                {f.label}: {formatSel(f.current)}
                                                            </small>
                                                        ))
                                                    )}
                                                </td>
                                                <td>
                                                    {row.action === 'diabaikan' ? (
                                                        <span className='plus-hint'>
                                                            Diabaikan — tidak ditawarkan lagi pada
                                                            sync berikutnya
                                                        </span>
                                                    ) : row.action === 'unchanged' ? (
                                                        <span className='plus-hint'>
                                                            Tidak ada perbedaan
                                                        </span>
                                                    ) : row.action === 'create' ? (
                                                        <span className='plus-hint'>
                                                            Semua field SIPD (sumber dana default APBD)
                                                        </span>
                                                    ) : row.fields.some((f) => f.changed) ? (
                                                        row.fields
                                                            .filter((f) => f.changed)
                                                            .map((f) => (
                                                                <label
                                                                    key={f.key}
                                                                    className='plus-sipd-field'
                                                                >
                                                                    <input
                                                                        type='checkbox'
                                                                        className='plus-sipd-check'
                                                                        checked={f.apply}
                                                                        disabled={!row.selected}
                                                                        onChange={(e) =>
                                                                            toggleField(
                                                                                row.id,
                                                                                f.key,
                                                                                e.target.checked,
                                                                            )
                                                                        }
                                                                    />
                                                                    <span>
                                                                        <b>{f.label}</b>
                                                                        <small className='plus-sipd-sub plus-sipd-coret'>
                                                                            {formatSel(f.current)}
                                                                        </small>
                                                                        <small className='plus-sipd-sub'>
                                                                            → {formatSel(f.sipd)}
                                                                        </small>
                                                                    </span>
                                                                </label>
                                                            ))
                                                    ) : (
                                                        <span className='plus-hint'>
                                                            Tidak ada field SIPD yang bisa menimpa
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            ) : (
                <section className='plus-card'>
                    <div className='plus-empty'>
                        <p>
                            Klik <b>Susun review</b> untuk membandingkan cache SIPD dengan master
                            Program Kegiatan. Tidak ada data yang diubah sampai Anda menekan Terapkan
                            dan mengonfirmasinya.
                        </p>
                    </div>
                </section>
            )}

            <p className='plus-foot'>arumanis+ · review sync SIPD{tahun ? ` · TA ${tahun}` : ''}</p>
        </PlusSipdShell>
    )
}
