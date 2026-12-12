import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Download } from 'lucide-react'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPlusRingkasan } from '@/features/plus/api'
import { getPlusPekerjaanDetail } from '@/features/plus/detail-api'
import { PlusSide } from '@/features/plus/PlusSide'
import {
    angka,
    kodeBidangTampil,
    namaBidangTampil,
    persen,
    persenBertanda,
    rupiah,
    useJudulPlus,
} from '@/features/plus/format'
import { getPekerjaanById } from '@/features/pekerjaan/api/pekerjaan'
import PenerimaTabContent from '@/features/pekerjaan/components/PenerimaTabContent'
import FotoTabContent from '@/features/pekerjaan/components/FotoTabContent'
import BerkasTabContent from '@/features/pekerjaan/components/BerkasTabContent'
import OutputTabContent from '@/features/pekerjaan/components/OutputTabContent'
import '@/features/plus/plus.css'

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des']
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** `2026-06-20` → `20 Juni 2026`. String lain dikembalikan apa adanya. */
function tanggalId(iso: string | null | undefined): string {
    if (!iso) return '—'
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
    if (!m) return iso
    const bulan = BULAN_PANJANG[Number(m[2]) - 1] ?? m[2]
    return `${Number(m[3])} ${bulan} ${m[1]}`
}

/** Jumlah hari menuju target; null bila tanggal tidak ada. */
function sisaHari(iso: string | null): number | null {
    if (!iso) return null
    const target = new Date(`${iso.slice(0, 10)}T00:00:00`)
    if (Number.isNaN(target.getTime())) return null
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}
const TAHAP = ['Perencanaan', 'Pengadaan', 'Pelaksanaan', 'Pengawasan', 'Serah terima']

function Ring({ value, color }: { value: number; color: string }) {
    const r = 40
    const c = 2 * Math.PI * r
    return (
        <div className='pd-ring'>
            <svg width='92' height='92' viewBox='0 0 92 92' role='img' aria-label={`Progres fisik ${value} persen`}>
                <circle cx='46' cy='46' r={r} fill='none' stroke='var(--p-line)' strokeWidth='9' />
                <circle
                    cx='46'
                    cy='46'
                    r={r}
                    fill='none'
                    stroke={color}
                    strokeWidth='9'
                    strokeLinecap='round'
                    strokeDasharray={`${(c * Math.min(value, 100)) / 100} ${c}`}
                    transform='rotate(-90 46 46)'
                />
            </svg>
            <div className='pd-ring-center'>
                <b>{Math.round(value)}%</b>
                <span>FISIK</span>
            </div>
        </div>
    )
}

function KurvaPaket({ kurva }: { kurva: { bulan: number; tipe: string; nilai: number }[] }) {
    const w = 620
    const h = 200
    const pad = 22
    const left = 36
    if (kurva.length === 0) return <div className='plus-empty'>Belum ada riwayat rencana/realisasi.</div>
    const stepX = (w - pad - left) / 11
    const y = (v: number) => h - pad - (Math.min(v, 100) / 100) * (h - pad * 2)
    const point = (tipe: string) =>
        kurva
            .filter((k) => k.tipe === tipe)
            .map((k) => `${left + (k.bulan - 1) * stepX},${y(k.nilai)}`)
            .join(' ')
    return (
        <>
            <svg className='plus-svg' viewBox={`0 0 ${w} ${h}`} role='img' aria-label='Kurva S paket'>
                {[0, 25, 50, 75, 100].map((g) => (
                    <g key={g}>
                        <line x1={left} x2={w - pad} y1={y(g)} y2={y(g)} style={{ stroke: 'var(--p-line)' }} strokeDasharray={g === 0 ? '0' : '3 4'} />
                        <text x={left - 8} y={y(g) + 3} textAnchor='end' fontSize='9.5' style={{ fill: 'var(--p-muted)' }}>{g}</text>
                    </g>
                ))}
                {BULAN.map((b, i) => (
                    <text key={b} x={left + i * stepX} y={h - 6} textAnchor='middle' fontSize='9.5' style={{ fill: 'var(--p-muted)' }}>{b}</text>
                ))}
                <polyline points={point('rencana')} fill='none' stroke='#d6336c' strokeWidth='2' strokeDasharray='5 4' strokeLinecap='round' />
                <polyline points={point('realisasi')} fill='none' stroke='#7c4dbd' strokeWidth='2.5' strokeLinejoin='round' />
            </svg>
            <div className='plus-legend'>
                <span><i style={{ background: '#d6336c' }} />Rencana</span>
                <span><i style={{ background: '#7c4dbd' }} />Realisasi</span>
            </div>
        </>
    )
}

