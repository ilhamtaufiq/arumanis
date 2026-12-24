import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, Lock, RefreshCw, Search, X } from 'lucide-react'
import { toast } from 'sonner'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { fetchSipdCachedRincian, SIPD_IS_ANGGARAN_PENGANGGARAN } from '@/features/sipd-renja/api'
import {
    getSipdPekerjaanLinks,
    removeSipdPekerjaanLink,
    setSipdPekerjaanLink,
} from '@/features/sipd-renja/api/links'
import { getMasterDesaUntukSipd } from '@/features/sipd-renja/api/wilayah'
import { SipdRincianTableRow } from '@/features/sipd-renja/components/SipdRincianTableRow'
import { SipdKategoriRingkasan } from '@/features/sipd-renja/components/SipdKategoriRingkasan'
import { PenunjangRealisasiDialog } from '@/features/sipd-renja/components/PenunjangRealisasiDialog'
import { useRealisasiPenunjang } from '@/features/sipd-renja/hooks/use-penunjang-realisasi'
import {
    agregasiEntriRealisasi,
    kunciRealisasi,
    ringkasPenunjangSubKegiatan,
} from '@/features/sipd-renja/lib/penunjang-realisasi'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { unduhRincianXlsx } from '@/features/sipd-renja/lib/export-rincian-xlsx'
import { formatSipdSyncTime } from '@/features/sipd-renja/lib/format'
import {
    adalahAkunLokasi,
    cariLokasi,
    ringkasStatLokasi,
    type HasilLokasi,
} from '@/features/sipd-renja/lib/lokasi-wilayah'
import type { SipdPekerjaanLookup } from '@/features/sipd-renja/lib/pekerjaan-status'
import {
    terapkanFilterUrut,
    type FilterKategori,
    type UrutRincian,
} from '@/features/sipd-renja/lib/rincian-view'
import { sipdKoefisienStatus } from '@/features/sipd-renja/lib/values-changed'
import type { SipdRincianRow } from '@/features/sipd-renja/types'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { angka, kodeBidangTampil, labelBidangPenuh, rupiah, useJudulPlus } from '@/features/plus/format'
import { bidangItemSipd, bolehLihatBarisSipd } from '@/features/plus/sipd-bidang'
import { ErrorSipdPlus, PlusSipdShell } from '@/features/plus/sipd-shared'
import { useSipdRenjaQuery } from '@/features/plus/sipd-hooks'
import '@/features/plus/plus.css'

export type PlusSipdRincianSearch = { bidang?: string }

/**
 * Rincian belanja SIPD di arumanis+. Logika sama dengan halaman klasik
 * (tautan manual rincian→pekerjaan, buat paket, ekspor XLSX, statistik
 * lokasi, filter/urut) memakai api/lib sipd-renja yang sama; shell dan
 * lingkup bidang mengikuti arumanis+. Baris di luar bidang user ditolak
 * sebelum rincian diminta.
 */
