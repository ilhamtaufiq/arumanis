import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Search, X } from 'lucide-react'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPlusKontrak, getPlusRingkasan } from '@/features/plus/api'
import { PlusSide } from '@/features/plus/PlusSide'
import { bidangEfektif, bolehAksesBidang, saringBidangDiizinkan } from '@/lib/user-bidang'
import {
    GerbangBelumDitugaskan,
    PesanErrorPlus,
} from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, kodeBidangTampil, labelBidangPenuh, rupiah, tanggalSingkat, useJudulPlus } from '@/features/plus/format'
import type { PlusKontrakItem } from '@/features/plus/api'
import '@/features/plus/plus.css'

export type PlusKontrakSearch = {
    bidang?: string
    q?: string
    page?: number
}

/**
 * Tanggal kontrak dari respons API. Nama field utama `tgl_spk`/`tgl_selesai`;
 * alias lain diterima sebagai cadangan bila serializer berubah. Bila API
 * mengirim null (saat ini terjadi — lihat catatan di PR), tampil "—", bukan
 * tanggal karangan.
 */
function tanggalKontrak(item: PlusKontrakItem, jenis: 'mulai' | 'selesai'): string {
    const mentah = item as unknown as Record<string, unknown>
    const kandidat =
        jenis === 'mulai'
            ? [item.tgl_spk, mentah.tanggal_spk, mentah.tgl_mulai, mentah.tanggal_mulai, mentah.tgl_kontrak]
            : [item.tgl_selesai, mentah.tanggal_selesai, mentah.tgl_akhir, mentah.tanggal_akhir]
    for (const nilai of kandidat) {
        if (typeof nilai === 'string' && nilai.trim()) return tanggalSingkat(nilai)
    }
    return '—'
}

