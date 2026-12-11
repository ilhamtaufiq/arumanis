import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
    ArrowLeft,
    Building2,
    ClipboardList,
    Download,
    FileCheck2,
    LayoutGrid,
    ListChecks,
    Wallet,
} from 'lucide-react'

import api from '@/lib/api-client'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getExecutiveProgress } from '@/features/dashboard/api/dashboard'
import { formatCurrency, formatNumber } from '@/features/dashboard/lib/format'
import { getPlusRingkasan } from '@/features/plus/api'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import '@/features/plus/plus.css'

type PekerjaanList = {
    data: Pekerjaan[]
    meta?: { total?: number }
}

const NAV = [
    { label: 'Ringkasan', href: '#ringkasan', icon: LayoutGrid },
    { label: 'Kurva S', href: '#kurva', icon: ListChecks },
    { label: 'Per Bidang', href: '#bidang', icon: Building2 },
    { label: 'Daftar Pekerjaan', href: '#daftar', icon: ClipboardList },
]

/** Kurva S sederhana dari `dashboard/executive-progress` (realisasi fisik bulanan). */
function KurvaS({ points }: { points: { month: string; fisik_avg: number }[] }) {
    const w = 640
    const h = 220
    const pad = 26
    const padLeft = 40
    const data = points.slice(0, 12)
    if (data.length === 0) {
        return <div className='plus-empty'>Belum ada realisasi fisik pada tahun ini.</div>
    }
    const max = 100
    const left = padLeft
    const stepX = data.length > 1 ? (w - pad - left) / (data.length - 1) : 0
    const y = (v: number) => h - pad - (Math.min(v, max) / max) * (h - pad * 2)
    const coords = data.map((d, i) => `${left + i * stepX},${y(d.fisik_avg)}`)
    const area = `${left},${h - pad} ${coords.join(' ')} ${left + (data.length - 1) * stepX},${h - pad}`

    return (
        <>
            <svg className='plus-svg' viewBox={`0 0 ${w} ${h}`} role='img' aria-label='Kurva S realisasi fisik'>
                {[0, 25, 50, 75, 100].map((g) => (
                    <g key={g}>
                        <line
                            x1={left}
                            x2={w - pad}
                            y1={y(g)}
                            y2={y(g)}
                            stroke='#e6dcee'
                            strokeWidth='1'
                            strokeDasharray={g === 0 ? '0' : '3 4'}
                        />
                        <text x={left - 8} y={y(g) + 3} textAnchor='end' fontSize='9.5' fill='#6f6179'>
                            {g}
                        </text>
                    </g>
                ))}
                <polygon points={area} fill='rgba(124,77,189,0.10)' />
                <polyline
                    points={coords.join(' ')}
                    fill='none'
                    stroke='#7c4dbd'
                    strokeWidth='2.5'
                    strokeLinejoin='round'
                    strokeLinecap='round'
                />
                {data.map((d, i) => (
                    <g key={d.month + i}>
                        <circle cx={left + i * stepX} cy={y(d.fisik_avg)} r='3.5' fill='#7c4dbd' />
                        <text
                            x={left + i * stepX}
                            y={h - 6}
                            textAnchor='middle'
                            fontSize='10'
                            fill='#6f6179'
                        >
                            {d.month}
                        </text>
                    </g>
                ))}
            </svg>
            <div className='plus-legend'>
                <span><i style={{ background: '#7c4dbd' }} />Rata-rata realisasi fisik</span>
                <span><i style={{ background: '#e6dcee' }} />Garis bantu 0–100%</span>
            </div>
        </>
    )
}

