import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
    ArrowLeft,
    Building2,
    ClipboardList,
    Download,
    FileCheck2,
    ImageIcon,
    LayoutGrid,
    ListChecks,
    Wallet,
} from 'lucide-react'

import api from '@/lib/api-client'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { formatCurrency, formatNumber } from '@/features/dashboard/lib/format'
import { getPlusRingkasan } from '@/features/plus/api'
import type { DokumentasiFoto, KurvaBulan, PaketPerhatian, SebaranKecamatan } from '@/features/plus/api'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import '@/features/plus/plus.css'

type PekerjaanList = {
    data: Pekerjaan[]
    meta?: { total?: number }
}

const NAV = [
    { label: 'Ringkasan', href: '#ringkasan', icon: LayoutGrid },
    { label: 'Tahapan', href: '#tahapan', icon: ListChecks },
    { label: 'Kurva S', href: '#kurva', icon: ListChecks },
    { label: 'Per Bidang', href: '#bidang', icon: Building2 },
    { label: 'Dokumentasi', href: '#dokumentasi', icon: ImageIcon },
    { label: 'Daftar Pekerjaan', href: '#daftar', icon: ClipboardList },
]

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des']

/** Kurva S: rencana (garis putus) vs realisasi (garis penuh) per bulan. */
function KurvaS({ kurva }: { kurva: KurvaBulan[] }) {
    const w = 680
    const h = 230
    const pad = 24
    const left = 40
    const data = kurva.slice(0, 12)
    if (data.length === 0) {
        return <div className='plus-empty'>Belum ada data rencana/realisasi fisik.</div>
    }
    const stepX = data.length > 1 ? (w - pad - left) / (data.length - 1) : 0
    const y = (v: number) => h - pad - (Math.min(v, 100) / 100) * (h - pad * 2)
    const line = (key: 'rencana' | 'realisasi') =>
        data.map((d, i) => `${left + i * stepX},${y(d[key])}`).join(' ')

    return (
        <>
            <svg className='plus-svg' viewBox={`0 0 ${w} ${h}`} role='img' aria-label='Kurva S rencana dan realisasi'>
                {[0, 25, 50, 75, 100].map((g) => (
                    <g key={g}>
                        <line x1={left} x2={w - pad} y1={y(g)} y2={y(g)} stroke='#d9cde6' strokeWidth='1' strokeDasharray={g === 0 ? '0' : '3 4'} />
                        <text x={left - 8} y={y(g) + 3} textAnchor='end' fontSize='9.5' fill='#6f6179'>
                            {g}
                        </text>
                    </g>
                ))}
                <polyline points={line('rencana')} fill='none' stroke='#d6336c' strokeWidth='2' strokeDasharray='5 4' strokeLinecap='round' />
                <polyline points={line('realisasi')} fill='none' stroke='#7c4dbd' strokeWidth='2.5' strokeLinejoin='round' strokeLinecap='round' />
                {data.map((d, i) => (
                    <text key={d.bulan} x={left + i * stepX} y={h - 6} textAnchor='middle' fontSize='10' fill='#6f6179'>
                        {BULAN[d.bulan - 1]}
                    </text>
                ))}
            </svg>
            <div className='plus-legend'>
                <span><i style={{ background: '#d6336c' }} />Rencana</span>
                <span><i style={{ background: '#7c4dbd' }} />Realisasi</span>
            </div>
        </>
    )
}

function TahapanBar({ tahapan }: { tahapan: { perencanaan: number; pengadaan: number; pelaksanaan: number; pengawasan: number; serah_terima: number } }) {
    const items = [
        { label: 'Perencanaan', sub: 'DED, RAB & survei', value: tahapan.perencanaan, warna: '#94a3b8' },
        { label: 'Pengadaan', sub: 'Lelang / SPK', value: tahapan.pengadaan, warna: '#0369a1' },
        { label: 'Pelaksanaan', sub: 'Konstruksi', value: tahapan.pelaksanaan, warna: '#7c4dbd' },
        { label: 'Pengawasan', sub: 'Opname & uji mutu', value: tahapan.pengawasan, warna: '#d97706' },
        { label: 'Serah terima', sub: 'PHO / FHO', value: tahapan.serah_terima, warna: '#15803d' },
    ]
    const total = items.reduce((a, b) => a + b.value, 0)
    return (
        <div className='plus-pipeline'>
            {items.map((it) => (
                <div className='plus-stage' key={it.label}>
                    <span className='plus-stage-dot' style={{ background: it.warna }} />
                    <b>{it.label}</b>
                    <span className='plus-stage-sub'>{it.sub}</span>
                    <strong>{formatNumber(it.value)}</strong>
                    <span className='plus-stage-bar'>
                        <i style={{ width: `${total ? (it.value / total) * 100 : 0}%`, background: it.warna }} />
                    </span>
                </div>
            ))}
        </div>
    )
}

