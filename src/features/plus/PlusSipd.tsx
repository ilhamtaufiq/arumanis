import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ExternalLink, Eye, RefreshCw, Search, X } from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import {
    BIDANG_RESMI_LIST,
    angka,
    kodeBidangTampil,
    labelBidangPenuh,
    rupiah,
    useJudulPlus,
} from '@/features/plus/format'
import { formatSipdSyncTime } from '@/features/sipd-renja/lib/format'
import { bidangItemSipd, saringItemSipd } from '@/features/plus/sipd-bidang'
import {
    ErrorSipdPlus,
    PlusSipdShell,
} from '@/features/plus/sipd-shared'
import {
    SIPD_WEB_PENGANGGARAN_URL,
    useSipdRenjaQuery,
    useSipdStatusQuery,
} from '@/features/plus/sipd-hooks'
import '@/features/plus/plus.css'

export type PlusSipdSearch = {
    bidang?: string
    q?: string
}

/**
 * Sync SIPD (Penganggaran) di arumanis+: daftar sub kegiatan dari cache SIPD,
 * sama seperti halaman klasik /sipd-renja tetapi dengan shell plus dan
 * lingkup bidang user (admin semua; non-admin hanya bidangnya; baris belum
 * terpetakan hanya admin). Logika data memakai api sipd-renja yang sama.
 */
