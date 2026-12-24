import { useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ChevronDown, ExternalLink, FileSignature, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import {
    getCatatanLapangan,
    getPlusPekerjaanDetail,
    tambahCatatanLapangan,
} from '@/features/plus/detail-api'
import type { PlusPekerjaanDetail as DetailPaket } from '@/features/plus/detail-api'
import { KurvaSDetail, SkeletonDetail } from '@/features/plus/detail-shared'
import {
    labelJenisDokumen,
    statusWaktu,
    tanggalPanjang,
    useBidangSide,
    waktuIndonesia,
} from '@/features/plus/detail-helpers'
import { PlusSide } from '@/features/plus/PlusSide'
import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import {
    GerbangBelumDitugaskan,
    PenolakanBidang,
    PesanErrorPlus,
} from '@/features/plus/akses-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusAssignPengawas } from '@/features/plus/PlusAssignPengawas'
import { PlusTagEditor } from '@/features/plus/PlusTags'
import { PlusPreviewFoto } from '@/features/plus/PlusPreviewFoto'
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
import { getMasaPemeliharaan } from '@/features/laporan/api/masa-pemeliharaan'
import PenerimaTabContent from '@/features/pekerjaan/components/PenerimaTabContent'
import FotoTabContent from '@/features/pekerjaan/components/FotoTabContent'
import BerkasTabContent from '@/features/pekerjaan/components/BerkasTabContent'
import OutputTabContent from '@/features/pekerjaan/components/OutputTabContent'
import { outputUntukBidang } from '@/features/pekerjaan/components/output-bidang'
import '@/features/plus/plus.css'

const TAHAP = [
    { nama: 'Perencanaan', ket: 'DED, RAB & survei' },
    { nama: 'Pengadaan', ket: 'Lelang / SPK' },
    { nama: 'Pelaksanaan', ket: 'Konstruksi' },
    { nama: 'Pengawasan', ket: 'Opname & uji mutu' },
    { nama: 'Serah terima', ket: 'BAST & masa pemeliharaan' },
]

function Ring({ value, color }: { value: number; color: string }) {
    const r = 40
    const c = 2 * Math.PI * r
    return (
        <div className='pd-ring'>
            <svg width='92' height='92' viewBox='0 0 92 92' role='img' aria-label={`Progres fisik ${persen(value, 1)}`}>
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
                <b>{persen(value)}</b>
                <span>FISIK</span>
            </div>
        </div>
    )
}

function Linimasa({ d }: { d: DetailPaket }) {
    const item: { tanggal: string | null; judul: string; ket: string; nada?: string }[] = []
    if (d.kontrak.tgl_spk) {
        item.push({ tanggal: d.kontrak.tgl_spk, judul: 'Kontrak / SPK ditandatangani', ket: 'Mulai masa pelaksanaan' })
    }
    ;[...d.termin]
        .sort((a, b) => (a.tanggal ?? '').localeCompare(b.tanggal ?? ''))
        .forEach((t) =>
            item.push({
                tanggal: t.tanggal,
                judul: `Pembayaran SP2D · ${rupiah(t.nilai)}`,
                ket: t.nomor || 'tanpa nomor',
            }),
        )
    if (d.kontrak.tgl_selesai) {
        const waktu = statusWaktu({ tglSelesai: d.kontrak.tgl_selesai, fisik: d.fisik })
        item.push({
            tanggal: d.kontrak.tgl_selesai,
            judul: 'Target selesai (PHO / FHO)',
            ket: waktu.label,
            nada: waktu.nada,
        })
    }
    if (item.length === 0) return <div className='plus-empty'>Belum ada peristiwa tercatat.</div>
    return (
        <ul className='pd-timeline'>
            {item.map((it, i) => (
                <li key={`${it.judul}-${i}`}>
                    <span className={`pd-tl-dot${it.nada ? ` nada-${it.nada}` : ''}`} />
                    <div>
                        <b>{it.judul}</b>
                        <span className='pd-tl-ket'>
                            {tanggalPanjang(it.tanggal)} · <span className='pd-mono-wrap'>{it.ket}</span>
                        </span>
                    </div>
                </li>
            ))}
        </ul>
    )
}


const MAKS_ISI_CATATAN = 2000

/**
 * Kartu catatan lapangan: catatan paket lama (d.catatan, bila ada) tetap
 * ditampilkan sebagai "Catatan paket", di bawahnya daftar catatan lapangan
 * dari endpoint catatan plus (terbaru dulu) dan form tambah catatan.
 * Hanya dirender setelah gerbang bidang detail lolos, jadi daftar/form ini
 * tidak pernah menyentuh paket bidang lain.
 */
function CatatanLapangan({
    pekerjaanId,
    catatanPaket,
}: {
    pekerjaanId: number
    catatanPaket: string
}) {
    const queryClient = useQueryClient()
    const [formTerbuka, setFormTerbuka] = useState(false)
    const [isi, setIsi] = useState('')
    const [galat, setGalat] = useState<string | null>(null)
    const query = useQuery({
        queryKey: ['plus-pekerjaan-catatan', pekerjaanId],
        queryFn: () => getCatatanLapangan(pekerjaanId),
        staleTime: 30_000,
    })
    const simpan = useMutation({
        mutationFn: (teks: string) => tambahCatatanLapangan(pekerjaanId, teks),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: ['plus-pekerjaan-catatan', pekerjaanId],
            })
            setIsi('')
            setGalat(null)
            setFormTerbuka(false)
            toast.success('Catatan lapangan ditambahkan')
        },
        onError: (e: unknown) =>
            toast.error(getApiErrorMessage(e, 'Catatan lapangan gagal disimpan. Coba lagi.')),
    })
    const kirim = () => {
        const teks = isi.trim()
        if (!teks) {
            setGalat('Isi catatan wajib diisi.')
            return
        }
        setGalat(null)
        simpan.mutate(teks)
    }
    const batal = () => {
        setFormTerbuka(false)
        setIsi('')
        setGalat(null)
    }
    const daftar = query.data?.data ?? []

    return (
        <>
            <div className='pd-catatan-kepala'>
                <div>
                    <h2>Catatan lapangan</h2>
                    <p className='plus-hint'>Catatan kunjungan dan pemantauan lapangan paket ini</p>
                </div>
                {!formTerbuka ? (
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => setFormTerbuka(true)}
                    >
                        <Plus size={15} aria-hidden='true' /> Tambah catatan
                    </button>
                ) : null}
            </div>
            {catatanPaket.trim() ? (
                <div className='pd-catatan-paket'>
                    <span>Catatan paket</span>
                    <p className='pd-catatan'>{catatanPaket}</p>
                </div>
            ) : null}
            {formTerbuka ? (
                <div className='pd-catatan-form'>
                    <label className='plus-field' htmlFor='pd-catatan-isi'>
                        Isi catatan
                        <textarea
                            id='pd-catatan-isi'
                            className='plus-input'
                            value={isi}
                            rows={4}
                            maxLength={MAKS_ISI_CATATAN}
                            autoFocus
                            placeholder='Tulis temuan atau kondisi lapangan…'
                            aria-invalid={galat ? true : undefined}
                            aria-describedby='pd-catatan-hitungan'
                            disabled={simpan.isPending}
                            onChange={(e) => {
                                setIsi(e.target.value)
                                if (galat) setGalat(null)
                            }}
                        />
                    </label>
                    <div className='pd-catatan-form-bawah'>
                        {galat ? (
                            <p className='pd-catatan-galat' role='alert'>
                                {galat}
                            </p>
                        ) : null}
                        <span id='pd-catatan-hitungan' className='pd-catatan-hitungan'>
                            {angka(isi.length)}/{angka(MAKS_ISI_CATATAN)} karakter
                        </span>
                    </div>
                    <div className='plus-form-aksi'>
                        <button
                            type='button'
                            className='plus-btn'
                            disabled={simpan.isPending}
                            onClick={batal}
                        >
                            Batal
                        </button>
                        <button
                            type='button'
                            className='plus-btn plus-btn-primary'
                            disabled={simpan.isPending}
                            onClick={kirim}
                        >
                            {simpan.isPending ? 'Menyimpan…' : 'Simpan'}
                        </button>
                    </div>
                </div>
            ) : null}
            {query.isLoading ? (
                <div
                    className='plus-skeleton-blok pd-catatan-skeleton'
                    aria-busy='true'
                    aria-label='Memuat catatan lapangan'
                >
                    <span className='plus-skeleton plus-skeleton-line' />
                    <span className='plus-skeleton plus-skeleton-line' style={{ width: '70%' }} />
                    <span className='plus-skeleton plus-skeleton-line' style={{ width: '45%' }} />
                </div>
            ) : query.isError ? (
                <PesanErrorPlus
                    error={query.error}
                    fallback='Catatan lapangan tidak bisa dimuat. Periksa koneksi lalu coba lagi.'
                    onRetry={() => void query.refetch()}
                />
            ) : daftar.length === 0 ? (
                <div className='plus-empty pd-catatan-kosong'>Belum ada catatan lapangan.</div>
            ) : (
                <ul className='pd-catatan-list'>
                    {daftar.map((c) => (
                        <li key={c.id}>
                            <p>{c.isi}</p>
                            <small>
                                {(c.penulis ?? '').trim() || '—'} · {waktuIndonesia(c.dibuat_pada)}
                            </small>
                        </li>
                    ))}
                </ul>
            )}
        </>
    )
}