function StatusJadwal({ jadwal }: { jadwal: { terlambat: number; tepat: number; lebih_cepat: number; belum_progres: number } }) {
    const rows = [
        { label: 'Terlambat (>5% di bawah rencana)', value: jadwal.terlambat, cls: 'warn' },
        { label: 'Sesuai jadwal (±5%)', value: jadwal.tepat, cls: 'ok' },
        { label: 'Lebih cepat (>5%)', value: jadwal.lebih_cepat, cls: '' },
        { label: 'Belum ada realisasi', value: jadwal.belum_progres, cls: 'muted' },
    ]
    const total = rows.reduce((a, b) => a + b.value, 0)
    return (
        <div className='plus-jadwal'>
            {rows.map((r) => (
                <div key={r.label} className='plus-jadwal-row'>
                    <span className={`plus-chip ${r.cls}`}>{formatNumber(r.value)}</span>
                    <div>
                        <div className='plus-jadwal-label'>
                            {r.label} · {total ? Math.round((r.value / total) * 100) : 0}%
                        </div>
                        <div className='plus-track'>
                            <i style={{ width: `${total ? (r.value / total) * 100 : 0}%` }} />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    )
}

function PerluPerhatian({ items }: { items: PaketPerhatian[] }) {
    if (items.length === 0) {
        return <div className='plus-empty'>Tidak ada paket dengan deviasi berarti.</div>
    }
    return (
        <ul className='plus-perhatian'>
            {items.map((p) => (
                <li key={p.paket_id}>
                    <a href={`/plus/pekerjaan/${p.paket_id}`}>{p.nama}</a>
                    <div className='plus-perhatian-meta'>
                        <span className='plus-chip warn'>{p.kode}</span>
                        <span>
                            realisasi {p.realisasi}% vs rencana {p.rencana}%
                        </span>
                        <b>{p.deviasi}%</b>
                    </div>
                </li>
            ))}
        </ul>
    )
}

function Sebaran({ items }: { items: SebaranKecamatan[] }) {
    if (items.length === 0) {
        return <div className='plus-empty'>Belum ada paket dengan kecamatan terisi.</div>
    }
    const max = Math.max(...items.map((i) => i.paket), 1)
    return (
        <div className='plus-bars'>
            {items.map((i) => (
                <div className='plus-bar-row' key={i.nama}>
                    <div className='plus-bar-top'>
                        <span style={{ color: 'var(--p-ink)', fontWeight: 800 }}>{i.nama}</span>
                        <span>
                            {i.paket} paket · {formatCurrency(i.pagu)}
                        </span>
                    </div>
                    <div className='plus-track'>
                        <i style={{ width: `${(i.paket / max) * 100}%` }} />
                    </div>
                </div>
            ))}
        </div>
    )
}

function Dokumentasi({ items }: { items: DokumentasiFoto[] }) {
    if (items.length === 0) {
        return <div className='plus-empty'>Belum ada foto terdokumentasi pada tahun ini.</div>
    }
    return (
        <div className='plus-dok'>
            {items.map((f) => (
                <figure key={f.media_id}>
                    <img src={f.url} alt={f.keterangan ?? f.nama} loading='lazy' />
                    <figcaption>
                        <b>{f.keterangan ?? 'Foto'}</b>
                        <span>{f.nama}</span>
                    </figcaption>
                </figure>
            ))}
        </div>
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
    const ringkas = ringkasQuery.data
    const semua = ringkas?.bidang ?? []
    const dipilih = aktif ? semua.find((b) => b.kode === aktif) : undefined
    const total = ringkas?.total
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
            (ringkas?.bidang ?? []).map((b) => ({
                kode: b.kode,
                name: b.nama,
                warna: b.warna,
                paket: b.paket,
                progres: b.progres_fisik,
                keuangan: b.persen_keuangan,
            })),
        [ringkas],
    )

    const lingkup = dipilih ? `bidang ${dipilih.kode}` : 'seluruh bidang'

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
                            {formatNumber(berkontrak)} berkontrak ({pctKontrak}%) di {lingkup}.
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

                <section className='plus-card' id='tahapan'>
                    <h2>Alur tahapan pekerjaan</h2>
                    <p className='plus-hint'>
                        Aturan: belum berkontrak → Perencanaan; berkontrak tanpa realisasi → Pengadaan;
                        realisasi 1–79% → Pelaksanaan; 80–99% → Pengawasan; ≥100% → Serah terima.
                    </p>
                    <TahapanBar
                        tahapan={
                            ringkas?.tahapan ?? {
                                perencanaan: 0,
                                pengadaan: 0,
                                pelaksanaan: 0,
                                pengawasan: 0,
                                serah_terima: 0,
                            }
                        }
                    />
                </section>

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
                            {dipilih ? `bidang ${dipilih.kode}` : `${formatNumber(bidangRingkas.length)} bidang pengampu`}
                        </div>
                    </div>
                </section>

                <section className='plus-grid' id='kurva'>
                    <div className='plus-card'>
                        <h2>Kurva S — rencana vs realisasi fisik</h2>
                        <p className='plus-hint'>
                            Rata-rata persen paket per bulan, TA {tahunAnggaran} · {lingkup}.
                        </p>
                        <KurvaS kurva={ringkas?.kurva ?? []} />
                    </div>

                    <div className='plus-card'>
                        <h2>Status jadwal paket</h2>
                        <p className='plus-hint'>Deviasi realisasi fisik terhadap rencana terbaru.</p>
                        <StatusJadwal
                            jadwal={
                                ringkas?.jadwal ?? { terlambat: 0, tepat: 0, lebih_cepat: 0, belum_progres: 0 }
                            }
                        />
                    </div>
                </section>

                <section className='plus-grid' id='bidang'>
                    <div className='plus-card'>
                        <h2>Progress per bidang</h2>
                        <p className='plus-hint'>Rata-rata fisik paket dan serapan keuangan.</p>
                        <div className='plus-bars'>
                            {bidangRingkas.length === 0 ? (
                                <div className='plus-empty'>Belum ada paket pada tahun ini.</div>
                            ) : (
                                bidangRingkas.map((b) => (
                                    <div className='plus-bar-row' key={b.kode}>
                                        <div className='plus-bar-top'>
                                            <span style={{ color: 'var(--p-ink)', fontWeight: 800 }}>{b.name}</span>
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
                        <div className='plus-legend' style={{ marginTop: 10 }}>
                            <span><i style={{ background: '#7c4dbd' }} />Fisik</span>
                            <span><i style={{ background: '#f78fb8' }} />Keuangan</span>
                        </div>
                    </div>

                    <div className='plus-card'>
                        <h2>Perlu perhatian pimpinan</h2>
                        <p className='plus-hint'>Deviasi terbesar terhadap rencana · {lingkup}.</p>
                        <PerluPerhatian items={ringkas?.perhatian ?? []} />
                    </div>
                </section>

                <section className='plus-card' id='dokumentasi'>
                    <h2>Dokumentasi foto &amp; dokumen pekerjaan</h2>
                    <p className='plus-hint'>Foto terbaru dari lapangan · {lingkup}.</p>
                    <Dokumentasi items={ringkas?.dokumentasi ?? []} />
                </section>

                <section className='plus-card' id='peta'>
                    <h2>Sebaran pekerjaan per kecamatan</h2>
                    <p className='plus-hint'>
                        Peta titik belum bisa dibuat: tabel `tbl_kecamatan`/`tbl_desa` tidak menyimpan koordinat.
                        Sementara ditampilkan peringkat paket per kecamatan.
                    </p>
                    <Sebaran items={ringkas?.sebaran_kecamatan ?? []} />
                </section>

                <section className='plus-card' id='daftar'>
                    <h2>Daftar pekerjaan — pagu terbesar</h2>
                    <p className='plus-hint'>
                        {formatNumber(pekerjaan.length)} paket dengan pagu tertinggi pada TA {tahunAnggaran}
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
                                                <a href={`/plus/pekerjaan/${p.id}`}>{p.nama_paket}</a>
                                            </td>
                                            <td>
                                                <span className='plus-chip'>{p.kegiatan?.sub_bidang ?? '—'}</span>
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
                    arumanis+ · data langsung dari API Arumanis · TA {tahunAnggaran}
                </p>
            </main>
        </div>
    )
}