export function PlusSipd({ search }: { search: PlusSipdSearch }) {
    useJudulPlus('arumanis+ — Sync SIPD')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''

    const [cariLokal, setCariLokal] = useState(q)
    useEffect(() => setCariLokal(q), [q])
    useEffect(() => {
        if (cariLokal === q) return
        const t = window.setTimeout(() => {
            void navigate({
                to: '/plus/sipd',
                search: { ...search, q: cariLokal.trim() || undefined },
                replace: true,
            })
        }, 400)
        return () => window.clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cariLokal])

    useEffect(() => {
        if (akses.mode === 'belum-ditugaskan' || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/sipd',
            search: { ...search, bidang: aktif ?? undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, akses.mode])

    const { query: renjaQuery, tahun } = useSipdRenjaQuery()
    const statusQuery = useSipdStatusQuery()

    const itemsLingkup = useMemo(
        () => saringItemSipd(renjaQuery.data?.data ?? [], akses, aktif),
        [renjaQuery.data?.data, akses, aktif],
    )
    const items = useMemo(() => {
        const needle = q.trim().toLowerCase()
        if (!needle) return itemsLingkup
        return itemsLingkup.filter((item) =>
            [item.kode_sub_giat, item.nama_sub_giat, item.nama_giat, item.nama_program]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(needle),
        )
    }, [itemsLingkup, q])

    const totalPagu = items.reduce((a, i) => a + (Number(i.pagu) || 0), 0)
    const syncTerakhir = itemsLingkup
        .map((i) => i.synced_at)
        .filter(Boolean)
        .sort()
        .at(-1)
    const belumTerpetakan =
        akses.mode === 'semua'
            ? (renjaQuery.data?.data ?? []).filter((i) => bidangItemSipd(i) === null).length
            : 0

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        void navigate({
            to: '/plus/sipd',
            search: { ...search, bidang: aktif === bersih ? undefined : bersih },
        })
    }
    const resetFilter = () =>
        void navigate({
            to: '/plus/sipd',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [
                  {
                      kunci: 'bidang',
                      label: labelBidangPenuh(aktif),
                      onCabut: () =>
                          void navigate({ to: '/plus/sipd', search: { ...search, bidang: undefined } }),
                  },
              ]
            : []),
        ...(q.trim()
            ? [
                  {
                      kunci: 'q',
                      label: `Pencarian “${q.trim()}”`,
                      onCabut: () => {
                          setCariLokal('')
                          void navigate({ to: '/plus/sipd', search: { ...search, q: undefined } })
                      },
                  },
              ]
            : []),
    ]

    const muatUlang = async () => {
        const hasil = await Promise.allSettled([statusQuery.refetch(), renjaQuery.refetch()])
        if (hasil.some((h) => h.status === 'rejected')) {
            toast.error('Gagal memuat ulang data SIPD')
        } else {
            toast.success('Data cache SIPD diperbarui')
        }
    }

    const bidangChips = BIDANG_RESMI_LIST.filter((b) => bolehAksesBidang(akses, b.kode))

    return (
        <PlusSipdShell
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Sync SIPD{tahun ? ` TA ${tahun}` : ''}</b>
                    <span>
                        {renjaQuery.isLoading
                            ? 'memuat cache SIPD…'
                            : `${angka(itemsLingkup.length)} sub kegiatan · ${labelGabunganBidang(akses)}`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Sync SIPD</h1>
                    <p aria-live='polite'>
                        Penganggaran SIPD dari cache layanan SIPD
                        {tahun ? ` · TA ${tahun}` : ''} · {labelGabunganBidang(akses)}. Arumanis membaca
                        cache via BFF, tidak memanggil SIPD Kemendagri langsung; sync manual dilakukan di
                        SIPD Web.
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => void muatUlang()}
                        disabled={renjaQuery.isFetching}
                    >
                        <RefreshCw size={15} aria-hidden='true' /> Muat ulang
                    </button>
                    <a
                        className='plus-btn'
                        href={SIPD_WEB_PENGANGGARAN_URL}
                        target='_blank'
                        rel='noreferrer'
                    >
                        <ExternalLink size={15} aria-hidden='true' /> Sync di SIPD Web
                    </a>
                    <Link
                        className='plus-btn plus-btn-primary'
                        to='/plus/sipd/sync-kegiatan'
                        search={aktif ? { bidang: aktif } : {}}
                    >
                        Review sync kegiatan
                    </Link>
                </div>
            </header>

            <section className='plus-card' aria-label='Status layanan SIPD'>
                <h2>Status layanan SIPD</h2>
                <div className='plus-sipd-status'>
                    {statusQuery.isLoading ? (
                        <span className='plus-chip muted'>Memeriksa layanan…</span>
                    ) : statusQuery.isError ? (
                        <span className='plus-chip warn'>Tidak terhubung</span>
                    ) : statusQuery.data?.logged_in ? (
                        <span className='plus-chip ok'>Tersambung ke SIPD service</span>
                    ) : (
                        <span className='plus-chip warn'>
                            SIPD service aktif — sesi web belum login
                        </span>
                    )}
                    {tahun ? <span className='plus-chip'>Tahun {tahun}</span> : null}
                    <span className='plus-hint'>
                        {renjaQuery.isLoading
                            ? 'Memuat cache…'
                            : `${angka(itemsLingkup.length)} sub kegiatan dalam lingkup Anda tersimpan di cache`}
                        {syncTerakhir ? ` · sync terakhir ${formatSipdSyncTime(syncTerakhir)}` : ''}
                        {belumTerpetakan > 0
                            ? ` · ${angka(belumTerpetakan)} baris belum terpetakan ke bidang (hanya admin)`
                            : ''}
                    </span>
                </div>
            </section>

            <section className='plus-card plus-card-daftar' aria-label='Sub kegiatan SIPD'>
                <h2>Sub kegiatan tersync</h2>
                <p className='plus-hint'>
                    Bidang ditentukan dari kode sub kegiatan (1.04 → PKP, 2.10 → Bangtah, 1.03 air
                    minum/sanitasi → AMS). Klik rincian untuk baris belanja, tautan pekerjaan, dan buat
                    paket.
                </p>
                <PlusFilterBar chipAktif={chipAktif} onReset={resetFilter}>
                    <div className='plus-list-bar'>
                        <label className='plus-search'>
                            <Search size={15} aria-hidden='true' />
                            <input
                                value={cariLokal}
                                onChange={(e) => setCariLokal(e.target.value)}
                                placeholder='Cari kode, sub kegiatan, kegiatan, program…'
                                aria-label='Cari sub kegiatan SIPD'
                            />
                            {cariLokal ? (
                                <button
                                    type='button'
                                    className='plus-search-clear'
                                    aria-label='Bersihkan pencarian'
                                    onClick={() => setCariLokal('')}
                                >
                                    <X size={15} aria-hidden='true' />
                                </button>
                            ) : null}
                        </label>
                        {!akses.satuBidang ? (
                            <div className='plus-filter-chips' role='group' aria-label='Filter bidang'>
                                <button
                                    type='button'
                                    onClick={() =>
                                        void navigate({
                                            to: '/plus/sipd',
                                            search: { ...search, bidang: undefined },
                                        })
                                    }
                                    className={`plus-chip plus-chip-btn${aktif === null ? ' ok' : ''}`}
                                    aria-pressed={aktif === null}
                                >
                                    {akses.mode === 'terbatas' ? 'Semua bidang saya' : 'Semua'}
                                </button>
                                {bidangChips.map((b) => (
                                    <button
                                        type='button'
                                        key={b.kode}
                                        onClick={() => pilihBidang(b.kode)}
                                        className={`plus-chip plus-chip-btn${aktif === b.kode ? ' ok' : ''}`}
                                        aria-pressed={aktif === b.kode}
                                        title={labelBidangPenuh(b.kode, b.nama)}
                                    >
                                        {kodeBidangTampil(b.kode)}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </PlusFilterBar>

                {renjaQuery.isLoading ? (
                    <div className='plus-skeleton-blok' aria-label='Memuat data cache SIPD'>
                        {Array.from({ length: 6 }).map((_, i) => (
                            <span
                                key={i}
                                className='plus-skeleton plus-skeleton-line'
                                style={{ width: `${96 - i * 6}%` }}
                            />
                        ))}
                    </div>
                ) : renjaQuery.isError ? (
                    <ErrorSipdPlus error={renjaQuery.error} onRetry={() => void renjaQuery.refetch()} />
                ) : items.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            {q.trim() || aktif
                                ? 'Tidak ada sub kegiatan yang cocok dengan filter ini.'
                                : 'Belum ada data cache SIPD untuk lingkup bidang Anda pada tahun ini. Jalankan sync di SIPD Web, lalu muat ulang.'}
                        </p>
                        <div className='plus-sipd-aksi'>
                            {q.trim() || aktif ? (
                                <button type='button' className='plus-btn' onClick={resetFilter}>
                                    Reset semua filter
                                </button>
                            ) : null}
                            <a
                                className='plus-btn'
                                href={SIPD_WEB_PENGANGGARAN_URL}
                                target='_blank'
                                rel='noreferrer'
                            >
                                <ExternalLink size={15} aria-hidden='true' /> Sync di SIPD Web
                            </a>
                        </div>
                    </div>
                ) : (
                    <>
                        <p className='plus-range' aria-live='polite'>
                            Menampilkan {angka(items.length)} sub kegiatan · total pagu {rupiah(totalPagu)}
                            {renjaQuery.isFetching ? ' · memperbarui…' : ''}
                        </p>
                        <div className='plus-table-wrap'>
                            <table className='plus-table'>
                                <thead>
                                    <tr>
                                        <th>Kode</th>
                                        <th>Sub kegiatan</th>
                                        <th>Bidang</th>
                                        <th className='num'>Pagu</th>
                                        <th className='num'>Rincian</th>
                                        <th className='num'>Baris</th>
                                        <th>Terakhir sync</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item) => {
                                        const kode = bidangItemSipd(item)
                                        return (
                                            <tr key={item.id_sub_bl}>
                                                <td className='pd-mono'>{item.kode_sub_giat || '—'}</td>
                                                <td>
                                                    <b>{item.nama_sub_giat || '—'}</b>
                                                    {item.nama_giat || item.nama_program ? (
                                                        <small className='plus-sipd-sub'>
                                                            {[item.nama_giat, item.nama_program]
                                                                .filter(Boolean)
                                                                .join(' · ')}
                                                        </small>
                                                    ) : null}
                                                </td>
                                                <td>
                                                    {kode ? (
                                                        <span
                                                            className='plus-chip'
                                                            title={labelBidangPenuh(kode)}
                                                        >
                                                            {kodeBidangTampil(kode)}
                                                        </span>
                                                    ) : (
                                                        <span className='plus-chip warn'>Belum terpetakan</span>
                                                    )}
                                                </td>
                                                <td className='num'>{rupiah(item.pagu)}</td>
                                                <td className='num'>{rupiah(item.rincian)}</td>
                                                <td className='num'>{angka(item.rincian_count)}</td>
                                                <td>{formatSipdSyncTime(item.synced_at)}</td>
                                                <td>
                                                    <Link
                                                        className='plus-btn plus-btn-ringkas'
                                                        to='/plus/sipd/$idSubBl'
                                                        params={{ idSubBl: String(item.id_sub_bl) }}
                                                        search={aktif ? { bidang: aktif } : {}}
                                                    >
                                                        <Eye size={14} aria-hidden='true' /> Rincian
                                                    </Link>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </section>

            <p className='plus-foot'>arumanis+ · sync SIPD penganggaran{tahun ? ` · TA ${tahun}` : ''}</p>
        </PlusSipdShell>
    )
}
