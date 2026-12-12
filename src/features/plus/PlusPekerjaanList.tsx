import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, LayoutGrid, Search, Users } from 'lucide-react'

import api from '@/lib/api-client'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { formatCurrency, formatNumber } from '@/features/dashboard/lib/format'
import { getPlusRingkasan } from '@/features/plus/api'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import '@/features/plus/plus.css'

type PekerjaanListResponse = {
    data: Pekerjaan[]
    meta?: { current_page?: number; last_page?: number; total?: number }
}

const PER_PAGE = 20

export function PlusPekerjaanList() {
    const { tahunAnggaran } = useAppSettingsValues()
    const [aktif, setAktif] = useState<string | null>(null)
    const [cari, setCari] = useState('')
    const [page, setPage] = useState(1)

    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
    })

    const listQuery = useQuery({
        queryKey: ['plus-pekerjaan-list', tahunAnggaran, aktif, cari, page],
        queryFn: () =>
            api.get<PekerjaanListResponse>('/pekerjaan', {
                params: {
                    tahun: tahunAnggaran,
                    per_page: PER_PAGE,
                    page,
                    sort_by: 'pagu',
                    sort_direction: 'desc',
                    ...(aktif ? { bidang: aktif } : {}),
                    ...(cari.trim() ? { search: cari.trim() } : {}),
                },
            }),
        staleTime: 30_000,
    })

    const bidang = ringkasQuery.data?.bidang ?? []
    const items = listQuery.data?.data ?? []
    const meta = listQuery.data?.meta
    const lastPage = meta?.last_page ?? 1

    const ringkasBidang = useMemo(
        () => bidang.map((b) => ({ kode: b.kode, nama: b.nama, warna: b.warna, paket: b.paket })),
        [bidang],
    )

    const pilihBidang = (kode: string) => {
        setAktif(aktif === kode ? null : kode)
        setPage(1)
    }

    return (
        <div className='plus-root'>
            <aside className='plus-side'>
                <div className='plus-brand'>
                    <div className='plus-brand-logo'>
                        <img src='/arumanis.svg' alt='Logo Arumanis' width={500} height={500} />
                    </div>
                    <div>
                        <b>
                            arumanis<i>+</i>
                        </b>
                        <span>
                            e-Monitoring Pekerjaan Terpadu
                            <br />
                            Disperkim Kab. Cianjur
                        </span>
                    </div>
                </div>

                <div className='plus-bidang'>
                    <small>{ringkasBidang.length || 3} BIDANG PENGAMPU</small>
                    {ringkasBidang.map((b) => (
                        <button
                            type='button'
                            key={b.kode}
                            onClick={() => pilihBidang(b.kode)}
                            className={`plus-bidang-item${aktif === b.kode ? ' aktif' : ''}`}
                            title={b.nama}
                            aria-pressed={aktif === b.kode}
                        >
                            <i style={{ background: b.warna }} />
                            <span>{b.kode}</span>
                            <b>{b.paket}</b>
                        </button>
                    ))}
                    {aktif ? (
                        <button type='button' className='plus-bidang-reset' onClick={() => setAktif(null)}>
                            Tampilkan semua bidang
                        </button>
                    ) : null}
                </div>

                <nav className='plus-nav'>
                    <a href='/plus'>
                        <LayoutGrid size={17} />
                        Ringkasan
                    </a>
                    <a href='/plus/pekerjaan' className='plus-active'>
                        <Users size={17} />
                        Daftar Pekerjaan
                    </a>
                    <a href='/dashboard'>
                        <ArrowLeft size={17} />
                        Kembali ke Arumanis
                    </a>
                </nav>

                <div className='plus-side-card'>
                    <b>Total paket TA {tahunAnggaran}</b>
                    <span>{formatNumber(ringkasQuery.data?.total?.paket ?? 0)} paket aktif</span>
                </div>
            </aside>

            <main className='plus-main'>
                <header className='plus-hero'>
                    <div>
                        <h1>Daftar pekerjaan</h1>
                        <p>
                            {formatNumber(meta?.total ?? items.length)} paket pada TA {tahunAnggaran}
                            {aktif ? ` · bidang ${aktif}` : ' · seluruh bidang'}
                            {cari.trim() ? ` · pencarian "${cari.trim()}"` : ''}.
                        </p>
                    </div>
                </header>

                <section className='plus-card'>
                    <div className='plus-list-bar'>
                        <label className='plus-search'>
                            <Search size={15} />
                            <input
                                value={cari}
                                onChange={(e) => {
                                    setCari(e.target.value)
                                    setPage(1)
                                }}
                                placeholder='Cari nama paket, desa, kecamatan…'
                                aria-label='Cari paket'
                            />
                        </label>
                        <div className='plus-filter-chips'>
                            {ringkasBidang.map((b) => (
                                <button
                                    type='button'
                                    key={b.kode}
                                    onClick={() => pilihBidang(b.kode)}
                                    className={`plus-chip${aktif === b.kode ? ' ok' : ''}`}
                                >
                                    {b.kode}
                                </button>
                            ))}
                        </div>
                    </div>

                    {listQuery.isLoading ? (
                        <div className='plus-empty'>Memuat pekerjaan…</div>
                    ) : items.length === 0 ? (
                        <div className='plus-empty'>Tidak ada paket yang cocok.</div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table'>
                                <thead>
                                    <tr>
                                        <th>Paket</th>
                                        <th>Bidang</th>
                                        <th>Kecamatan</th>
                                        <th className='num'>Pagu</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((p) => (
                                        <tr key={p.id}>
                                            <td>
                                                <a href={`/plus/pekerjaan/${p.id}`}>{p.nama_paket}</a>
                                            </td>
                                            <td>
                                                <span className='plus-chip'>{p.kegiatan?.sub_bidang ?? '—'}</span>
                                            </td>
                                            <td>{p.kecamatan?.nama_kecamatan ?? '—'}</td>
                                            <td className='num'>{formatCurrency(Number(p.pagu) || 0)}</td>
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
                    )}

                    {lastPage > 1 ? (
                        <div className='plus-pager'>
                            <button
                                type='button'
                                className='plus-btn'
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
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
                                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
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
