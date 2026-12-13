import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertTriangle, Building2, ClipboardList, FileCheck2, FileText, Wallet } from 'lucide-react'

import api from '@/lib/api-client'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPlusRingkasan } from '@/features/plus/api'
import { PlusPeta } from '@/features/plus/PlusPeta'
import { PlusPreviewFoto } from '@/features/plus/PlusPreviewFoto'
import { BadgeSeluruhBidang, PlusSide } from '@/features/plus/PlusSide'
import { bidangEfektif, bolehAksesBidang, saringBidangDiizinkan } from '@/lib/user-bidang'
import {
    GerbangBelumDitugaskan,
    PesanErrorPlus,
} from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import {
    angka,
    kodeBidangTampil,
    labelBidangPenuh,
    namaBidangTampil,
    persen,
    persenBertanda,
    rupiah,
    tanggalSingkat,
    useJudulPlus,
} from '@/features/plus/format'
import type { DokumentasiFoto, KurvaBulan, PaketPerhatian, SebaranKecamatan } from '@/features/plus/api'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import '@/features/plus/plus.css'

type PekerjaanList = {
    data: Pekerjaan[]
    meta?: { total?: number }
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des']

/**
 * Kurva S: rencana (pink putus-putus) vs realisasi (ungu penuh) per bulan.
 * API mengisi bulan tanpa laporan dengan 0; nilai 0 ditampilkan sebagai celah
 * (bukan garis jatuh ke nol) karena persen kumulatif tidak mungkin kembali ke 0.
 */
function KurvaS({ kurva }: { kurva: KurvaBulan[] }) {
    const w = 680
    const h = 230
    const pad = 24
    const left = 40
    const data = [...kurva].sort((a, b) => a.bulan - b.bulan).slice(0, 12)
    const adaData = data.some((d) => d.rencana > 0 || d.realisasi > 0)
    if (!adaData) {
        return <div className='plus-empty'>Belum ada laporan rencana/realisasi fisik tahun ini.</div>
    }
    const stepX = (w - pad - left) / 11
    const x = (bulan: number) => left + (bulan - 1) * stepX
    const y = (v: number) => h - pad - (Math.min(v, 100) / 100) * (h - pad * 2)

    /** Pecah garis menjadi segmen; bulan bernilai 0 = tidak ada laporan = celah. */
    const segmen = (key: 'rencana' | 'realisasi') => {
        const hasil: string[][] = []
        let jalan: string[] = []
        for (const d of data) {
            if (d[key] > 0) {
                jalan.push(`${x(d.bulan)},${y(d[key])}`)
            } else if (jalan.length) {
                hasil.push(jalan)
                jalan = []
            }
        }
        if (jalan.length) hasil.push(jalan)
        return hasil
    }

    return (
        <>
            <svg className='plus-svg' viewBox={`0 0 ${w} ${h}`} role='img' aria-label='Kurva S rencana dan realisasi fisik'>
                {[0, 25, 50, 75, 100].map((g) => (
                    <g key={g}>
                        <line x1={left} x2={w - pad} y1={y(g)} y2={y(g)} style={{ stroke: 'var(--p-line)' }} strokeWidth='1' strokeDasharray={g === 0 ? '0' : '3 4'} />
                        <text x={left - 8} y={y(g) + 3} textAnchor='end' fontSize='9.5' style={{ fill: 'var(--p-muted)' }}>
                            {g}
                        </text>
                    </g>
                ))}
                {segmen('rencana').map((pts, i) =>
                    pts.length > 1 ? (
                        <polyline key={`ren-${i}`} points={pts.join(' ')} fill='none' stroke='#d6336c' strokeWidth='2' strokeDasharray='5 4' strokeLinecap='round' />
                    ) : null,
                )}
                {segmen('realisasi').map((pts, i) =>
                    pts.length > 1 ? (
                        <polyline key={`real-${i}`} points={pts.join(' ')} fill='none' stroke='#7c4dbd' strokeWidth='2.5' strokeLinejoin='round' strokeLinecap='round' />
                    ) : null,
                )}
                {data.map((d) => (
                    <g key={d.bulan}>
                        {d.rencana > 0 ? (
                            <circle cx={x(d.bulan)} cy={y(d.rencana)} r='3' fill='#d6336c'>
                                <title>{`${BULAN[d.bulan - 1]} — rencana ${persen(d.rencana, 1)}`}</title>
                            </circle>
                        ) : null}
                        {d.realisasi > 0 ? (
                            <circle cx={x(d.bulan)} cy={y(d.realisasi)} r='3.5' fill='#7c4dbd'>
                                <title>{`${BULAN[d.bulan - 1]} — realisasi ${persen(d.realisasi, 1)}`}</title>
                            </circle>
                        ) : null}
                        <text x={x(d.bulan)} y={h - 6} textAnchor='middle' fontSize='10' style={{ fill: 'var(--p-muted)' }}>
                            {BULAN[d.bulan - 1]}
                        </text>
                    </g>
                ))}
            </svg>
            <div className='plus-legend'>
                <span><i style={{ background: '#d6336c' }} />Rencana</span>
                <span><i style={{ background: '#7c4dbd' }} />Realisasi</span>
            </div>
            <p className='plus-footnote'>
                Rata-rata persen dari paket yang melapor pada bulan tersebut. Bulan tanpa laporan ditampilkan
                sebagai celah, bukan nol — jadi garis tidak jatuh hanya karena belum ada yang melapor.
            </p>
        </>
    )
}

function TahapanBar({
    tahapan,
    hrefTahap,
}: {
    tahapan: { perencanaan: number; pengadaan: number; pelaksanaan: number; pengawasan: number; serah_terima: number }
    hrefTahap: (tahap: string) => string | null
}) {
    const items = [
        { key: 'perencanaan', label: 'Perencanaan', sub: 'DED, RAB & survei', value: tahapan.perencanaan, warna: '#94a3b8' },
        { key: 'pengadaan', label: 'Pengadaan', sub: 'Lelang / SPK', value: tahapan.pengadaan, warna: '#0369a1' },
        { key: 'pelaksanaan', label: 'Pelaksanaan', sub: 'Konstruksi', value: tahapan.pelaksanaan, warna: '#7c4dbd' },
        { key: 'pengawasan', label: 'Pengawasan', sub: 'Opname & uji mutu', value: tahapan.pengawasan, warna: '#d97706' },
        { key: 'serah_terima', label: 'Serah terima', sub: 'PHO / FHO', value: tahapan.serah_terima, warna: '#15803d' },
    ]
    const total = items.reduce((a, b) => a + b.value, 0)
    return (
        <div className='plus-pipeline'>
            {items.map((it) => {
                const href = hrefTahap(it.key)
                const isi = (
                    <>
                        <span className='plus-stage-dot' style={{ background: it.warna }} />
                        <b>{it.label}</b>
                        <span className='plus-stage-sub'>{it.sub}</span>
                        <strong>{angka(it.value)}</strong>
                        <span className='plus-stage-bar'>
                            <i style={{ width: `${total ? (it.value / total) * 100 : 0}%`, background: it.warna }} />
                        </span>
                    </>
                )
                return href ? (
                    <a key={it.key} className='plus-stage plus-stage-link' href={href} title={`Lihat paket tahap ${it.label.toLowerCase()}`}>
                        {isi}
                    </a>
                ) : (
                    <div className='plus-stage' key={it.key}>
                        {isi}
                    </div>
                )
            })}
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
                    <span className={`plus-chip ${r.cls}`}>{angka(r.value)}</span>
                    <div>
                        <div className='plus-jadwal-label'>
                            {r.label} · {total ? persen((r.value / total) * 100) : '—'}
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

function PerluPerhatian({ items, lingkupKosong }: { items: PaketPerhatian[]; lingkupKosong: string }) {
    if (items.length === 0) {
        return <div className='plus-empty'>Tidak ada paket terlambat lebih dari 5% {lingkupKosong}.</div>
    }
    return (
        <ul className='plus-perhatian'>
            {items.slice(0, 5).map((p) => (
                <li key={p.paket_id}>
                    <a href={`/plus/pekerjaan/${p.paket_id}`}>{p.nama}</a>
                    <div className='plus-perhatian-meta'>
                        <span className='plus-chip warn'>{kodeBidangTampil(p.kode)}</span>
                        <span>
                            realisasi {persen(p.realisasi, 1)} vs rencana {persen(p.rencana, 1)} · pagu {rupiah(p.pagu)}
                        </span>
                        <b>{persenBertanda(p.deviasi)}</b>
                    </div>
                </li>
            ))}
        </ul>
    )
}

function Sebaran({ items, bidangAktif }: { items: SebaranKecamatan[]; bidangAktif: string | null }) {
    if (items.length === 0) {
        return <div className='plus-empty'>Belum ada paket dengan kecamatan terisi.</div>
    }
    const max = Math.max(...items.map((i) => i.paket), 1)
    return (
        <div className='plus-bars'>
            {items.map((i) => (
                <a
                    className='plus-bar-row plus-bar-link'
                    key={i.nama}
                    href={`/plus/pekerjaan?q=${encodeURIComponent(i.nama)}${bidangAktif ? `&bidang=${encodeURIComponent(bidangAktif)}` : ''}`}
                    title={`Lihat paket di Kecamatan ${i.nama}`}
                >
                    <div className='plus-bar-top'>
                        <span style={{ color: 'var(--p-ink)', fontWeight: 800 }}>{i.nama}</span>
                        <span>
                            {angka(i.paket)} paket · {rupiah(i.pagu)}
                        </span>
                    </div>
                    <div className='plus-track'>
                        <i style={{ width: `${(i.paket / max) * 100}%` }} />
                    </div>
                </a>
            ))}
        </div>
    )
}

function Dokumentasi({ items }: { items: DokumentasiFoto[] }) {
    const [previewFoto, setPreviewFoto] = useState<number | null>(null)
    // Satu foto terbaru per paket: strip "terbaru" tidak boleh diisi tahapan
    // progres paket yang sama. Endpoint belum mengirim id paket, jadi
    // pengelompokan memakai nama paket dan tautan menuju pencarian nama itu.
    const perPaket = useMemo(() => {
        const terlihat = new Set<string>()
        const hasil: DokumentasiFoto[] = []
        for (const f of items) {
            const kunci = f.nama.trim().toLowerCase()
            if (terlihat.has(kunci)) continue
            terlihat.add(kunci)
            hasil.push(f)
        }
        return hasil
    }, [items])

    if (perPaket.length === 0) {
        return <div className='plus-empty'>Belum ada foto terdokumentasi pada tahun ini.</div>
    }
    return (
        <div className='plus-dok'>
            {perPaket.map((f, i) => (
                <figure key={f.media_id}>
                    <button
                        type='button'
                        className='pd-foto-tombol'
                        onClick={() => setPreviewFoto(i)}
                        title='Klik untuk pratinjau besar'
                        aria-label={`Pratinjau foto ${f.nama}`}
                    >
                        <img
                            src={f.url}
                            alt={`Foto ${f.keterangan ?? 'pekerjaan'} — ${f.nama}${f.tanggal ? `, ${tanggalSingkat(f.tanggal)}` : ''}`}
                            loading='lazy'
                        />
                    </button>
                    <figcaption>
                        <b>{f.keterangan ?? 'Foto pekerjaan'}</b>
                        <a href={`/plus/pekerjaan?q=${encodeURIComponent(f.nama)}`} title={`Cari paket: ${f.nama}`}>
                            {f.nama}
                        </a>
                        {f.tanggal ? <span className='plus-dok-tanggal'>{tanggalSingkat(f.tanggal)}</span> : null}
                    </figcaption>
                </figure>
            ))}
            <PlusPreviewFoto
                foto={perPaket.map((f) => ({
                    url: f.url,
                    keterangan: f.keterangan ?? 'Foto pekerjaan',
                    sub: `${f.nama}${f.tanggal ? ` · ${tanggalSingkat(f.tanggal)}` : ''}`,
                }))}
                indeks={previewFoto}
                onIndeks={setPreviewFoto}
                onTutup={() => setPreviewFoto(null)}
            />
        </div>
    )
}

function SkeletonKartu({ baris = 3 }: { baris?: number }) {
    return (
        <div className='plus-skeleton-blok' aria-hidden='true'>
            {Array.from({ length: baris }).map((_, i) => (
                <span key={i} className='plus-skeleton plus-skeleton-line' style={{ width: `${92 - i * 14}%` }} />
            ))}
        </div>
    )
}

export function PlusPage({ bidang: bidangAwal }: { bidang?: string }) {
    useJudulPlus('arumanis+ — Ringkasan')
    const { tahunAnggaran } = useAppSettingsValues()
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const aktifDiminta = bidangAwal?.trim() ? bidangAwal.trim().toUpperCase() : null
    // ?bidang= di luar izin diabaikan (multi-bidang → gabungan miliknya;
    // satu bidang → terkunci bidangnya), bukan layar kosong/403 membingungkan.
    const aktif = bidangEfektif(akses, aktifDiminta)

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({ to: '/plus', search: aktif ? { bidang: aktif } : {}, replace: true })
    }, [akses, aktif, aktifDiminta, belumDitugaskan, navigate])

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        const berikut = aktif === bersih ? undefined : bersih
        void navigate({ to: '/plus', search: berikut ? { bidang: berikut } : {} })
    }

    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
        enabled: !belumDitugaskan,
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
                    status: 'active',
                    ...(aktif ? { bidang: aktif } : {}),
                },
            }),
        staleTime: 60_000,
        placeholderData: (sebelumnya) => sebelumnya,
        enabled: !belumDitugaskan,
    })

    const pekerjaan = pekerjaanQuery.data?.data ?? []
    const ringkas = ringkasQuery.data
    const memuat = ringkasQuery.isLoading
    // Server sudah men-scope ringkasan ke bidang user; saringan klien ini
    // pertahanan kedua (mis. frontend baru bertemu backend lama).
    const semua = saringBidangDiizinkan(ringkas?.bidang ?? [], akses)
    const dipilih = aktif ? semua.find((b) => b.kode.toUpperCase() === aktif) : undefined
    const total = ringkas?.total
    const totalPaket = dipilih?.paket ?? total?.paket ?? 0
    const berkontrak = dipilih?.berkontrak ?? total?.berkontrak ?? 0
    const paguPaket = dipilih?.pagu ?? total?.pagu ?? 0
    const realisasi = dipilih?.sp2d ?? total?.sp2d ?? 0
    const paguKegiatan = dipilih ? dipilih.pagu_kegiatan : semua.reduce((a, b) => a + b.pagu_kegiatan, 0)
    const pctKontrak = totalPaket > 0 ? (berkontrak / totalPaket) * 100 : 0
    const pctKeuangan = paguPaket > 0 ? (realisasi / paguPaket) * 100 : 0

    const bidangRingkas = useMemo(
        () =>
            saringBidangDiizinkan(ringkas?.bidang ?? [], akses).map((b) => ({
                kode: b.kode,
                name: namaBidangTampil(b.kode, b.nama),
                warna: b.warna,
                paket: b.paket,
                pagu: b.pagu,
                berkontrak: b.berkontrak,
                belumBerkontrak: b.belum_berkontrak,
                progres: b.progres_fisik,
                keuangan: b.persen_keuangan,
            })),
        [ringkas, akses],
    )

    // Widget ringkasan (tahapan, kurva, jadwal, sebaran, foto) datang dari
    // endpoint yang belum mendukung filter bidang: saat satu bidang dipilih,
    // widget itu diberi badge "Seluruh bidang" dan caption-nya tidak diubah
    // seolah-olah datanya milik bidang terpilih. Perhatian bisa difilter di
    // klien karena setiap item membawa kode bidangnya.
    const perhatian = (ringkas?.perhatian ?? []).filter(
        (p) => bolehAksesBidang(akses, p.kode) && (!aktif || p.kode.toUpperCase() === aktif),
    )
    const bidangKosong = !memuat && dipilih !== undefined && dipilih.paket === 0
    const gabungan = labelGabunganBidang(akses)
    const lingkup = dipilih ? labelBidangPenuh(dipilih.kode, dipilih.nama) : gabungan
    // Badge gabungan hanya perlu saat satu bidang dipilih dari beberapa yang
    // boleh dilihat; user satu bidang memang hanya melihat bidangnya.
    const tampilBadgeGabungan = Boolean(dipilih) && !akses.satuBidang
    const labelBadgeGabungan = akses.mode === 'terbatas' ? 'Semua bidang Anda' : 'Seluruh bidang'

    const hrefTahap = (tahap: string) => {
        // Hanya tahap perencanaan yang punya padanan filter persis di daftar
        // (belum berkontrak); tahap lain belum bisa difilter dari parameter
        // yang tersedia, jadi tidak dibuat tautan yang menyesatkan.
        if (tahap !== 'perencanaan') return null
        const params = new URLSearchParams({ kontrak: 'belum', status: 'active' })
        if (aktif) params.set('bidang', aktif)
        return `/plus/pekerjaan?${params.toString()}`
    }

    if (belumDitugaskan) {
        return (
            <div className='plus-root'>
                <PlusSide bidang={[]} aktif={null} onToggle={() => undefined} nav='ringkasan' />
                <main className='plus-main'>
                    <GerbangBelumDitugaskan />
                </main>
            </div>
        )
    }

    return (
        <div className='plus-root'>
            <PlusSide
                bidang={bidangRingkas.map((b) => ({ kode: b.kode, nama: b.name, warna: b.warna, paket: b.paket }))}
                aktif={aktif}
                onToggle={pilihBidang}
                nav='ringkasan'
                memuatBidang={memuat}
                footer={
                    memuat ? (
                        <SkeletonKartu baris={2} />
                    ) : (
                        <>
                            <b>Realisasi keuangan TA {tahunAnggaran}</b>
                            <div className='plus-bar'>
                                <i style={{ width: `${Math.min(pctKeuangan, 100)}%` }} />
                            </div>
                            <span>
                                {rupiah(realisasi)} dari pagu paket {rupiah(paguPaket)} ({persen(pctKeuangan)})
                                {dipilih ? ` · ${kodeBidangTampil(dipilih.kode)}` : ` · ${gabungan}`}
                            </span>
                        </>
                    )
                }
            />

            <main className='plus-main'>
                <header className='plus-hero plus-hero-ringkas' id='ringkasan'>
                    <div>
                        <h1>Ringkasan pekerjaan TA {tahunAnggaran}</h1>
                        {memuat ? (
                            <p aria-live='polite'>Memuat data {lingkup}…</p>
                        ) : ringkasQuery.isError ? (
                            <PesanErrorPlus
                                error={ringkasQuery.error}
                                fallback='Data ringkasan gagal dimuat.'
                                onRetry={() => void ringkasQuery.refetch()}
                            />
                        ) : bidangKosong && dipilih ? (
                            <p>
                                Belum ada paket {labelBidangPenuh(dipilih.kode, dipilih.nama)} pada TA{' '}
                                {tahunAnggaran}.
                                {tampilBadgeGabungan
                                    ? ` Angka di bawah yang bertanda “${labelBadgeGabungan}” adalah gabungan ${gabungan}, bukan data ${kodeBidangTampil(dipilih.kode)}.`
                                    : ''}
                            </p>
                        ) : (
                            <p>
                                {angka(totalPaket)} paket aktif (tidak termasuk paket batal), {angka(berkontrak)}{' '}
                                sudah berkontrak ({persen(pctKontrak)}) di {lingkup}.
                            </p>
                        )}
                    </div>
                    <div className='plus-actions'>
                        <a
                            className='plus-btn plus-btn-primary'
                            href={aktif ? `/plus/progres?bidang=${aktif}` : '/plus/progres'}
                        >
                            <FileCheck2 size={16} />
                            Buka Input Progres
                        </a>
                        <a
                            className='plus-btn'
                            href={aktif ? `/plus/laporan?bidang=${aktif}` : '/plus/laporan'}
                        >
                            <FileText size={16} />
                            Lihat Laporan Rekap
                        </a>
                    </div>
                </header>

                {/* Ruang kendali: layar pertama menjawab berapa paket, berapa
                    uang terserap, dan apa yang bermasalah. */}
                <section className='plus-kendali' aria-label='Ruang kendali'>
                    <div className='plus-kendali-kiri'>
                        <div className='plus-kpi plus-kpi-kendali' aria-label='Indikator utama'>
                            <div className='plus-card'>
                                <small><ClipboardList size={13} /> Paket aktif</small>
                                <div className='plus-val'>{memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(totalPaket)}</div>
                                <div className='plus-sub'>
                                    {memuat ? 'memuat…' : `${angka(berkontrak)} berkontrak · paket batal tidak dihitung`}
                                </div>
                            </div>
                            <div className='plus-card'>
                                <small><Wallet size={13} /> Pagu paket</small>
                                <div className='plus-val'>{memuat ? <span className='plus-skeleton plus-skeleton-val' /> : rupiah(paguPaket)}</div>
                                <div className='plus-sub'>
                                    {memuat ? 'memuat…' : `pagu kegiatan induk ${rupiah(paguKegiatan)}`}
                                </div>
                            </div>
                            <div className='plus-card'>
                                <small><FileCheck2 size={13} /> Realisasi keuangan</small>
                                <div className='plus-val'>{memuat ? <span className='plus-skeleton plus-skeleton-val' /> : rupiah(realisasi)}</div>
                                <div className='plus-sub'>{memuat ? 'memuat…' : `${persen(pctKeuangan)} dari pagu paket`}</div>
                            </div>
                            <div className='plus-card'>
                                <small><Building2 size={13} /> Kegiatan</small>
                                <div className='plus-val'>
                                    {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(dipilih ? dipilih.kegiatan : (total?.kegiatan ?? 0))}
                                </div>
                                <div className='plus-sub'>
                                    {dipilih
                                        ? labelBidangPenuh(dipilih.kode, dipilih.nama)
                                        : akses.mode === 'semua'
                                          ? '3 bidang pengampu'
                                          : 'Bidang pengampu Anda'}
                                </div>
                            </div>
                        </div>
                        <p className='plus-footnote'>
                            Pagu paket adalah total pagu paket aktif; pagu kegiatan adalah anggaran kegiatan
                            induknya (termasuk belanja di luar paket), jadi keduanya memang berbeda.
                        </p>
                    </div>

                    <div className='plus-card plus-card-perhatian'>
                        <h2>
                            <AlertTriangle size={16} /> Perlu perhatian
                        </h2>
                        <p className='plus-hint'>
                            Paket terlambat lebih dari 5% dari rencana, deviasi terbesar lebih dulu · {lingkup}.
                        </p>
                        {memuat ? (
                            <SkeletonKartu />
                        ) : (
                            <PerluPerhatian items={perhatian} lingkupKosong={dipilih ? `di ${lingkup}` : ''} />
                        )}
                        <p className='plus-perhatian-lanjut'>
                            <a href={`/plus/butuh-tindakan${aktif ? `?bidang=${encodeURIComponent(aktif)}` : ''}`}>
                                Lihat semua di Butuh Tindakan →
                            </a>
                        </p>
                    </div>
                </section>

                {/* Panel perbandingan 3 bidang: struktur utama arumanis+.
                    Menyerap panel "Progres per bidang" lama agar tidak ada dua
                    panel berisi sama. Klik kolom = filter bidang (URL ?bidang=). */}
                <section
                    className='plus-card'
                    id='bidang'
                    aria-label={akses.mode === 'semua' ? 'Perbandingan tiga bidang pengampu' : 'Bidang pengampu Anda'}
                >
                    <div className='plus-panel-bidang-kepala'>
                        <div>
                            <h2>{akses.mode === 'semua' ? 'Tiga bidang pengampu' : 'Bidang pengampu Anda'}</h2>
                            <p className='plus-hint'>
                                {akses.mode === 'semua'
                                    ? `Perbandingan AMS, PKP, dan Bangtah pada TA ${tahunAnggaran}. Klik bidang untuk memfilter halaman ini; klik lagi untuk melepasnya.`
                                    : akses.satuBidang
                                      ? `Data arumanis+ Anda hanya untuk ${lingkup} pada TA ${tahunAnggaran}.`
                                      : `Bidang yang menjadi akses Anda pada TA ${tahunAnggaran}. Klik bidang untuk memfilter halaman ini; klik lagi untuk melepasnya.`}
                            </p>
                        </div>
                        {aktif && !akses.satuBidang ? (
                            <button
                                type='button'
                                className='plus-btn plus-btn-ringkas'
                                onClick={() => pilihBidang(aktif)}
                            >
                                {akses.mode === 'terbatas' ? 'Tampilkan semua bidang saya' : 'Tampilkan semua bidang'}
                            </button>
                        ) : null}
                    </div>
                    {memuat ? (
                        <SkeletonKartu baris={4} />
                    ) : (
                        <div className='plus-bidang-panel'>
                            {bidangRingkas.map((b) => {
                                const terpilih = aktif === b.kode.toUpperCase()
                                const kosong = b.paket === 0
                                return (
                                    <button
                                        type='button'
                                        key={b.kode}
                                        className={`plus-bidang-kolom${terpilih ? ' aktif' : ''}${kosong ? ' kosong' : ''}`}
                                        onClick={() => pilihBidang(b.kode.toUpperCase())}
                                        disabled={akses.satuBidang}
                                        aria-pressed={terpilih}
                                        aria-label={`${labelBidangPenuh(b.kode, b.name)}${akses.satuBidang ? ', bidang Anda' : terpilih ? ', filter aktif, klik untuk melepas' : ', klik untuk memfilter'}`}
                                    >
                                        <span className='plus-bidang-kolom-kepala'>
                                            <i className='plus-dot-bidang' style={{ background: b.warna }} />
                                            <b>{kodeBidangTampil(b.kode)}</b>
                                            {terpilih ? (
                                                <span className='plus-chip ok'>
                                                    {akses.satuBidang ? 'Bidang Anda' : 'Filter aktif'}
                                                </span>
                                            ) : null}
                                        </span>
                                        <span className='plus-bidang-kolom-nama'>{b.name}</span>
                                        {kosong ? (
                                            <>
                                                <span className='plus-bidang-kolom-besar'>0 paket</span>
                                                <span className='plus-bidang-kolom-kosong'>
                                                    Belum ada paket TA {tahunAnggaran}. Kolom ini akan terisi begitu
                                                    paket bidang ini masuk.
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <span className='plus-bidang-kolom-besar'>
                                                    {angka(b.paket)} paket
                                                    <small>pagu {rupiah(b.pagu)}</small>
                                                </span>
                                                <span className='plus-bidang-kolom-baris'>
                                                    <span>Fisik</span>
                                                    <b>{persen(b.progres)}</b>
                                                </span>
                                                <span className='plus-track'>
                                                    <i style={{ width: `${Math.min(b.progres, 100)}%`, background: b.warna }} />
                                                </span>
                                                <span className='plus-bidang-kolom-baris'>
                                                    <span>Keuangan</span>
                                                    <b>{persen(b.keuangan)}</b>
                                                </span>
                                                <span className='plus-track keu'>
                                                    <i style={{ width: `${Math.min(b.keuangan, 100)}%` }} />
                                                </span>
                                                <span className='plus-bidang-kolom-meta'>
                                                    {angka(b.berkontrak)} berkontrak
                                                    {b.belumBerkontrak > 0
                                                        ? ` · ${angka(b.belumBerkontrak)} belum berkontrak`
                                                        : ''}
                                                </span>
                                            </>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </section>

                <section className='plus-card plus-tahapan-strip' id='tahapan'>
                    <h2>
                        Alur tahapan pekerjaan <BadgeSeluruhBidang tampil={tampilBadgeGabungan} label={labelBadgeGabungan} />
                    </h2>
                    {memuat ? (
                        <SkeletonKartu baris={2} />
                    ) : (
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
                            hrefTahap={hrefTahap}
                        />
                    )}
                    <details className='plus-aturan'>
                        <summary>Bagaimana tahap ditentukan?</summary>
                        <p>
                            Belum berkontrak → Perencanaan; berkontrak tanpa realisasi → Pengadaan; realisasi
                            1–79% → Pelaksanaan; 80–99% → Pengawasan; ≥100% → Serah terima. Angka tahapan adalah
                            gabungan {gabungan}.
                        </p>
                    </details>
                </section>

                <section className='plus-grid' id='kurva'>
                    <div className='plus-card'>
                        <h2>
                            Kurva S — rencana vs realisasi fisik <BadgeSeluruhBidang tampil={tampilBadgeGabungan} label={labelBadgeGabungan} />
                        </h2>
                        <p className='plus-hint'>TA {tahunAnggaran}, gabungan {gabungan}.</p>
                        {memuat ? <SkeletonKartu baris={5} /> : <KurvaS kurva={ringkas?.kurva ?? []} />}
                    </div>

                    <div className='plus-card'>
                        <h2>
                            Status jadwal paket <BadgeSeluruhBidang tampil={tampilBadgeGabungan} label={labelBadgeGabungan} />
                        </h2>
                        <p className='plus-hint'>Deviasi realisasi fisik terhadap rencana terbaru, {gabungan}.</p>
                        {memuat ? (
                            <SkeletonKartu baris={4} />
                        ) : (
                            <StatusJadwal
                                jadwal={ringkas?.jadwal ?? { terlambat: 0, tepat: 0, lebih_cepat: 0, belum_progres: 0 }}
                            />
                        )}
                    </div>
                </section>

                <section className='plus-card' id='peta'>
                    <h2>
                        Sebaran pekerjaan per kecamatan <BadgeSeluruhBidang tampil={tampilBadgeGabungan} label={labelBadgeGabungan} />
                    </h2>
                    <p className='plus-hint'>
                        Batas kecamatan dari GeoJSON BPS 2020; makin gelap = makin banyak paket, {gabungan}.
                        Klik nama kecamatan untuk melihat paketnya. Daftar di kanan hanya 8 kecamatan teratas.
                    </p>
                    {memuat ? (
                        <SkeletonKartu baris={5} />
                    ) : (
                        <div className='plus-map-grid'>
                            <PlusPeta items={ringkas?.sebaran_kecamatan ?? []} />
                            <Sebaran items={(ringkas?.sebaran_kecamatan ?? []).slice(0, 8)} bidangAktif={aktif} />
                        </div>
                    )}
                </section>

                <section className='plus-card' id='dokumentasi'>
                    <h2>
                        Dokumentasi foto lapangan <BadgeSeluruhBidang tampil={tampilBadgeGabungan} label={labelBadgeGabungan} />
                    </h2>
                    <p className='plus-hint'>Foto terbaru, satu per paket, {gabungan}.</p>
                    {memuat ? <SkeletonKartu baris={3} /> : <Dokumentasi items={ringkas?.dokumentasi ?? []} />}
                </section>

                <section className='plus-card' id='daftar'>
                    <h2>Daftar pekerjaan — pagu terbesar</h2>
                    <p className='plus-hint'>
                        {pekerjaanQuery.isLoading
                            ? 'Memuat paket…'
                            : `${angka(pekerjaan.length)} paket aktif dengan pagu tertinggi pada TA ${tahunAnggaran}${dipilih ? ` di ${lingkup}` : ''}.`}
                    </p>
                    {pekerjaanQuery.isLoading ? (
                        <SkeletonKartu baris={5} />
                    ) : pekerjaanQuery.isError ? (
                        <PesanErrorPlus
                            error={pekerjaanQuery.error}
                            fallback='Daftar paket gagal dimuat.'
                            onRetry={() => void pekerjaanQuery.refetch()}
                        />
                    ) : pekerjaan.length === 0 ? (
                        <div className='plus-empty'>
                            {dipilih
                                ? `Belum ada paket ${lingkup} pada TA ${tahunAnggaran}.`
                                : 'Belum ada pekerjaan pada tahun ini.'}
                        </div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table'>
                                <thead>
                                    <tr>
                                        <th>Paket</th>
                                        <th>Bidang</th>
                                        <th className='num'>Pagu</th>
                                        <th className='num'>Fisik</th>
                                        <th className='num'>Deviasi</th>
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
                    <p className='plus-footnote'>
                        <a href={`/plus/pekerjaan${aktif ? `?bidang=${encodeURIComponent(aktif)}` : ''}`}>
                            Lihat semua paket{dipilih ? ` ${kodeBidangTampil(dipilih.kode)}` : ''} →
                        </a>
                    </p>
                </section>

                <p className='plus-foot'>
                    arumanis+ · e-Monitoring Pekerjaan Terpadu Disperkim Kab. Cianjur · TA {tahunAnggaran}
                </p>
            </main>
        </div>
    )
}