const TAB_DETAIL = [
    { key: 'penerima', label: 'Penerima', ket: 'KK & jiwa penerima manfaat paket ini' },
    { key: 'komponen', label: 'Output', ket: 'Komponen output yang direncanakan' },
    { key: 'foto', label: 'Foto', ket: 'Dokumentasi foto tahapan 0–100%' },
    { key: 'berkas', label: 'Berkas', ket: 'Dokumen tersimpan untuk paket ini' },
] as const

type TabDetail = (typeof TAB_DETAIL)[number]['key']

export function PlusPekerjaanDetail({ id }: { id: string }) {
    useJudulPlus('arumanis+ — Detail Paket')
    const { tahunAnggaran } = useAppSettingsValues()
    const navigate = useNavigate()
    const [tab, setTab] = useState<TabDetail>('penerima')
    const [panelTerbuka, setPanelTerbuka] = useState(false)
    const [previewFoto, setPreviewFoto] = useState<number | null>(null)

    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const query = useQuery({
        queryKey: ['plus-pekerjaan-detail', id],
        queryFn: () => getPlusPekerjaanDetail(id),
        staleTime: 30_000,
        enabled: !belumDitugaskan,
    })
    const d = query.data
    // Bidang paket diketahui dari respons detail plus (kode_bidang). Data
    // klasik (penerima/foto/berkas) hanya diambil bila bidangnya diizinkan,
    // agar paket bidang lain tidak ikut terunduh ke klien.
    const bidangDiizinkan = d ? bolehAksesBidang(akses, d.kode_bidang) : false
    const pekerjaanQuery = useQuery({
        queryKey: ['pekerjaan', id],
        queryFn: () => getPekerjaanById(Number(id)),
        staleTime: 30_000,
        enabled: Boolean(d) && bidangDiizinkan,
    })
    const pekerjaan = pekerjaanQuery.data?.data
    // BAST (register BASTP kontrak) adalah awal masa pemeliharaan; datanya
    // sudah ada di apiamis lewat rekap masa pemeliharaan (nomor + tanggal).
    const masaQuery = useQuery({
        queryKey: ['plus-masa-pemeliharaan', String(tahunAnggaran)],
        queryFn: () => getMasaPemeliharaan(String(tahunAnggaran)),
        staleTime: 30_000,
        enabled: Boolean(d) && bidangDiizinkan && (d?.fisik ?? 0) >= 100,
    })
    const bast = masaQuery.data?.data.find((r) => r.paket.some((pk) => pk.pekerjaan_id === d?.id))
    const { bidangSide, memuatBidang } = useBidangSide(tahunAnggaran)

    const kodePaket = d?.kode_bidang && d.kode_bidang !== '-' ? d.kode_bidang.toUpperCase() : null
    const kodeAktif = kodePaket && bidangDiizinkan ? kodePaket : bidangEfektif(akses, null)
    const kembali = () => navigate({ to: '/plus', search: kodeAktif ? { bidang: kodeAktif } : {} })
    const keDaftar = () =>
        navigate({ to: '/plus/pekerjaan', search: kodeAktif ? { bidang: kodeAktif } : {} })
    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        void navigate({ to: '/plus', search: kodeAktif === bersih ? {} : { bidang: bersih } })
    }

    const shell = (isi: ReactNode) => (
        <div className='plus-root pd-root'>
            <PlusSide
                bidang={bidangSide}
                aktif={kodeAktif}
                onToggle={pilihBidang}
                nav='pekerjaan'
                memuatBidang={memuatBidang}
            />
            <main className='plus-main'>{isi}</main>
        </div>
    )

    if (belumDitugaskan) {
        return shell(<GerbangBelumDitugaskan />)
    }
    if (query.isLoading) {
        return shell(<SkeletonDetail label='Memuat detail paket' />)
    }
    if (query.isError || !d) {
        return shell(
            <section className='plus-card'>
                <h2>Detail paket tidak bisa dimuat</h2>
                {query.isError ? (
                    <PesanErrorPlus
                        error={query.error}
                        fallback='Permintaan ke server gagal. Periksa koneksi lalu coba lagi.'
                        onRetry={() => void query.refetch()}
                    />
                ) : (
                    <p className='plus-hint'>Paket tidak ditemukan.</p>
                )}
                <div className='pd-aksi-baris'>
                    <button type='button' className='plus-btn' onClick={keDaftar}>
                        Kembali ke daftar pekerjaan
                    </button>
                </div>
            </section>,
        )
    }
    if (!bidangDiizinkan) {
        // Jangan tampilkan data paket bidang lain yang terlanjur terunduh.
        return shell(<PenolakanBidang kode={kodePaket} jenis='paket' />)
    }

    const batal = d.status === 'canceled'
    const deviasi = d.fisik - d.rencana
    const tahapIdx = !d.kontrak.nilai ? 0 : d.fisik >= 100 ? 4 : d.fisik >= 80 ? 3 : d.fisik > 0 ? 2 : 1
    const hemat = d.kontrak.nilai ? d.pagu - d.kontrak.nilai : 0
    const sisaBayar = d.kontrak.nilai ? Math.max(d.kontrak.nilai - d.terbayar, 0) : 0
    const waktu = statusWaktu({ tglSelesai: d.kontrak.tgl_selesai, fisik: d.fisik })
    const barColor = deviasi < -5 ? '#c2410c' : deviasi < 0 ? '#d97706' : '#7c4dbd'
    const deviasiChip =
        deviasi < -5 ? 'plus-chip warn' : deviasi < 0 ? 'plus-chip' : 'plus-chip ok'
    const kontrakPaket = pekerjaan?.kontrak ?? []
    const jumlahBerkas = d.berkas.reduce((a, b) => a + (Number(b.jumlah) || 0), 0)
    const hitunganTab: Record<TabDetail, number | null> = {
        penerima: pekerjaan?.penerima_count ?? null,
        foto: pekerjaan?.foto_count ?? null,
        berkas: jumlahBerkas,
        komponen: pekerjaan?.output?.length ?? null,
    }
    const tabAktif = TAB_DETAIL.find((t) => t.key === tab) ?? TAB_DETAIL[0]

    return shell(
        <>
            <nav className='pd-crumb' aria-label='Jejak halaman'>
                <button type='button' onClick={kembali} className='pd-back'>← Ringkasan</button>
                <span className='pd-sep' aria-hidden='true'>/</span>
                <button type='button' onClick={keDaftar} className='pd-back'>Daftar pekerjaan</button>
                <span className='pd-sep' aria-hidden='true'>/</span>
                <span className='pd-mono'>Paket #{d.id}</span>
                <span className='pd-actions'>
                    <a className='plus-btn' href={`/plus/progres/${d.id}`}>Input progres lapangan</a>
                    <a className='plus-btn' href={`/pekerjaan/${d.id}`}>
                        Buka di arumanis klasik <ExternalLink size={14} aria-hidden='true' />
                    </a>
                </span>
            </nav>

            {/* ---------- Header paket ---------- */}
            <section className='plus-card pd-hero'>
                <div>
                    <span className='pd-kode'>Paket #{d.id} · TA {d.tahun}</span>
                    <h1>{d.nama}</h1>
                    <p className='pd-meta'>
                        {d.sub_kegiatan ? <>{d.sub_kegiatan}<br /></> : null}
                        {d.desa}, Kecamatan {d.kecamatan}, Kabupaten Cianjur
                        {d.kontrak.penyedia ? <><br />Penyedia: <b>{d.kontrak.penyedia}</b></> : null}
                    </p>
                    <div className='pd-tags'>
                        <span className={`plus-chip${batal ? ' warn' : ' ok'}`}>{batal ? 'Batal' : 'Aktif'}</span>
                        <span className='plus-chip'>
                            {kodeBidangTampil(d.kode_bidang)} — {namaBidangTampil(d.kode_bidang, d.nama_bidang)}
                        </span>
                        {d.sub_bidang ? <span className='plus-chip muted'>{d.sub_bidang}</span> : null}
                        <span className='plus-chip'>Tahap: {TAHAP[tahapIdx].nama}</span>
                        <span className={deviasiChip} title='Deviasi fisik terhadap rencana terbaru'>
                            Deviasi {persenBertanda(deviasi)}
                        </span>
                    </div>
                </div>
                <div className='pd-prog'>
                    <Ring value={d.fisik} color={barColor} />
                    <div className='pd-dev'>
                        Rencana <b>{persen(d.rencana, 1)}</b> · Deviasi <b>{persenBertanda(deviasi)}</b>
                    </div>
                    <div className='pd-bar'>
                        <small>
                            <span>Progres fisik</span>
                            <span>{persen(d.fisik, 1)} dari rencana {persen(d.rencana, 1)}</span>
                        </small>
                        <span className='plus-track pd-track-marker'>
                            <i style={{ width: `${Math.min(d.fisik, 100)}%`, background: barColor }} />
                            {d.rencana > 0 ? (
                                <em
                                    style={{ left: `calc(${Math.min(d.rencana, 100)}% - 1px)` }}
                                    title={`Rencana ${persen(d.rencana, 1)}`}
                                />
                            ) : null}
                        </span>
                    </div>
                    <div className='pd-bar'>
                        <small>
                            <span>Realisasi keuangan</span>
                            <span>{persen(d.keuangan)} terbayar</span>
                        </small>
                        <span className='plus-track keu'>
                            <i style={{ width: `${Math.min(d.keuangan, 100)}%` }} />
                        </span>
                    </div>
                </div>
            </section>

            {/* ---------- KPI terstruktur ---------- */}
            <section className='plus-kpi pd-kpi' aria-label='Angka kunci paket'>
                <div className='plus-card'>
                    <small>Pagu anggaran</small>
                    <div className='plus-val'>{rupiah(d.pagu)}</div>
                    <div className='plus-sub'>APBD Kab. Cianjur TA {d.tahun}</div>
                </div>
                <div className='plus-card'>
                    <small>Nilai kontrak</small>
                    <div className='plus-val'>{d.kontrak.nilai ? rupiah(d.kontrak.nilai) : '—'}</div>
                    <div className='plus-sub'>
                        {d.kontrak.nilai
                            ? hemat > 0
                                ? `Efisiensi ${rupiah(hemat)} dari pagu`
                                : 'Sama dengan pagu'
                            : 'Belum berkontrak'}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>Sudah terbayar</small>
                    <div className='plus-val'>{d.terbayar ? rupiah(d.terbayar) : '—'}</div>
                    <div className='plus-sub'>
                        {d.kontrak.nilai
                            ? `${persen(d.keuangan)} dari nilai kontrak · sisa ${rupiah(sisaBayar)}`
                            : 'Belum ada pembayaran'}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>Waktu pelaksanaan</small>
                    <div className={`plus-val pd-val-${waktu.nada}`}>{waktu.label}</div>
                    <div className='plus-sub'>
                        {waktu.ket}
                        {d.kontrak.tgl_spk ? <> · SPK {tanggalPanjang(d.kontrak.tgl_spk)}</> : null}
                    </div>
                </div>
            </section>

            {/* ---------- Tahapan ---------- */}
            <section className='plus-card'>
                <h2>Tahapan pekerjaan</h2>
                <p className='plus-hint'>Posisi paket pada alur perencanaan sampai serah terima</p>
                <div className='pd-stepper'>
                    {TAHAP.map((t, i) => {
                        const cls = batal ? '' : i < tahapIdx ? 'done' : i === tahapIdx ? 'now' : ''
                        return (
                            <div key={t.nama} className={`pd-step ${cls}`} aria-current={!batal && i === tahapIdx ? 'step' : undefined}>
                                <span className='pd-step-dot' aria-hidden='true'>{!batal && i < tahapIdx ? '✓' : i + 1}</span>
                                <b>{t.nama}</b>
                                <span>
                                    {i === TAHAP.length - 1 && bast
                                        ? `BAST ${bast.nomor_bastp ?? ''} · ${tanggalPanjang(bast.tanggal_bastp)}`
                                        : t.ket}
                                </span>
                                <span className='pd-step-status'>
                                    {batal
                                        ? '—'
                                        : i < tahapIdx
                                          ? 'Selesai'
                                          : i === tahapIdx
                                            ? i === TAHAP.length - 1
                                                ? bast
                                                    ? bast.status === 'berjalan'
                                                        ? 'Dalam masa pemeliharaan'
                                                        : 'Masa pemeliharaan berakhir'
                                                    : 'BAST belum diinput'
                                                : 'Berlangsung'
                                            : 'Menunggu'}
                                </span>
                            </div>
                        )
                    })}
                </div>
                {batal ? <p className='plus-footnote'>Paket berstatus batal; tahapan tidak dilanjutkan.</p> : null}
                {!batal && tahapIdx === TAHAP.length - 1 && bast ? (
                    <p className='plus-footnote'>
                        Serah terima selesai lewat BAST{bast.nomor_bastp ? ` nomor ${bast.nomor_bastp}` : ''} tanggal{' '}
                        {tanggalPanjang(bast.tanggal_bastp)}; masa pemeliharaan berjalan sejak tanggal BAST sampai{' '}
                        {tanggalPanjang(bast.tanggal_akhir)}
                        {masaQuery.data ? ` (${masaQuery.data.masa_pemeliharaan_hari} hari)` : ''}.
                    </p>
                ) : null}
                {!batal && tahapIdx === TAHAP.length - 1 && !bast && !masaQuery.isLoading ? (
                    <p className='plus-peringatan' role='alert'>
                        Fisik sudah 100% tetapi BAST belum diinput. Masa pemeliharaan baru mulai berjalan sejak
                        tanggal BAST, jadi segera input nomor dan tanggal BAST pada register dokumen kontrak.
                    </p>
                ) : null}
            </section>

            {/* ---------- Kurva S + kartu kontrak ---------- */}
            <section className='plus-grid pd-grid-utama'>
                <div className='plus-card'>
                    <h2>Kurva S paket ini</h2>
                    <p className='plus-hint'>Rencana vs realisasi fisik bulanan</p>
                    <KurvaSDetail
                        rencana={d.kurva.filter((k) => k.tipe === 'rencana')}
                        realisasi={d.kurva.filter((k) => k.tipe === 'realisasi')}
                    />
                </div>
                <div className='plus-card'>
                    <h2>Kontrak paket ini</h2>
                    <p className='plus-hint'>Perjanjian yang menaungi paket</p>
                    {kontrakPaket.length === 0 ? (
                        <div className='plus-empty'>
                            {pekerjaanQuery.isLoading
                                ? 'Memuat data kontrak…'
                                : d.kontrak.nilai
                                    ? 'Kontrak tercatat, tetapi tautan detailnya belum tersedia.'
                                    : 'Paket belum berkontrak.'}
                        </div>
                    ) : (
                        <div className='pd-kontrak-list'>
                            {kontrakPaket.map((k) => (
                                <Link
                                    key={k.id}
                                    to='/plus/kontrak/$id'
                                    params={{ id: String(k.id) }}
                                    className='pd-kontrak-item'
                                >
                                    <span className='pd-kontrak-ikon' aria-hidden='true'>
                                        <FileSignature size={18} />
                                    </span>
                                    <span className='pd-kontrak-teks'>
                                        <b>{k.spk || `Kontrak #${k.id}`}</b>
                                        <small>
                                            {k.penyedia?.nama ?? d.kontrak.penyedia ?? '—'} ·{' '}
                                            {k.nilai_kontrak ? rupiah(k.nilai_kontrak) : '—'}
                                        </small>
                                        <small>
                                            SPK {tanggalPanjang(k.tgl_spk)} · target {tanggalPanjang(k.tgl_selesai)}
                                        </small>
                                    </span>
                                    <span className='pd-kontrak-panah' aria-hidden='true'>→</span>
                                </Link>
                            ))}
                        </div>
                    )}
                    <dl className='pd-info pd-info-ringkas'>
                        <div><dt>Penyedia</dt><dd>{d.kontrak.penyedia || '—'}</dd></div>
                        <div><dt>Mulai (SPK)</dt><dd>{tanggalPanjang(d.kontrak.tgl_spk)}</dd></div>
                        <div><dt>Target selesai</dt><dd>{tanggalPanjang(d.kontrak.tgl_selesai)}</dd></div>
                        <div><dt>Status waktu</dt><dd>{waktu.label}</dd></div>
                    </dl>
                </div>
            </section>

            {/* ---------- Keuangan + linimasa ---------- */}
            <section className='plus-grid pd-grid-utama'>
                <div className='plus-card'>
                    <h2>Keuangan & termin pembayaran</h2>
                    <p className='plus-hint'>Pagu, kontrak, dan realisasi SP2D</p>
                    <div className='pd-fin'>
                        <div><span>Pagu anggaran</span><b>{rupiah(d.pagu)}</b></div>
                        <div><span>Nilai kontrak</span><b>{d.kontrak.nilai ? rupiah(d.kontrak.nilai) : '—'}</b></div>
                        <div><span>Sudah terbayar</span><b>{rupiah(d.terbayar)}</b></div>
                        <div><span>Sisa belum terbayar</span><b>{d.kontrak.nilai ? rupiah(sisaBayar) : '—'}</b></div>
                    </div>
                    {d.termin.length === 0 ? (
                        <div className='plus-empty'>Belum ada realisasi pembayaran (SP2D).</div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table pd-table-termin'>
                                <thead>
                                    <tr><th>No. SP2D</th><th>Tanggal</th><th className='num'>Nilai</th></tr>
                                </thead>
                                <tbody>
                                    {d.termin.map((t, i) => (
                                        <tr key={`${t.nomor}-${i}`}>
                                            <td className='pd-mono-wrap'>{t.nomor || '—'}</td>
                                            <td className='pd-nowrap'>{tanggalPanjang(t.tanggal)}</td>
                                            <td className='num pd-nowrap'>{rupiah(t.nilai)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
                <div className='plus-card'>
                    <h2>Linimasa</h2>
                    <p className='plus-hint'>Dari kontrak sampai target serah terima</p>
                    <Linimasa d={d} />
                </div>
            </section>

            {/* ---------- Info, catatan, dokumen, terkait ---------- */}
            <section className='plus-grid'>
                <div className='plus-card'>
                    <h2>Informasi paket & para pihak</h2>
                    <dl className='pd-info'>
                        <div>
                            <dt>Bidang pengampu</dt>
                            <dd>Bidang {namaBidangTampil(d.kode_bidang, d.nama_bidang)} ({kodeBidangTampil(d.kode_bidang)})</dd>
                        </div>
                        <div><dt>Sub bidang</dt><dd>{d.sub_bidang || '—'}</dd></div>
                        <div><dt>Sub kegiatan</dt><dd>{d.sub_kegiatan || '—'}</dd></div>
                        <div><dt>Lokasi</dt><dd>{d.desa}, Kec. {d.kecamatan}</dd></div>
                        <div><dt>Pengawas personil</dt><dd>{d.pengawas || '—'}</dd></div>
                        <div><dt>Tahun anggaran</dt><dd>{d.tahun}</dd></div>
                    </dl>
                </div>
                <div className='plus-card'>
                    <CatatanLapangan pekerjaanId={d.id} catatanPaket={d.catatan} />
                    <h2 className='pd-subjudul'>Dokumen tersimpan</h2>
                    {d.berkas.length === 0 ? (
                        <div className='plus-empty'>Belum ada berkas.</div>
                    ) : (
                        <div className='pd-dok-list'>
                            {d.berkas.map((b) => (
                                <span key={b.jenis} className='plus-chip'>
                                    {labelJenisDokumen(b.jenis)} · {angka(b.jumlah)}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Pengawas lapangan (assign pekerjaan): khusus admin, endpoint
                admin tidak dipanggil untuk non-admin. Gerbang bidang di atas
                sudah menolak paket bidang lain sebelum seksi ini dirender. */}
            {/* Tags pekerjaan: editor hanya dirender setelah gerbang bidang
                di atas lolos, jadi paket bidang lain tidak bisa diubah. */}
            <PlusTagEditor pekerjaanId={d.id} selectedTags={pekerjaan?.tags ?? []} />

            {akses.isAdmin ? (
                <PlusAssignPengawas
                    pekerjaanId={d.id}
                    kodeBidang={kodePaket}
                    isAdmin={akses.isAdmin}
                />
            ) : null}

            {d.foto.length > 0 ? (
                <section className='plus-card'>
                    <h2>Foto dokumentasi</h2>
                    <p className='plus-hint'>Foto lapangan yang tercatat untuk paket ini — klik foto untuk pratinjau besar</p>
                    <div className='pd-foto-strip'>
                        {d.foto.slice(0, 8).map((f, i) => (
                            <figure key={f.media_id}>
                                <button
                                    type='button'
                                    className='pd-foto-tombol'
                                    onClick={() => setPreviewFoto(i)}
                                    aria-label={`Pratinjau ${f.keterangan?.trim() || 'foto dokumentasi'}`}
                                >
                                    <img
                                        src={f.url}
                                        alt={f.keterangan?.trim() || `Foto dokumentasi paket ${d.nama}`}
                                        loading='lazy'
                                    />
                                </button>
                                {f.keterangan ? <figcaption>{f.keterangan}</figcaption> : null}
                            </figure>
                        ))}
                    </div>
                    <PlusPreviewFoto
                        foto={d.foto.slice(0, 8).map((f) => ({
                            url: f.url,
                            keterangan: f.keterangan?.trim() || 'Foto dokumentasi',
                            sub: d.nama,
                        }))}
                        indeks={previewFoto}
                        onIndeks={setPreviewFoto}
                        onTutup={() => setPreviewFoto(null)}
                    />
                </section>
            ) : null}

            {d.terkait.length > 0 ? (
                <section className='plus-card'>
                    <h2>Paket terkait</h2>
                    <p className='plus-hint'>Paket lain yang berhubungan dengan lokasi/kegiatan ini</p>
                    <div className='pd-related'>
                        {d.terkait.map((t) => (
                            <Link key={t.id} to='/plus/pekerjaan/$id' params={{ id: String(t.id) }}>
                                <span>
                                    <b>{t.nama}</b>
                                    <small>{t.desa}, Kec. {t.kecamatan}</small>
                                </span>
                                <span className='pd-pct'>{persen(t.fisik)}</span>
                            </Link>
                        ))}
                    </div>
                </section>
            ) : null}

            {/* ---------- Data pendukung: read-first ---------- */}
            <section className='plus-card'>
                <h2>Data pendukung</h2>
                <p className='plus-hint'>
                    Ringkasan jumlah lebih dulu; panel pengelolaan (tambah/unggah/edit) dibuka bila diperlukan.
                </p>
                <p className='plus-hint pd-kaitan-tab'>
                    Penerima, Output, dan Foto saling berkaitan: <b>Penerima</b> adalah KK/jiwa yang
                    menerima manfaat paket ini; <b>Output</b> adalah komponen yang dibangun untuk mereka
                    (misalnya sambungan rumah atau rumah layak huni, sesuai bidangnya) beserta volumenya;
                    <b> Foto</b> adalah dokumentasi tahapan 0–100% dari output tersebut, dikelompokkan per
                    komponen output dan per penerima. Jadi satu penerima bisa memiliki beberapa output,
                    dan foto membuktikan output itu benar-benar terbangun untuk penerima tersebut. Output
                    komunal tidak terikat penerima tertentu, fotonya cukup per komponen.
                </p>
                <div className='pd-tabs' role='tablist' aria-label='Data pendukung paket'>
                    {TAB_DETAIL.map((t) => (
                        <button
                            key={t.key}
                            type='button'
                            role='tab'
                            aria-selected={tab === t.key}
                            className={`pd-tab${tab === t.key ? ' aktif' : ''}`}
                            onClick={() => {
                                setTab(t.key)
                                setPanelTerbuka(false)
                            }}
                        >
                            {t.label}
                            {hitunganTab[t.key] !== null ? (
                                <span className='pd-tab-angka'>{angka(hitunganTab[t.key])}</span>
                            ) : null}
                        </button>
                    ))}
                </div>

                <div className='pd-tab-ringkasan'>
                    <div>
                        <b>
                            {hitunganTab[tab] !== null
                                ? `${angka(hitunganTab[tab])} ${tabAktif.label.toLowerCase()} tercatat`
                                : `${tabAktif.label} paket ini`}
                        </b>
                        <span>{tabAktif.ket}</span>
                        {tab === 'penerima' || tab === 'foto' ? (
                            <span className='pd-tab-catatan'>
                                Jumlah penerima dan foto berasal dari pencatatan berbeda, jadi keduanya tidak harus sama.
                            </span>
                        ) : null}
                        {tab === 'komponen' ? (
                            <span className='pd-tab-catatan'>
                                {outputUntukBidang(d.kode_bidang).penjelasan}
                            </span>
                        ) : null}
                    </div>
                    <button
                        type='button'
                        className='plus-btn'
                        aria-expanded={panelTerbuka}
                        onClick={() => setPanelTerbuka((v) => !v)}
                    >
                        {panelTerbuka ? 'Tutup panel' : `Lihat & kelola ${tabAktif.label.toLowerCase()}`}
                        <ChevronDown
                            size={15}
                            aria-hidden='true'
                            className={panelTerbuka ? 'pd-chevron terbuka' : 'pd-chevron'}
                        />
                    </button>
                </div>

                {panelTerbuka ? (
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
                        {tab === 'komponen' ? <OutputTabContent pekerjaanId={d.id} kodeBidang={d.kode_bidang} /> : null}
                    </div>
                ) : null}
            </section>

            <footer className='plus-foot'>
                <button type='button' className='pd-back' onClick={kembali}>
                    <ArrowLeft size={14} aria-hidden='true' /> Kembali ke ringkasan arumanis+
                </button>
            </footer>
        </>,
    )
}