export function PlusPage() {
    const { tahunAnggaran } = useAppSettingsValues()
    const [aktif, setAktif] = useState<string | null>(null)

    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
    })

    const trendQuery = useQuery({
        queryKey: ['plus-executive-progress', tahunAnggaran],
        queryFn: () => getExecutiveProgress(tahunAnggaran),
        staleTime: 60_000,
    })

    const pekerjaanQuery = useQuery({
        queryKey: ['plus-pekerjaan', tahunAnggaran, aktif],
        queryFn: () =>
            api.get<PekerjaanList>('/pekerjaan', {
                params: {
                tahun: tahunAnggaran,
                per_page: 8,
                sort_by: 'pagu',
                sort_direction: 'desc',
                ...(aktif ? { bidang: aktif } : {}),
            },
            }),
        staleTime: 60_000,
    })

    const pekerjaan = pekerjaanQuery.data?.data ?? []
    const trend = trendQuery.data?.monthly_trend ?? []

    const semua = ringkasQuery.data?.bidang ?? []
    const dipilih = aktif ? semua.find((b) => b.kode === aktif) : undefined
    const total = ringkasQuery.data?.total
    const totalPaket = dipilih?.paket ?? total?.paket ?? 0
    const berkontrak = dipilih?.berkontrak ?? total?.berkontrak ?? 0
    const paguPaket = dipilih?.pagu ?? total?.pagu ?? 0
    const realisasi = dipilih?.sp2d ?? total?.sp2d ?? 0
    const statsLoading = ringkasQuery.isLoading
    const paguKegiatan = dipilih ? dipilih.pagu_kegiatan : semua.reduce((a, b) => a + b.pagu_kegiatan, 0)

    const pctKontrak = totalPaket > 0 ? Math.round((berkontrak / totalPaket) * 100) : 0
    const pctKeuangan = paguPaket > 0 ? Math.round((realisasi / paguPaket) * 100) : 0

    const bidangRingkas = useMemo(
        () =>
            (ringkasQuery.data?.bidang ?? []).map((b) => ({
                kode: b.kode,
                name: b.nama,
                warna: b.warna,
                paket: b.paket,
                progres: b.progres_fisik,
                keuangan: b.persen_keuangan,
            })),
        [ringkasQuery.data],
    )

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
                    <small>{bidangRingkas.length || 3} BIDANG PENGAMPU</small>
                    {(bidangRingkas.length > 0
                        ? bidangRingkas
                        : [
                              { kode: 'AMS', name: 'Air Minum dan Sanitasi', warna: '#38bdf8', paket: 0, progres: 0, keuangan: 0 },
                              { kode: 'PKP', name: 'Perumahan dan Kawasan Permukiman', warna: '#f78fb8', paket: 0, progres: 0, keuangan: 0 },
                              { kode: 'BANGTAH', name: 'Bangunan Gedung dan Pertanahan', warna: '#fbbf24', paket: 0, progres: 0, keuangan: 0 },
                          ]
                    ).map((b) => (
                        <button
                            type='button'
                            key={b.kode}
                            onClick={() => setAktif(aktif === b.kode ? null : b.kode)}
                            className={`plus-bidang-item${aktif === b.kode ? ' aktif' : ''}`}
                            title={b.name}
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
                    {NAV.map((item, i) => (
                        <a key={item.href} href={item.href} className={i === 0 ? 'plus-active' : undefined}>
                            <item.icon size={17} />
                            {item.label}
                        </a>
                    ))}
                    <a href='/dashboard'>
                        <ArrowLeft size={17} />
                        Kembali ke Arumanis
                    </a>
                </nav>

                <div className='plus-side-card'>
                    <b>Realisasi keuangan TA {tahunAnggaran}</b>
                    <div className='plus-bar'>
                        <i style={{ width: `${Math.min(pctKeuangan, 100)}%` }} />
                    </div>
                    <span>
                        {formatCurrency(realisasi)} dari {formatCurrency(paguPaket)} ({pctKeuangan}%)
                    </span>
                </div>
            </aside>

            <main className='plus-main'>
                <header className='plus-hero' id='ringkasan'>
                    <div>
                        <h1>Pantau pekerjaan, dari perencanaan sampai serah terima</h1>
                        <p>
                            Ringkasan TA {tahunAnggaran} · {formatNumber(totalPaket)} paket aktif,{' '}
                            {formatNumber(berkontrak)} berkontrak ({pctKontrak}%) di{' '}
                            {dipilih ? `bidang ${dipilih.kode}` : `${bidangRingkas.length || 3} bidang`}.
                        </p>
                    </div>
                    <div className='plus-actions'>
                        <a className='plus-btn plus-btn-primary' href='/progress'>
                            <FileCheck2 size={16} />
                            Input Progress
                        </a>
                        <a className='plus-btn' href='/laporan'>
                            <Download size={16} />
                            Unduh Rekap
                        </a>
                    </div>
                </header>

                <section className='plus-kpi'>
                    <div className='plus-card'>
                        <small><ClipboardList size={13} /> Paket aktif</small>
                        <div className='plus-val'>{statsLoading ? '…' : formatNumber(totalPaket)}</div>
                        <div className='plus-sub'>{formatNumber(berkontrak)} sudah berkontrak</div>
                    </div>
                    <div className='plus-card'>
                        <small><Wallet size={13} /> Pagu paket</small>
                        <div className='plus-val'>{statsLoading ? '…' : formatCurrency(paguPaket)}</div>
                        <div className='plus-sub'>pagu kegiatan {formatCurrency(paguKegiatan)}</div>
                    </div>
                    <div className='plus-card'>
                        <small><FileCheck2 size={13} /> Realisasi keuangan</small>
                        <div className='plus-val'>{formatCurrency(realisasi)}</div>
                        <div className='plus-sub'>{pctKeuangan}% dari pagu paket</div>
                    </div>
                    <div className='plus-card'>
                        <small><Building2 size={13} /> Kegiatan</small>
                        <div className='plus-val'>
                            {formatNumber(dipilih ? dipilih.kegiatan : total?.kegiatan ?? 0)}
                        </div>
                        <div className='plus-sub'>
                            {dipilih
                                ? `bidang ${dipilih.kode}`
                                : `${formatNumber(bidangRingkas.length)} bidang pengampu`}
                        </div>
                    </div>
                </section>

                <section className='plus-grid' id='kurva'>
                    <div className='plus-card'>
                        <h2>Kurva S — realisasi fisik</h2>
                        <p className='plus-hint'>
                            Rata-rata realisasi fisik paket per bulan, TA {tahunAnggaran}.
                        </p>
                        <KurvaS
                            points={trend.map((t) => ({ month: t.month, fisik_avg: t.fisik_avg }))}
                        />
                    </div>

                    <div className='plus-card' id='bidang'>
                        <h2>Progress per bidang</h2>
                        <p className='plus-hint'>Rata-rata fisik paket dan serapan keuangan.</p>
                        <div className='plus-bars'>
                            {bidangRingkas.length === 0 ? (
                                <div className='plus-empty'>Belum ada paket pada tahun ini.</div>
                            ) : (
                                bidangRingkas.map((b) => (
                                    <div className='plus-bar-row' key={b.name}>
                                        <div className='plus-bar-top'>
                                            <span style={{ color: 'var(--p-ink)', fontWeight: 800 }}>
                                                {b.name}
                                            </span>
                                            <span>
                                                {b.paket} paket · fisik {Math.round(b.progres)}% · keu{' '}
                                                {Math.round(b.keuangan)}%
                                            </span>
                                        </div>
                                        <div className='plus-track' title={`Fisik ${Math.round(b.progres)}%`}>
                                            <i style={{ width: `${Math.min(b.progres, 100)}%` }} />
                                        </div>
                                        <div className='plus-track keu' title={`Keuangan ${Math.round(b.keuangan)}%`}>
                                            <i style={{ width: `${Math.min(b.keuangan, 100)}%` }} />
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </section>

                <section className='plus-card' id='daftar'>
                    <h2>Daftar pekerjaan — pagu terbesar</h2>
                    <p className='plus-hint'>
                        {formatNumber(pekerjaan.length)} paket dengan pagu tertinggi pada TA{' '}
                        {tahunAnggaran}
                        {aktif ? ` di bidang ${aktif}` : ''}.
                    </p>
                    {pekerjaanQuery.isLoading ? (
                        <div className='plus-empty'>Memuat pekerjaan…</div>
                    ) : pekerjaan.length === 0 ? (
                        <div className='plus-empty'>Belum ada pekerjaan pada tahun ini.</div>
                    ) : (
                        <div className='plus-table-wrap'>
                        <table className='plus-table'>
                            <thead>
                                <tr>
                                    <th>Paket</th>
                                    <th>Bidang</th>
                                    <th className='num'>Pagu</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pekerjaan.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <a href={`/pekerjaan/${p.id}`}>{p.nama_paket}</a>
                                        </td>
                                        <td>
                                            <span className='plus-chip'>
                                                {p.kegiatan?.sub_bidang ?? '—'}
                                            </span>
                                        </td>
                                        <td className='num'>{formatCurrency(Number(p.pagu) || 0)}</td>
                                        <td>
                                            {p.has_kontrak ? (
                                                <span className='plus-chip ok'>Berkontrak</span>
                                            ) : (
                                                <span className='plus-chip warn'>Belum kontrak</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        </div>
                    )}
                </section>

                <p className='plus-foot'>
                    arumanis+ · layout baru, data langsung dari API Arumanis · TA {tahunAnggaran}
                </p>
            </main>
        </div>
    )
}
