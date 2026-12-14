import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react'

import api from '@/lib/api-client'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPlusRingkasan } from '@/features/plus/api'
import { PlusSide } from '@/features/plus/PlusSide'
import { bidangEfektif, bolehAksesBidang, saringBidangDiizinkan } from '@/lib/user-bidang'
import {
    GerbangBelumDitugaskan,
    PesanErrorPlus,
} from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, kodeBidangTampil, labelBidangPenuh, persen, persenBertanda, rupiah, useJudulPlus } from '@/features/plus/format'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import { PlusFilterTag, PlusTagPills } from '@/features/plus/PlusTags'
import { useDaftarTagPlus } from '@/features/plus/tags-plus'
import '@/features/plus/plus.css'

type PekerjaanListResponse = {
    data: Pekerjaan[]
    meta?: { current_page?: number; last_page?: number; total?: number; from?: number; to?: number }
}

export type PlusPekerjaanSearch = {
    bidang?: string
    q?: string
    page?: number
    status?: 'active' | 'canceled' | 'semua'
    kontrak?: 'sudah' | 'belum'
    sort?: 'pagu' | 'nama_paket'
    dir?: 'asc' | 'desc'
    /** Id tag pekerjaan (filter tunggal seperti klasik). */
    tag?: number
}

const PER_PAGE = 20

const STATUS_OPSI: { key: NonNullable<PlusPekerjaanSearch['status']>; label: string }[] = [
    { key: 'semua', label: 'Semua status' },
    { key: 'active', label: 'Aktif' },
    { key: 'canceled', label: 'Batal' },
]

