import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { formatCurrency, formatNumber } from '@/features/dashboard/lib/format'
import { getPlusKontrak, getPlusRingkasan } from '@/features/plus/api'
import { PlusSide } from '@/features/plus/PlusSide'
import '@/features/plus/plus.css'

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des']

/** `2026-11-18` → `18 Nov 2026`. */
function tglSingkat(iso: string | null): string {
    if (!iso) return '—'
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
    if (!m) return iso
    return `${Number(m[3])} ${BULAN[Number(m[2]) - 1] ?? m[2]} ${m[1]}`
}

export function PlusKontrak() {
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
        queryKey: ['plus-kontrak', tahunAnggaran, aktif, cari, page],
        queryFn: () =>
            getPlusKontrak({
                tahun: tahunAnggaran,
                page,
                ...(aktif ? { bidang: aktif } : {}),
                ...(cari.trim() ? { search: cari.trim() } : {}),
            }),
        staleTime: 30_000,
    })

    const bidang = (ringkasQuery.data?.bidang ?? []).map((b) => ({
        kode: b.kode,
        nama: b.nama,
        warna: b.warna,
        paket: b.paket,
    }))
    const list = listQuery.data
    const items = list?.data ?? []
    const lastPage = list?.last_page ?? 1

    const pilihBidang = (kode: string) => {
        setAktif(aktif === kode ? null : kode)
        setPage(1)
    }

    return (
        <div className='plus-root'>
            <PlusSide
                bidang={bidang}
                aktif={aktif}
                onToggle={pilihBidang}
                nav='kontrak'
                footer={
                    <>
                        <b>Kontrak TA {tahunAnggaran}</b>
                        <span>
                            {formatNumber(list?.total ?? 0)} kontrak · {formatCurrency(list?.nilai ?? 0)}
                        </span>
                    </>
                }
            />

            <main className='plus-main'>
                <header className='plus-hero'>
                    <div>
                        <h1>Daftar kontrak</h1>
                        <p>
                            {formatNumber(list?.total ?? 0)} kontrak senilai {formatCurrency(list?.nilai ?? 0)} pada TA{' '}
                            {tahunAnggaran}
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
                                placeholder='Cari nomor SPK, penyedia, paket…'
                                aria-label='Cari kontrak'
                            />
                        </label>
                        <div className='plus-filter-chips'>
                            {bidang.map((b) => (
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
                        <div className='plus-empty'>Memuat kontrak…</div>
                    ) : items.length === 0 ? (
                        <div className='plus-empty'>Tidak ada kontrak yang cocok.</div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table'>
                                <thead>
                                    <tr>
                                        <th>Nomor SPK</th>
                                        <th>Penyedia</th>
                                        <th>Bidang</th>
                                        <th className='num'>Paket</th>
                                        <th>Tanggal</th>
                                        <th>Selesai</th>
                                        <th className='num'>Nilai</th>
                                        <th className='num'>Addendum</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((k) => (
                                        <tr key={k.id}>
                                            <td>
                                                <a href={`/kontrak/${k.id}`}>{k.spk}</a>
                                            </td>
                                            <td>{k.penyedia}</td>
                                            <td>
                                                <span className='plus-chip'>{k.bidang}</span>
                                            </td>
                                            <td className='num'>{k.paket}</td>
                                            <td>{tglSingkat(k.tgl_spk)}</td>
                                            <td>{tglSingkat(k.tgl_selesai)}</td>
                                            <td className='num'>{formatCurrency(k.nilai)}</td>
                                            <td className='num'>
                                                {k.addendum > 0 ? (
                                                    <span className='plus-chip warn'>{k.addendum}×</span>
                                                ) : (
                                                    <span className='plus-chip muted'>—</span>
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
                                Halaman {list?.page ?? page} dari {lastPage}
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

                <p className='plus-foot'>arumanis+ · daftar kontrak · TA {tahunAnggaran}</p>
            </main>
        </div>
    )
}