export function PlusKontrak({ search }: { search: PlusKontrakSearch }) {
    useJudulPlus('arumanis+ — Daftar Kontrak')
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

    const [cariLokal, setCariLokal] = useState(q)
    useEffect(() => setCariLokal(q), [q])
    useEffect(() => {
        if (cariLokal === q) return
        const t = window.setTimeout(() => {
            void navigate({
                to: '/plus/kontrak',
                search: { ...search, q: cariLokal.trim() || undefined, page: undefined },
                replace: true,
            })
        }, 400)
        return () => window.clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cariLokal])

    const ubah = (patch: Partial<PlusKontrakSearch>) => {
        const berikut: PlusKontrakSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/kontrak', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/kontrak',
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
        queryKey: ['plus-kontrak', tahunAnggaran, aktif, q, page],
        queryFn: () =>
            getPlusKontrak({
                tahun: tahunAnggaran,
                page,
                ...(aktif ? { bidang: aktif } : {}),
                ...(q.trim() ? { search: q.trim() } : {}),
            }),
        staleTime: 30_000,
        placeholderData: (sebelumnya) => sebelumnya,
        enabled: !belumDitugaskan,
    })

    const bidang = saringBidangDiizinkan(ringkasQuery.data?.bidang ?? [], akses).map((b) => ({
        kode: b.kode,
        nama: b.nama,
        warna: b.warna,
        paket: b.paket,
    }))
    const dipilih = aktif ? bidang.find((b) => b.kode.toUpperCase() === aktif) : undefined
    const list = listQuery.data
    // Pertahanan kedua di klien: baris kontrak di luar bidang user tidak
    // ditampilkan walau server belum men-scope (total/paginasi tetap dari server).
    const items = (list?.data ?? []).filter((k) => bolehAksesBidang(akses, k.bidang))
    const total = list?.total ?? 0
    const lastPage = list?.last_page ?? 1
    const perPage = list?.per_page ?? 20
    const dari = total === 0 ? 0 : (page - 1) * perPage + 1
    const sampai = Math.min(page * perPage, total)
    const memuatAwal = listQuery.isLoading
    const adaFilter = Boolean((aktif && !akses.satuBidang) || q.trim())
    const paketBerkontrak = dipilih?.paket !== undefined
        ? (ringkasQuery.data?.bidang.find((b) => b.kode.toUpperCase() === aktif)?.berkontrak ?? null)
        : (ringkasQuery.data?.total?.berkontrak ?? null)

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    const resetFilter = () =>
        void navigate({
            to: '/plus/kontrak',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })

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
    ]

    if (belumDitugaskan) {
        return (
            <div className='plus-root'>
                <PlusSide bidang={[]} aktif={null} onToggle={() => undefined} nav='kontrak' />
                <main className='plus-main'>
                    <GerbangBelumDitugaskan />
                </main>
            </div>
        )
    }

    return (
        <div className='plus-root'>
            <PlusSide
                bidang={bidang}
                aktif={aktif}
                onToggle={pilihBidang}
                nav='kontrak'
                memuatBidang={ringkasQuery.isLoading}
                footer={
                    <>
                        <b>Kontrak TA {tahunAnggaran}</b>
                        <span>
                            {memuatAwal
                                ? 'memuat…'
                                : `${angka(total)} kontrak · ${rupiah(list?.nilai ?? 0)}${dipilih ? ` · ${kodeBidangTampil(dipilih.kode)}` : ` · ${gabungan}`}`}
                        </span>
                    </>
                }
            />

            <main className='plus-main'>
                <header className='plus-hero plus-hero-ringkas'>
                    <div>
                        <h1>Daftar kontrak</h1>
                        <p aria-live='polite'>
                            {memuatAwal
                                ? 'Memuat daftar kontrak…'
                                : `${angka(total)} kontrak senilai ${rupiah(list?.nilai ?? 0)} pada TA ${tahunAnggaran}${dipilih ? ` · ${labelBidangPenuh(dipilih.kode, dipilih.nama)}` : aktif ? ` · bidang ${kodeBidangTampil(aktif)}` : ` · ${gabungan}`}${q.trim() ? ` · pencarian "${q.trim()}"` : ''}.`}
                        </p>
                        {!memuatAwal && paketBerkontrak !== null ? (
                            <p className='plus-hero-sub'>
                                Jumlah kontrak ({angka(total)}) berbeda dari jumlah paket berkontrak (
                                {angka(paketBerkontrak)}) karena satu kontrak dapat menaungi beberapa paket, dan
                                nilai kontrak dihitung dari kontraknya, bukan pagu paket.
                            </p>
                        ) : null}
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
                                placeholder='Cari nomor SPK, penyedia, paket…'
                                aria-label='Cari kontrak'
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
                            {bidang.map((b) => (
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

                    </PlusFilterBar>

                    {memuatAwal ? (
                        <div className='plus-skeleton-blok' aria-label='Memuat daftar kontrak'>
                            {Array.from({ length: 6 }).map((_, i) => (
                                <span key={i} className='plus-skeleton plus-skeleton-line' style={{ width: `${96 - i * 6}%` }} />
                            ))}
                        </div>
                    ) : listQuery.isError ? (
                        <PesanErrorPlus
                            error={listQuery.error}
                            fallback='Daftar kontrak gagal dimuat.'
                            onRetry={() => void listQuery.refetch()}
                        />
                    ) : items.length === 0 ? (
                        <div className='plus-empty'>
                            <p>
                                {dipilih && dipilih.paket === 0 && !q.trim()
                                    ? `Belum ada kontrak ${labelBidangPenuh(dipilih.kode, dipilih.nama)} pada TA ${tahunAnggaran}.`
                                    : 'Tidak ada kontrak yang cocok dengan filter ini.'}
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
                                Menampilkan {angka(dari)}–{angka(sampai)} dari {angka(total)} kontrak
                                {listQuery.isFetching ? ' · memperbarui…' : ''}
                            </p>
                            <div className='plus-table-wrap'>
                                <table className='plus-table'>
                                    <thead>
                                        <tr>
                                            <th>Nomor SPK</th>
                                            <th>Penyedia</th>
                                            <th>Bidang</th>
                                            <th className='num'>Paket dinaungi</th>
                                            <th>Tanggal SPK</th>
                                            <th>Target selesai</th>
                                            <th className='num'>Nilai kontrak</th>
                                            <th className='num'>Addendum</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((k) => (
                                            <tr key={k.id}>
                                                <td>
                                                    <Link
                                                        to='/plus/kontrak/$id'
                                                        params={{ id: String(k.id) }}
                                                        search={{ ...search, bidang: aktif ?? undefined }}
                                                    >
                                                        {k.spk}
                                                    </Link>
                                                </td>
                                                <td>{k.penyedia}</td>
                                                <td>
                                                    <span className='plus-chip'>{kodeBidangTampil(k.bidang)}</span>
                                                </td>
                                                <td className='num'>{angka(k.paket)} paket</td>
                                                <td>{tanggalKontrak(k, 'mulai')}</td>
                                                <td>{tanggalKontrak(k, 'selesai')}</td>
                                                <td className='num'>{rupiah(k.nilai)}</td>
                                                <td className='num'>
                                                    {k.addendum > 0 ? (
                                                        <span className='plus-chip warn'>{angka(k.addendum)}×</span>
                                                    ) : (
                                                        <span className='plus-chip muted'>—</span>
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
                                Halaman {list?.page ?? page} dari {lastPage}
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

                <p className='plus-foot'>arumanis+ · daftar kontrak · TA {tahunAnggaran}</p>
            </main>
        </div>
    )
}