export function PlusPekerjaanList({ search }: { search: PlusPekerjaanSearch }) {
    useJudulPlus('arumanis+ — Daftar Pekerjaan')
    const { tahunAnggaran } = useAppSettingsValues()
    const navigate = useNavigate()

    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    // ?bidang= di luar izin diabaikan ke lingkup user; satu bidang terkunci.
    const aktif = bidangEfektif(akses, aktifDiminta)
    const gabungan = labelGabunganBidang(akses)
    const q = search.q ?? ''
    const page = search.page && search.page > 0 ? search.page : 1
    const status = search.status ?? 'semua'
    const kontrak = search.kontrak
    const sort = search.sort ?? 'pagu'
    const dir = search.dir ?? 'desc'
    const tagId = search.tag && search.tag > 0 ? search.tag : undefined
    const daftarTag = useDaftarTagPlus(!belumDitugaskan).data?.data ?? []
    const tagAktif = daftarTag.find((t) => t.id === tagId)

    const [cariLokal, setCariLokal] = useState(q)
    useEffect(() => setCariLokal(q), [q])
    useEffect(() => {
        if (cariLokal === q) return
        const t = window.setTimeout(() => {
            void navigate({
                to: '/plus/pekerjaan',
                search: { ...search, q: cariLokal.trim() || undefined, page: undefined },
                replace: true,
            })
        }, 400)
        return () => window.clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cariLokal])

    const ubah = (patch: Partial<PlusPekerjaanSearch>) => {
        const berikut: PlusPekerjaanSearch = { ...search, ...patch }
        if (patch.page === undefined && !('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/pekerjaan', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/pekerjaan',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
        enabled: !belumDitugaskan,
    })

    const listQuery = useQuery({
        queryKey: ['plus-pekerjaan-list', tahunAnggaran, aktif, q, page, status, kontrak, sort, dir, tagId],
        queryFn: () =>
            api.get<PekerjaanListResponse>('/pekerjaan', {
                params: {
                    tahun: tahunAnggaran,
                    per_page: PER_PAGE,
                    page,
                    sort_by: sort,
                    sort_direction: dir,
                    ...(aktif ? { bidang: aktif } : {}),
                    ...(q.trim() ? { search: q.trim() } : {}),
                    ...(status !== 'semua' ? { status } : {}),
                    ...(kontrak ? { has_kontrak: kontrak === 'sudah' ? 1 : 0 } : {}),
                    ...(tagId ? { tag_id: tagId } : {}),
                },
            }),
        staleTime: 30_000,
        placeholderData: (sebelumnya) => sebelumnya,
        enabled: !belumDitugaskan,
    })

    const bidang = useMemo(
        () => saringBidangDiizinkan(ringkasQuery.data?.bidang ?? [], akses),
        [ringkasQuery.data, akses],
    )
    const items = listQuery.data?.data ?? []
    const meta = listQuery.data?.meta
    const total = meta?.total ?? items.length
    const lastPage = meta?.last_page ?? 1
    const dari = total === 0 ? 0 : (meta?.from ?? (page - 1) * PER_PAGE + 1)
    const sampai = meta?.to ?? Math.min(page * PER_PAGE, total)
    const memuatAwal = listQuery.isLoading
    // Bidang terkunci user satu bidang bukan "filter" yang bisa dicabut.
    const adaFilter = Boolean((aktif && !akses.satuBidang) || q.trim() || status !== 'semua' || kontrak || tagId)

    const ringkasBidang = useMemo(
        () => bidang.map((b) => ({ kode: b.kode, nama: b.nama, warna: b.warna, paket: b.paket })),
        [bidang],
    )
    const dipilih = aktif ? bidang.find((b) => b.kode.toUpperCase() === aktif) : undefined

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    const resetFilter = () =>
        void navigate({
            to: '/plus/pekerjaan',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })

    const urutkan = (kolom: 'pagu' | 'nama_paket') => {
        if (sort === kolom) {
            ubah({ dir: dir === 'desc' ? 'asc' : 'desc' })
        } else {
            ubah({ sort: kolom, dir: kolom === 'pagu' ? 'desc' : 'asc' })
        }
    }

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [
                  {
                      kunci: 'bidang',
                      label: dipilih ? labelBidangPenuh(dipilih.kode, dipilih.nama) : `Bidang ${kodeBidangTampil(aktif)}`,
                      onCabut: () => ubah({ bidang: undefined }),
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
                          ubah({ q: undefined })
                      },
                  },
              ]
            : []),
        ...(status !== 'semua'
            ? [
                  {
                      kunci: 'status',
                      label: status === 'canceled' ? 'Hanya paket batal' : 'Hanya paket aktif',
                      onCabut: () => ubah({ status: undefined }),
                  },
              ]
            : []),
        ...(kontrak
            ? [
                  {
                      kunci: 'kontrak',
                      label: kontrak === 'sudah' ? 'Sudah berkontrak' : 'Belum berkontrak',
                      onCabut: () => ubah({ kontrak: undefined }),
                  },
              ]
            : []),
        ...(tagId
            ? [
                  {
                      kunci: 'tag',
                      label: `Tag: ${tagAktif?.name ?? `#${tagId}`}`,
                      onCabut: () => ubah({ tag: undefined }),
                  },
              ]
            : []),
    ]

    const ikonUrut = (kolom: 'pagu' | 'nama_paket') =>
        sort === kolom ? (dir === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />) : null

    if (belumDitugaskan) {
        return (
            <div className='plus-root'>
                <PlusSide bidang={[]} aktif={null} onToggle={() => undefined} nav='pekerjaan' />
                <main className='plus-main'>
                    <GerbangBelumDitugaskan />
                </main>
            </div>
        )
    }

    return (
        <div className='plus-root'>
            <PlusSide
                bidang={ringkasBidang}
                aktif={aktif}
                onToggle={pilihBidang}
                nav='pekerjaan'
                memuatBidang={ringkasQuery.isLoading}
                footer={
                    <>
                        <b>Total paket TA {tahunAnggaran}</b>
                        <span>
                            {ringkasQuery.isLoading
                                ? 'memuat…'
                                : `${angka(ringkasQuery.data?.total?.paket ?? 0)} paket aktif ${gabungan} (paket batal tidak dihitung)`}
                        </span>
                    </>
                }
            />

            <main className='plus-main'>
                <header className='plus-hero plus-hero-ringkas'>
                    <div>
                        <h1>Daftar pekerjaan</h1>
                        <p aria-live='polite'>
                            {memuatAwal
                                ? 'Memuat daftar paket…'
                                : `${angka(total)} paket pada TA ${tahunAnggaran}${dipilih ? ` · ${labelBidangPenuh(dipilih.kode, dipilih.nama)}` : aktif ? ` · bidang ${kodeBidangTampil(aktif)}` : ` · ${gabungan}`}${status === 'semua' ? ' · termasuk paket batal' : status === 'canceled' ? ' · hanya paket batal' : ' · hanya paket aktif'}${q.trim() ? ` · pencarian "${q.trim()}"` : ''}${tagId ? ` · tag "${tagAktif?.name ?? `#${tagId}`}"` : ''}.`}
                        </p>
                    </div>
                </header>

                <section className='plus-card plus-card-daftar'>
                    <PlusFilterBar chipAktif={chipAktif} onReset={resetFilter}>
                    <div className='plus-list-bar'>
                        <label className='plus-search'>
                            <Search size={15} />
                            <input
                                value={cariLokal}
                                onChange={(e) => setCariLokal(e.target.value)}
                                placeholder='Cari nama paket, desa, kecamatan…'
                                aria-label='Cari paket'
                            />
                            {cariLokal ? (
                                <button
                                    type='button'
                                    className='plus-search-clear'
                                    aria-label='Bersihkan pencarian'
                                    onClick={() => setCariLokal('')}
                                >
                                    <X size={15} />
                                </button>
                            ) : null}
                        </label>
                        <div className='plus-filter-chips' role='group' aria-label='Filter bidang'>
                            {!akses.satuBidang ? (
                                <button
                                    type='button'
                                    onClick={() => ubah({ bidang: undefined })}
                                    className={`plus-chip plus-chip-btn${aktif === null ? ' ok' : ''}`}
                                    aria-pressed={aktif === null}
                                >
                                    {akses.mode === 'terbatas' ? 'Semua bidang saya' : 'Semua'}
                                </button>
                            ) : null}
                            {ringkasBidang.map((b) => (
                                <button
                                    type='button'
                                    key={b.kode}
                                    onClick={() => pilihBidang(b.kode)}
                                    disabled={akses.satuBidang}
                                    title={
                                        akses.satuBidang
                                            ? `${labelBidangPenuh(b.kode, b.nama)} — bidang Anda`
                                            : labelBidangPenuh(b.kode, b.nama)
                                    }
                                    className={`plus-chip plus-chip-btn${aktif === b.kode.toUpperCase() ? ' ok' : ''}`}
                                    aria-pressed={aktif === b.kode.toUpperCase()}
                                >
                                    {kodeBidangTampil(b.kode)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className='plus-list-bar plus-list-bar-kedua'>
                        <div className='plus-filter-chips' role='group' aria-label='Filter status paket'>
                            {STATUS_OPSI.map((opsi) => (
                                <button
                                    type='button'
                                    key={opsi.key}
                                    onClick={() => ubah({ status: opsi.key === 'semua' ? undefined : opsi.key })}
                                    className={`plus-chip plus-chip-btn${status === opsi.key ? ' ok' : ''}`}
                                    aria-pressed={status === opsi.key}
                                >
                                    {opsi.label}
                                </button>
                            ))}
                        </div>
                        <div className='plus-filter-chips' role='group' aria-label='Filter kontrak'>
                            <button
                                type='button'
                                onClick={() => ubah({ kontrak: kontrak === 'sudah' ? undefined : 'sudah' })}
                                className={`plus-chip plus-chip-btn${kontrak === 'sudah' ? ' ok' : ''}`}
                                aria-pressed={kontrak === 'sudah'}
                            >
                                Sudah berkontrak
                            </button>
                            <button
                                type='button'
                                onClick={() => ubah({ kontrak: kontrak === 'belum' ? undefined : 'belum' })}
                                className={`plus-chip plus-chip-btn${kontrak === 'belum' ? ' ok' : ''}`}
                                aria-pressed={kontrak === 'belum'}
                            >
                                Belum berkontrak
                            </button>
                        </div>
                    </div>

                    <PlusFilterTag aktif={tagId} onUbah={(tag) => ubah({ tag })} />
                    </PlusFilterBar>

                    {memuatAwal ? (
                        <div className='plus-skeleton-blok' aria-label='Memuat daftar pekerjaan'>
                            {Array.from({ length: 6 }).map((_, i) => (
                                <span key={i} className='plus-skeleton plus-skeleton-line' style={{ width: `${96 - i * 6}%` }} />
                            ))}
                        </div>
                    ) : listQuery.isError ? (
                        <PesanErrorPlus
                            error={listQuery.error}
                            fallback='Daftar paket gagal dimuat.'
                            onRetry={() => void listQuery.refetch()}
                        />
                    ) : items.length === 0 ? (
                        <div className='plus-empty'>
                            <p>
                                {dipilih && dipilih.paket === 0 && !q.trim()
                                    ? `Belum ada paket ${labelBidangPenuh(dipilih.kode, dipilih.nama)} pada TA ${tahunAnggaran}.`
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
                            <p className='plus-range' aria-live='polite'>
                                Menampilkan {angka(dari)}–{angka(sampai)} dari {angka(total)} paket
                                {listQuery.isFetching ? ' · memperbarui…' : ''}
                            </p>
                            <div className='plus-table-wrap'>
                                <table className='plus-table'>
                                    <thead>
                                        <tr>
                                            <th aria-sort={sort === 'nama_paket' ? (dir === 'desc' ? 'descending' : 'ascending') : undefined}>
                                                <button type='button' className='plus-th-btn' onClick={() => urutkan('nama_paket')}>
                                                    Paket {ikonUrut('nama_paket')}
                                                </button>
                                            </th>
                                            <th>Bidang</th>
                                            <th>Kecamatan</th>
                                            <th className='num' aria-sort={sort === 'pagu' ? (dir === 'desc' ? 'descending' : 'ascending') : undefined}>
                                                <button type='button' className='plus-th-btn' onClick={() => urutkan('pagu')}>
                                                    Pagu {ikonUrut('pagu')}
                                                </button>
                                            </th>
                                            <th className='num'>Fisik</th>
                                            <th className='num'>Deviasi</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((p) => (
                                            <tr key={p.id}>
                                                <td>
                                                    <a href={`/plus/pekerjaan/${p.id}`}>{p.nama_paket}</a>
                                                    <PlusTagPills tags={p.tags} />
                                                </td>
                                                <td>
                                                    <span className='plus-chip'>{p.kegiatan?.sub_bidang ?? '—'}</span>
                                                </td>
                                                <td>{p.kecamatan?.nama_kecamatan ?? '—'}</td>
                                                <td className='num'>{rupiah(Number(p.pagu) || 0)}</td>
                                                <td className='num'>
                                                    {typeof p.progress_total === 'number' ? persen(p.progress_total, 1) : '—'}
                                                </td>
                                                <td className='num'>
                                                    {typeof p.deviasi === 'number' ? (
                                                        <span className={p.deviasi < -5 ? 'plus-deviasi-buruk' : undefined}>
                                                            {persenBertanda(p.deviasi)}
                                                        </span>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td>
                                                    {p.status === 'canceled' ? (
                                                        <span className='plus-chip warn'>Batal</span>
                                                    ) : p.has_kontrak ? (
                                                        <span className='plus-chip ok'>Berkontrak</span>
                                                    ) : (
                                                        <span className='plus-chip muted'>Belum kontrak</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {lastPage > 1 && !memuatAwal ? (
                        <div className='plus-pager'>
                            <button
                                type='button'
                                className='plus-btn'
                                disabled={page <= 1}
                                onClick={() => ubah({ page: Math.max(1, page - 1) })}
                            >
                                ← Sebelumnya
                            </button>
                            <span>
                                Halaman {meta?.current_page ?? page} dari {lastPage}
                            </span>
                            <button
                                type='button'
                                className='plus-btn'
                                disabled={page >= lastPage}
                                onClick={() => ubah({ page: Math.min(lastPage, page + 1) })}
                            >
                                Berikutnya →
                            </button>
                        </div>
                    ) : null}
                </section>

                <p className='plus-foot'>arumanis+ · daftar pekerjaan · TA {tahunAnggaran}</p>
            </main>
        </div>
    )
}