export function PlusSipdRincian({
    idSubBl,
    search,
}: {
    idSubBl: string
    search: PlusSipdRincianSearch
}) {
    useJudulPlus('arumanis+ — Rincian SIPD')
    const { tahunAnggaran } = useAppSettingsValues()
    const akses = useAksesBidang()
    const id = Number(idSubBl)
    const idValid = Number.isFinite(id) && id > 0
    const [cari, setCari] = useState('')
    const [filterKategori, setFilterKategori] = useState<FilterKategori>('semua')
    const [urutRincian, setUrutRincian] = useState<UrutRincian>('urutan')
    const [barisRealisasi, setBarisRealisasi] = useState<SipdRincianRow | null>(null)
    const queryClient = useQueryClient()

    // Tentukan bidang sub kegiatan dari daftar cache dulu: rincian baris di
    // luar lingkup user tidak pernah diminta/ditampilkan.
    const { query: renjaQuery } = useSipdRenjaQuery(idValid)
    const itemInduk = renjaQuery.data?.data.find((i) => i.id_sub_bl === id)
    const kodeBidang = itemInduk ? bidangItemSipd(itemInduk) : null
    const diizinkan = itemInduk ? bolehLihatBarisSipd(akses, kodeBidang) : false
    const aktif = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : kodeBidang

    const rincianQuery = useQuery({
        queryKey: ['sipd-cached-rincian', id, SIPD_IS_ANGGARAN_PENGANGGARAN],
        queryFn: () => fetchSipdCachedRincian(id, { is_anggaran: SIPD_IS_ANGGARAN_PENGANGGARAN }),
        enabled: idValid && diizinkan,
        retry: 1,
    })

    const parent = rincianQuery.data?.parent
    const namaSubGiat =
        (parent?.nama_sub_giat as string) || itemInduk?.nama_sub_giat || ''
    const kode = (parent?.kode_sub_giat as string) || itemInduk?.kode_sub_giat || ''
    const nama = namaSubGiat || 'Sub kegiatan'

    const pekerjaanQuery = useQuery({
        queryKey: ['pekerjaan', 'sipd-match', tahunAnggaran, namaSubGiat],
        queryFn: () =>
            getPekerjaan({
                tahun: tahunAnggaran,
                per_page: -1,
                nama_sub_kegiatan: namaSubGiat || undefined,
            }),
        enabled: !!tahunAnggaran && idValid && diizinkan,
        staleTime: 5 * 60 * 1000,
    })

    const linksQuery = useQuery({
        queryKey: ['sipd-pekerjaan-links', id],
        queryFn: () => getSipdPekerjaanLinks(id),
        enabled: idValid && diizinkan,
    })

    const realisasiQuery = useRealisasiPenunjang(id, diizinkan)
    const agregatRealisasi = useMemo(
        () => agregasiEntriRealisasi(realisasiQuery.data ?? []),
        [realisasiQuery.data],
    )

    const pekerjaanList = useMemo(
        () => (pekerjaanQuery.data?.data || []) as SipdPekerjaanLookup[],
        [pekerjaanQuery.data?.data],
    )
    const linkedByRinci = useMemo(() => {
        const map = new Map<number, SipdPekerjaanLookup>()
        const byId = new Map(pekerjaanList.map((p) => [p.id, p]))
        for (const link of linksQuery.data ?? []) {
            const p = byId.get(link.pekerjaan_id)
            if (p) map.set(link.id_rinci_sub_bl, p)
        }
        return map
    }, [linksQuery.data, pekerjaanList])
    const occupiedPekerjaanIds = useMemo(() => {
        const set = new Set<number>()
        for (const link of linksQuery.data ?? []) set.add(link.pekerjaan_id)
        return set
    }, [linksQuery.data])

    const invalidateLinks = () =>
        queryClient.invalidateQueries({ queryKey: ['sipd-pekerjaan-links', id] })
    const setLinkMutation = useMutation({
        mutationFn: (input: { idRinciSubBl: number; pekerjaanId: number }) =>
            setSipdPekerjaanLink({ idSubBl: id, ...input }),
        onSuccess: () => {
            void invalidateLinks()
            toast.success('Pekerjaan ditautkan')
        },
        onError: (error) =>
            toast.error(error instanceof Error ? error.message : 'Gagal menautkan pekerjaan'),
    })
    const removeLinkMutation = useMutation({
        mutationFn: (idRinciSubBl: number) => removeSipdPekerjaanLink({ idSubBl: id, idRinciSubBl }),
        onSuccess: () => {
            void invalidateLinks()
            toast.success('Tautan dilepas')
        },
        onError: (error) =>
            toast.error(error instanceof Error ? error.message : 'Gagal melepas tautan'),
    })
    const handleSetLink = (idRinciSubBl: number, pekerjaanId: number | null) => {
        if (pekerjaanId === null) removeLinkMutation.mutate(idRinciSubBl)
        else setLinkMutation.mutate({ idRinciSubBl, pekerjaanId })
    }

    const rows = (rincianQuery.data?.data ?? []) as SipdRincianRow[]
    const masterDesaQuery = useQuery({
        queryKey: ['sipd-renja', 'master-desa'],
        queryFn: getMasterDesaUntukSipd,
        staleTime: 10 * 60 * 1000,
        enabled: diizinkan,
    })
    const lokasiByRinci = useMemo(() => {
        const peta = new Map<number, HasilLokasi>()
        const master = masterDesaQuery.data ?? []
        for (const row of rows) {
            const idRinci = Number(row.id_rinci_sub_bl)
            if (!Number.isFinite(idRinci)) continue
            if (!adalahAkunLokasi(row.nama_akun)) continue
            peta.set(idRinci, cariLokasi([row.subs_bl_teks, row.ket_bl_teks], master))
        }
        return peta
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rincianQuery.data, masterDesaQuery.data])
    const statLokasi = useMemo(() => ringkasStatLokasi([...lokasiByRinci.values()]), [lokasiByRinci])

    const tampilRows = useMemo(() => {
        const needle = cari.trim().toLowerCase()
        const terfilter = !needle
            ? rows
            : rows.filter((row) =>
                  [
                      row.subs_bl_teks,
                      row.ket_bl_teks,
                      row.kode_akun,
                      row.nama_akun,
                      row.nama_standar_harga,
                      row.spek,
                      row.koefisien_murni,
                      row.koefisien,
                      sipdKoefisienStatus(row.koefisien_murni, row.koefisien),
                  ]
                      .filter(Boolean)
                      .join(' ')
                      .toLowerCase()
                      .includes(needle),
              )
        return terapkanFilterUrut(terfilter, lokasiByRinci, {
            kategori: filterKategori,
            urut: urutRincian,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rincianQuery.data, cari, lokasiByRinci, filterKategori, urutRincian])

    const totalSesudah = rows.reduce((sum, row) => sum + Number(row.total_harga || 0), 0)
    const ringkasanPenunjang = ringkasPenunjangSubKegiatan(id, rows, agregatRealisasi)
    const totalSebelum = rows.reduce((sum, row) => sum + Number(row.total_harga_murni || 0), 0)
    const sipdParent = { idSubBl: id, kodeSubGiat: kode, namaSubGiat: nama }

    const shell = (children: React.ReactNode) => (
        <PlusSipdShell
            aktif={aktif}
            onToggleBidang={() => undefined}
            footer={
                <>
                    <b>Rincian SIPD</b>
                    <span>{kode || `sub kegiatan ${idSubBl}`}</span>
                </>
            }
        >
            {children}
        </PlusSipdShell>
    )

    if (!idValid) {
        return shell(
            <section className='plus-card plus-gerbang'>
                <h1>Rincian tidak valid</h1>
                <p>ID sub kegiatan tidak dikenali.</p>
                <div className='plus-gerbang-aksi'>
                    <Link className='plus-btn plus-btn-primary' to='/plus/sipd' search={{}}>
                        Kembali ke Sync SIPD
                    </Link>
                </div>
            </section>,
        )
    }

    if (renjaQuery.isLoading) {
        return shell(
            <div className='plus-skeleton-blok' aria-label='Memuat sub kegiatan SIPD'>
                {Array.from({ length: 5 }).map((_, i) => (
                    <span
                        key={i}
                        className='plus-skeleton plus-skeleton-line'
                        style={{ width: `${94 - i * 7}%` }}
                    />
                ))}
            </div>,
        )
    }

    if (renjaQuery.isError) {
        return shell(
            <section className='plus-card'>
                <h2>Rincian SIPD</h2>
                <ErrorSipdPlus error={renjaQuery.error} onRetry={() => void renjaQuery.refetch()} />
            </section>,
        )
    }

    if (!itemInduk || !diizinkan) {
        return shell(
            <section className='plus-card plus-gerbang' aria-label='Di luar bidang Anda'>
                <span className='plus-gerbang-ikon' aria-hidden='true'>
                    <Lock size={22} />
                </span>
                <h1>Sub kegiatan ini di luar bidang Anda</h1>
                <p>
                    {itemInduk && kodeBidang
                        ? `Sub kegiatan ini milik ${labelBidangPenuh(kodeBidang)}, sedangkan akses arumanis+ Anda hanya untuk ${labelGabunganBidang(akses)}.`
                        : itemInduk
                          ? 'Sub kegiatan ini belum terpetakan ke bidang pengampu, jadi hanya admin yang bisa membukanya.'
                          : 'Sub kegiatan ini tidak ditemukan di cache SIPD tahun ini.'}{' '}
                    Rinciannya tidak ditampilkan.
                </p>
                <div className='plus-gerbang-aksi'>
                    <Link className='plus-btn plus-btn-primary' to='/plus/sipd' search={{}}>
                        Ke daftar Sync SIPD bidang Anda
                    </Link>
                </div>
            </section>,
        )
    }

    const barLokasi = (judul: string, data: { label: string; jumlah: number }[]) => {
        const maks = Math.max(1, ...data.map((d) => d.jumlah))
        return (
            <div>
                <h3 className='plus-sipd-subjudul'>{judul}</h3>
                {data.length === 0 ? (
                    <p className='plus-hint'>Belum ada lokasi yang cocok.</p>
                ) : (
                    <div className='plus-bars'>
                        {data.map((d) => (
                            <div key={d.label} className='plus-bar-row'>
                                <div className='plus-bar-top'>
                                    <span>{d.label}</span>
                                    <b>{angka(d.jumlah)}</b>
                                </div>
                                <div className='plus-stage-bar'>
                                    <i style={{ width: `${(d.jumlah / maks) * 100}%` }} />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        )
    }

    return shell(
        <>
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <p className='pd-crumb'>
                        <Link to='/plus/sipd' search={aktif ? { bidang: aktif } : {}}>
                            Sync SIPD
                        </Link>{' '}
                        / Rincian
                    </p>
                    <h1>{kode ? `Rincian ${kode}` : 'Rincian belanja'}</h1>
                    <p>
                        {nama}
                        {kodeBidang ? ` · ${labelBidangPenuh(kodeBidang)}` : ' · Belum terpetakan'}
                        {rincianQuery.data?.synced_at
                            ? ` · sync ${formatSipdSyncTime(rincianQuery.data.synced_at)}`
                            : ''}
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <Link
                        className='plus-btn'
                        to='/plus/sipd'
                        search={aktif ? { bidang: aktif } : {}}
                    >
                        <ArrowLeft size={15} aria-hidden='true' /> Kembali
                    </Link>
                    <button
                        type='button'
                        className='plus-btn'
                        disabled={rincianQuery.isFetching}
                        onClick={() => {
                            void rincianQuery
                                .refetch()
                                .then(() => toast.success('Rincian diperbarui'))
                                .catch(() => toast.error('Gagal memuat ulang rincian'))
                        }}
                    >
                        <RefreshCw size={15} aria-hidden='true' /> Muat ulang
                    </button>
                </div>
            </header>

            <section className='plus-grid plus-sipd-kpi' aria-label='Ringkasan rincian'>
                {[
                    ['Total baris', angka(rows.length)],
                    ['Pekerjaan tertaut', angka(occupiedPekerjaanIds.size)],
                    ['Baris tertaut', angka(linksQuery.data?.length ?? 0)],
                    ['Total sebelum perubahan', rupiah(totalSebelum)],
                    ['Total sesudah perubahan', rupiah(totalSesudah)],
                ].map(([label, nilai]) => (
                    <article key={label} className='plus-card plus-kpi'>
                        <small>{label}</small>
                        <b>{rincianQuery.isLoading ? '…' : nilai}</b>
                    </article>
                ))}
            </section>

            <section className='plus-card' aria-label='Ringkasan kategori dan realisasi penunjang'>
                <h2>Kategori belanja &amp; realisasi penunjang</h2>
                <SipdKategoriRingkasan
                    rows={rows}
                    penunjang={ringkasanPenunjang}
                    galatRealisasi={
                        realisasiQuery.isError
                            ? getApiErrorMessage(realisasiQuery.error, 'Realisasi penunjang gagal dimuat.')
                            : null
                    }
                />
            </section>

            <section className='plus-card' aria-label='Statistik lokasi kegiatan fisik'>
                <h2>Statistik lokasi · Kegiatan Fisik</h2>
                <p className='plus-hint'>
                    Baris Belanja Barang untuk Dijual/Diserahkan kepada Masyarakat per desa dan
                    kecamatan: <b>{angka(statLokasi.berlokasi)}</b> berlokasi,{' '}
                    <b>{angka(statLokasi.tanpaLokasi)}</b> tidak cocok dengan master desa.
                </p>
                <div className='plus-sipd-lokasi'>
                    {barLokasi(
                        'Per kecamatan',
                        statLokasi.perKecamatan.map((d) => ({ label: d.kecamatan, jumlah: d.jumlah })),
                    )}
                    {barLokasi(
                        'Per desa',
                        statLokasi.perDesa.map((d) => ({
                            label: d.kecamatan ? `${d.desa} (${d.kecamatan})` : d.desa,
                            jumlah: d.jumlah,
                        })),
                    )}
                </div>
            </section>

            <section className='plus-card plus-card-daftar' aria-label='Baris rincian SIPD'>
                <h2>Baris rincian</h2>
                <p className='plus-hint'>
                    {angka(tampilRows.length)} dari {angka(rows.length)} baris ditampilkan. Kuning =
                    nilai berubah, merah = nilai dihapus. Pekerjaan tertaut membuka detail pekerjaan
                    arumanis+; buat paket membuka formulir paket klasik dengan prefill SIPD.
                </p>
                <div className='plus-list-bar'>
                    <label className='plus-search'>
                        <Search size={15} aria-hidden='true' />
                        <input
                            value={cari}
                            onChange={(e) => setCari(e.target.value)}
                            placeholder='Cari uraian, keterangan, rekening, SSH…'
                            aria-label='Cari baris rincian'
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
                    <select
                        className='plus-sipd-select'
                        value={filterKategori}
                        onChange={(e) => setFilterKategori(e.target.value as FilterKategori)}
                        aria-label='Filter kategori rincian'
                    >
                        <option value='semua'>Semua kategori</option>
                        <option value='fisik'>Kegiatan Fisik</option>
                        <option value='konsultan'>Kegiatan Konsultan</option>
                        <option value='penunjang'>Penunjang</option>
                    </select>
                    <select
                        className='plus-sipd-select'
                        value={urutRincian}
                        onChange={(e) => setUrutRincian(e.target.value as UrutRincian)}
                        aria-label='Urutkan rincian'
                    >
                        <option value='urutan'>Urutan asli</option>
                        <option value='rekening'>Kode rekening (A-Z)</option>
                        <option value='total-desc'>Total terbesar</option>
                        <option value='total-asc'>Total terkecil</option>
                        <option value='desa'>Desa (A-Z)</option>
                        <option value='uraian'>Uraian (A-Z)</option>
                    </select>
                    <button
                        type='button'
                        className='plus-btn'
                        disabled={rows.length === 0}
                        onClick={async () => {
                            try {
                                await unduhRincianXlsx(
                                    tampilRows,
                                    lokasiByRinci,
                                    statLokasi,
                                    {
                                        subKegiatan: namaSubGiat || 'Sub Kegiatan',
                                        kodeSubGiat: kode || null,
                                        tahun:
                                            (parent?.tahun as number | string | undefined) ??
                                            itemInduk.tahun ??
                                            null,
                                        idSubBl: id,
                                    },
                                    agregatRealisasi,
                                )
                            } catch {
                                toast.error('Gagal membuat file XLSX.')
                            }
                        }}
                    >
                        <Download size={15} aria-hidden='true' /> Ekspor XLSX
                    </button>
                </div>

                {rincianQuery.isLoading ? (
                    <div className='plus-skeleton-blok' aria-label='Memuat rincian SIPD'>
                        {Array.from({ length: 6 }).map((_, i) => (
                            <span
                                key={i}
                                className='plus-skeleton plus-skeleton-line'
                                style={{ width: `${96 - i * 6}%` }}
                            />
                        ))}
                    </div>
                ) : rincianQuery.isError ? (
                    <ErrorSipdPlus
                        error={rincianQuery.error}
                        onRetry={() => void rincianQuery.refetch()}
                    />
                ) : tampilRows.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            {rows.length === 0
                                ? 'Belum ada baris rincian untuk sub kegiatan ini.'
                                : 'Tidak ada baris yang cocok dengan pencarian/filter.'}
                        </p>
                    </div>
                ) : (
                    <div className='plus-table-wrap plus-sipd-rincian-wrap'>
                        <table className='plus-table plus-sipd-rincian'>
                            <thead>
                                <tr>
                                    <th>Uraian Sub BL</th>
                                    <th>Keterangan</th>
                                    <th>Desa</th>
                                    <th>Kecamatan</th>
                                    <th>Status arumanis</th>
                                    <th>Rekening</th>
                                    <th>SSH</th>
                                    <th>Ket. Koef.</th>
                                    <th colSpan={3}>Sebelum Perubahan</th>
                                    <th colSpan={3}>Sesudah Perubahan</th>
                                </tr>
                                <tr>
                                    <th colSpan={8} aria-hidden='true' />
                                    <th>Koefisien</th>
                                    <th className='num'>Harga Satuan</th>
                                    <th className='num'>Total</th>
                                    <th>Koefisien</th>
                                    <th className='num'>Harga Satuan</th>
                                    <th className='num'>Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tampilRows.map((row, index) => (
                                    <SipdRincianTableRow
                                        key={row.id_rinci_sub_bl || index}
                                        row={row}
                                        pekerjaanList={pekerjaanList}
                                        linkedPekerjaan={
                                            linkedByRinci.get(Number(row.id_rinci_sub_bl)) ?? null
                                        }
                                        lokasi={lokasiByRinci.get(Number(row.id_rinci_sub_bl)) ?? null}
                                        occupiedPekerjaanIds={occupiedPekerjaanIds}
                                        onSetLink={handleSetLink}
                                        sipdParent={sipdParent}
                                        kodeSubGiat={kode}
                                        hrefPekerjaan={(pekerjaanId) =>
                                            `/plus/pekerjaan/${pekerjaanId}${kodeBidang ? `?bidang=${kodeBidang}` : ''}`
                                        }
                                        realisasiPenunjang={
                                            agregatRealisasi.get(
                                                kunciRealisasi(id, Number(row.id_rinci_sub_bl)),
                                            ) ?? null
                                        }
                                        onRealisasiPenunjang={setBarisRealisasi}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {kodeBidang ? (
                    <p className='plus-footnote'>
                        Bidang {kodeBidangTampil(kodeBidang)} ditentukan dari kode sub kegiatan{' '}
                        {kode || '—'}.
                    </p>
                ) : null}
            </section>

            {barisRealisasi ? (
                <PenunjangRealisasiDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) setBarisRealisasi(null)
                    }}
                    idSubBl={id}
                    row={barisRealisasi}
                />
            ) : null}
            <p className='plus-foot'>arumanis+ · rincian SIPD · {nama}</p>
        </>,
    )
}