function Linimasa({ d }: { d: { kontrak: { tgl_spk: string | null; tgl_selesai: string | null }; termin: { nomor: string; tanggal: string | null; nilai: number }[] } }) {
    const item: { tanggal: string | null; judul: string; ket: string }[] = []
    if (d.kontrak.tgl_spk) item.push({ tanggal: d.kontrak.tgl_spk, judul: 'Kontrak / SPK ditandatangani', ket: 'Mulai masa pelaksanaan' })
    d.termin.forEach((t) => item.push({ tanggal: t.tanggal, judul: 'Pembayaran SP2D', ket: `${t.nomor || 'tanpa nomor'} · ${rupiah(t.nilai)}` }))
    if (d.kontrak.tgl_selesai) item.push({ tanggal: d.kontrak.tgl_selesai, judul: 'Target selesai', ket: 'PHO / FHO' })
    if (item.length === 0) return <div className='plus-empty'>Belum ada peristiwa tercatat.</div>
    return (
        <ul className='pd-timeline'>
            {item.map((it, i) => (
                <li key={`${it.judul}-${i}`}>
                    <span className='pd-tl-dot' />
                    <div>
                        <b>{it.judul}</b>
                        <span>{tanggalId(it.tanggal)} · {it.ket}</span>
                    </div>
                </li>
            ))}
        </ul>
    )
}

const TAB_DETAIL = [
    { key: 'penerima', label: 'Penerima' },
    { key: 'foto', label: 'Foto' },
    { key: 'berkas', label: 'Berkas' },
    { key: 'komponen', label: 'Output' },
] as const

type TabDetail = (typeof TAB_DETAIL)[number]['key']

export function PlusPekerjaanDetail({ id }: { id: string }) {
    useJudulPlus('arumanis+ — Detail Paket')
    const { tahunAnggaran } = useAppSettingsValues()
    const navigate = useNavigate()
    const [tab, setTab] = useState<TabDetail>('penerima')
    const query = useQuery({
        queryKey: ['plus-pekerjaan-detail', id],
        queryFn: () => getPlusPekerjaanDetail(id),
        staleTime: 30_000,
    })

    const d = query.data
    const pekerjaanQuery = useQuery({
        queryKey: ['pekerjaan', id],
        queryFn: () => getPekerjaanById(Number(id)),
        staleTime: 30_000,
    })
    const pekerjaan = pekerjaanQuery.data?.data
    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
    })
    const bidangSide = (ringkasQuery.data?.bidang ?? []).map((b) => ({
        kode: b.kode,
        nama: b.nama,
        warna: b.warna,
        paket: b.paket,
    }))
    const kodeAktif = d?.kode_bidang && d.kode_bidang !== '-' ? d.kode_bidang.toUpperCase() : null
    const kembali = () => navigate({ to: '/plus', search: kodeAktif ? { bidang: kodeAktif } : {} })
    const keDaftar = () =>
        navigate({ to: '/plus/pekerjaan', search: kodeAktif ? { bidang: kodeAktif } : {} })
    const pilihBidang = (kode: string) =>
        navigate({ to: '/plus', search: kodeAktif === kode.toUpperCase() ? {} : { bidang: kode.toUpperCase() } })
    const shell = (isi: ReactNode) => (
        <div className='plus-root pd-root'>
            <PlusSide
                bidang={bidangSide}
                aktif={kodeAktif}
                onToggle={pilihBidang}
                nav='pekerjaan'
                memuatBidang={ringkasQuery.isLoading}
            />
            <main className='plus-main'>{isi}</main>
        </div>
    )

    if (query.isLoading) {
        return shell(
            <div className='plus-skeleton-blok' aria-label='Memuat detail paket'>
                {Array.from({ length: 6 }).map((_, i) => (
                    <span key={i} className='plus-skeleton plus-skeleton-line' style={{ width: `${96 - i * 8}%` }} />
                ))}
            </div>,
        )
    }
    if (!d) {
        return shell(
            <>
                <div className='plus-empty'>Paket tidak ditemukan.</div>
                <button type='button' className='plus-btn' onClick={kembali}>Kembali ke ringkasan</button>
            </>,
        )
    }

    const deviasi = d.fisik - d.rencana
    const tahapIdx = !d.kontrak.nilai ? 0 : d.fisik >= 100 ? 4 : d.fisik >= 80 ? 3 : d.fisik > 0 ? 2 : 1
    const terbayar = d.terbayar
    const hemat = d.kontrak.nilai ? d.pagu - d.kontrak.nilai : 0
    const barColor = deviasi < -5 ? '#c2410c' : deviasi < 0 ? '#d97706' : '#7c4dbd'

    return shell(
        <>
                <nav className='pd-crumb' aria-label='Jejak halaman'>
                    <button type='button' onClick={kembali} className='pd-back'>← Ringkasan</button>
                    <span className='pd-sep'>/</span>
                    <button type='button' onClick={keDaftar} className='pd-back'>Daftar pekerjaan</button>
                    <span className='pd-sep'>/</span>
                    <span className='pd-mono'>#{d.id}</span>
                    <span className='pd-actions'>
                        <button type='button' className='plus-btn' onClick={kembali}>Lihat di peta</button>
                        <a className='plus-btn' href={`/pekerjaan/${d.id}/progress`}>Input progres lapangan</a>
                        <a className='plus-btn' href={`/pekerjaan/${d.id}`}>
                            <Download size={15} /> Detail lengkap
                        </a>
                    </span>
                </nav>

                <section className='plus-card pd-hero'>
                    <div>
                        <span className='pd-kode'>#{d.id} · TA {d.tahun}</span>
                        <h1>{d.nama}</h1>
                        <p className='pd-meta'>
                            {d.sub_kegiatan}
                            <br />
                            Lokasi: {d.desa}, Kecamatan {d.kecamatan}, Kabupaten Cianjur
                            <br />
                            Penyedia: {d.kontrak.penyedia || '—'}
                        </p>
                        <div className='pd-tags'>
                            <span className='plus-chip'>{d.status === 'canceled' ? 'Batal' : 'Aktif'}</span>
                            <span className='plus-chip'>{kodeBidangTampil(d.kode_bidang)} — {namaBidangTampil(d.kode_bidang, d.nama_bidang)}</span>
                            <span className='plus-chip'>Tahap: {TAHAP[tahapIdx]}</span>
                        </div>
                    </div>
                    <div className='pd-prog'>
                        <Ring value={d.fisik} color={barColor} />
                        <div className='pd-dev'>
                            Rencana <b>{persen(d.rencana, 1)}</b>
                            <div>
                                Deviasi <b>{persenBertanda(deviasi)}</b>
                            </div>
                        </div>
                        <div className='pd-bar'>
                            <small><span>Progres fisik</span><span>{persen(d.fisik, 1)} / rencana {persen(d.rencana, 1)}</span></small>
                            <span className='plus-track pd-track-marker'>
                                <i style={{ width: `${Math.min(d.fisik, 100)}%`, background: barColor }} />
                                {d.rencana > 0 ? <em style={{ left: `calc(${Math.min(d.rencana, 100)}% - 1px)` }} /> : null}
                            </span>
                        </div>
                        <div className='pd-bar'>
                            <small><span>Realisasi keuangan</span><span>{persen(d.keuangan)} terbayar</span></small>
                            <span className='plus-track keu'><i style={{ width: `${Math.min(d.keuangan, 100)}%` }} /></span>
                        </div>
                    </div>
                </section>

                <section className='plus-kpi pd-kpi'>
                    <div className='plus-card'>
                        <small>Pagu anggaran</small>
                        <div className='plus-val'>{rupiah(d.pagu)}</div>
                        <div className='plus-sub'>APBD Kab. Cianjur TA {d.tahun}</div>
                    </div>
                    <div className='plus-card'>
                        <small>Nilai kontrak</small>
                        <div className='plus-val'>{d.kontrak.nilai ? rupiah(d.kontrak.nilai) : '—'}</div>
                        <div className='plus-sub'>
                            {d.kontrak.nilai ? `efisiensi ${rupiah(hemat)}` : 'Belum berkontrak'}
                        </div>
                    </div>
                    <div className='plus-card'>
                        <small>Sudah terbayar</small>
                        <div className='plus-val'>{d.terbayar ? rupiah(terbayar) : '—'}</div>
                        <div className='plus-sub'>{persen(d.keuangan)} dari nilai kontrak</div>
                    </div>
                    <div className='plus-card'>
                        <small>Sisa waktu</small>
                        <div className='plus-val'>
                            {(() => {
                                const sisa = sisaHari(d.kontrak.tgl_selesai)
                                if (sisa === null) return 'Belum terjadwal'
                                return sisa >= 0 ? `${sisa} hari` : `Lewat ${Math.abs(sisa)} hari`
                            })()}
                        </div>
                        <div className='plus-sub'>
                            Target {tanggalId(d.kontrak.tgl_selesai)} · SPK {tanggalId(d.kontrak.tgl_spk)}
                        </div>
                    </div>
                </section>

                <section className='plus-card'>
                    <h2>Tahapan pekerjaan</h2>
                    <p className='plus-hint'>Posisi paket pada alur perencanaan sampai serah terima</p>
                    <div className='pd-stepper'>
                        {TAHAP.map((t, i) => {
                            const cls = i < tahapIdx ? 'done' : i === tahapIdx ? 'now' : ''
                            return (
                                <div key={t} className={`pd-step ${cls}`}>
                                    <span className='pd-step-dot'>{i < tahapIdx ? '✓' : i + 1}</span>
                                    <b>{t}</b>
                                    <span>{i < tahapIdx ? 'Selesai' : i === tahapIdx ? 'Berlangsung' : 'Menunggu'}</span>
                                </div>
                            )
                        })}
                    </div>
                </section>

                <section className='plus-grid'>
                    <div className='plus-card'>
                        <h2>Kurva S paket ini</h2>
                        <p className='plus-hint'>Rencana vs realisasi fisik bulanan</p>
                        <KurvaPaket kurva={d.kurva} />
                    </div>
                    <div className='plus-card'>
                        <h2>Linimasa</h2>
                        <p className='plus-hint'>Perjalanan paket dari kontrak ke serah terima</p>
                        <Linimasa d={d} />
                    </div>
                </section>

                <section className='plus-grid'>
                    <div className='plus-card'>
                        <h2>Keuangan & termin</h2>
                        <p className='plus-hint'>Pagu, kontrak, realisasi pembayaran</p>
                        <div className='pd-fin'>
                            <div><span>Pagu anggaran</span><b>{rupiah(d.pagu)}</b></div>
                            <div><span>Nilai kontrak</span><b>{d.kontrak.nilai ? rupiah(d.kontrak.nilai) : '—'}</b></div>
                            <div><span>Sudah terbayar</span><b>{rupiah(terbayar)}</b></div>
                        </div>
                        {d.termin.length === 0 ? (
                            <div className='plus-empty'>Belum ada realisasi pembayaran.</div>
                        ) : (
                            <table className='plus-table'>
                                <thead>
                                    <tr><th>No. SP2D</th><th>Tanggal</th><th className='num'>Nilai</th></tr>
                                </thead>
                                <tbody>
                                    {d.termin.map((t, i) => (
                                        <tr key={`${t.nomor}-${i}`}>
                                            <td className='pd-mono'>{t.nomor || '—'}</td>
                                            <td>{tanggalId(t.tanggal)}</td>
                                            <td className='num'>{rupiah(t.nilai)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </section>

                <section className='plus-grid'>
                    <div className='plus-card'>
                        <h2>Informasi kontrak & para pihak</h2>
                        <dl className='pd-info'>
                            <div><dt>Penyedia</dt><dd>{d.kontrak.penyedia || '—'}</dd></div>
                            <div><dt>Bidang pengampu</dt><dd>Bidang {namaBidangTampil(d.kode_bidang, d.nama_bidang)} ({kodeBidangTampil(d.kode_bidang)})</dd></div>
                            <div><dt>Sub bidang</dt><dd>{d.sub_bidang}</dd></div>
                            <div><dt>Lokasi</dt><dd>{d.desa}, Kec. {d.kecamatan}</dd></div>
                            <div><dt>Pengawas</dt><dd>{d.pengawas}</dd></div>
                            <div><dt>Mulai (SPK)</dt><dd>{tanggalId(d.kontrak.tgl_spk)}</dd></div>
                            <div><dt>Target selesai</dt><dd>{tanggalId(d.kontrak.tgl_selesai)}</dd></div>
                        </dl>
                    </div>
                    <div className='plus-card'>
                        <h2>Catatan lapangan</h2>
                        <p className='plus-hint'>Laporan terakhir</p>
                        <p className='pd-catatan'>{d.catatan || 'Belum ada catatan.'}</p>
                    </div>
                </section>

                <section className='plus-card'>
                    <h2>Dokumen</h2>
                    <p className='plus-hint'>Jenis berkas tersimpan untuk paket ini</p>
                    {d.berkas.length === 0 ? (
                        <div className='plus-empty'>Belum ada berkas.</div>
                    ) : (
                        <div className='pd-dok-list'>
                            {d.berkas.map((b) => (
                                <span key={b.jenis} className='plus-chip'>
                                    {b.jenis} · {angka(b.jumlah)}
                                </span>
                            ))}
                        </div>
                    )}
                </section>

                <section className='plus-card'>
                    <div className='pd-tabs' role='tablist' aria-label='Data pendukung paket'>
                        {TAB_DETAIL.map((t) => (
                            <button
                                key={t.key}
                                type='button'
                                role='tab'
                                aria-selected={tab === t.key}
                                className={`pd-tab${tab === t.key ? ' aktif' : ''}`}
                                onClick={() => setTab(t.key)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    <div className='pd-tab-body'>
                        {tab === 'penerima' ? (
                            <PenerimaTabContent pekerjaanId={d.id} pekerjaanName={d.nama} />
                        ) : null}

                        {tab === 'foto' ? (
                            pekerjaan ? (
                                <FotoTabContent pekerjaanId={d.id} pekerjaan={pekerjaan} />
                            ) : (
                                <div className='plus-empty'>Memuat data paket…</div>
                            )
                        ) : null}

                        {tab === 'berkas' ? (
                            <BerkasTabContent pekerjaanId={d.id} namaPaket={d.nama} />
                        ) : null}

                        {tab === 'komponen' ? <OutputTabContent pekerjaanId={d.id} /> : null}
                    </div>
                </section>

                <footer className='plus-foot'>
                    <button type='button' className='pd-back' onClick={kembali}>
                        <ArrowLeft size={14} /> Kembali ke ringkasan arumanis+
                    </button>
                </footer>
        </>,
    )
}
