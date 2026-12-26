import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Camera, ChevronRight, FileText, Loader2, MapPin, ScanLine, ShieldCheck, X } from 'lucide-react'
import api from '@/lib/api-client'
import { formatCurrency } from '@/features/dashboard/lib/format'
import { getFotoFullUrl, getFotoThumbUrl, normalizeStorageUrl } from '@/features/foto/lib/foto-url'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { DeviasiBadge, Kartu, ProgressBar } from '../components/mobile-ui'
import { FotoViewer } from '../components/FotoViewer'
import { MOBILE_CONTAINER_CLASS, MobileContainer } from '../components/MobileShell'
import { persen } from '../lib/format'
import { ambilPdfScanTersimpan, daftarScanTersimpan, type ScanTersimpan } from '@/features/doc-scan/api'
import { namaBerkasScan } from '@/features/doc-scan/lib/doc-scan-logika'
import { createBerkas } from '@/features/berkas/api'

type Titik = { tanggal?: string; persen?: number | string | null }
type Bagian = { latest_rencana?: number | null; latest_realisasi?: number | null; deviasi?: number | null; rencana?: Titik[]; realisasi?: Titik[] }
type Estimasi = { fisik?: Bagian; keuangan?: Bagian }

type Foto = { id: number; foto_url: string; foto_thumb_url?: string | null; koordinat?: string; validasi_koordinat?: boolean; created_at?: string; komponen?: { nama?: string } | null }
type Berkas = { id: number; jenis_dokumen?: string | null; original_name?: string | null; berkas_url?: string }
type Kontrak = { id: number; kode_paket?: string | null; nilai_kontrak?: number | string | null; tgl_spmk?: string | null; tgl_selesai?: string | null; penyedia?: { nama?: string } | null }
type Detail = {
    id: number
    nama_paket: string
    pagu?: number | string | null
    kecamatan?: { nama_kecamatan?: string } | null
    desa?: { nama_desa?: string } | null
    kegiatan?: { nama_sub_kegiatan?: string } | null
    kontrak?: Kontrak[]
    foto?: Foto[]
    berkas?: Berkas[]
    usulan_penyedia?: { nama?: string } | null
    progress_estimasi_fisik?: number | null
    progress_estimasi_keuangan?: number | null
    deviasi_estimasi_fisik?: number | null
}

function KurvaS({ rencana, realisasi }: { rencana: Titik[]; realisasi: Titik[] }) {
    const semua = [...rencana, ...realisasi].filter((t) => t.tanggal && t.persen != null)
    if (semua.length < 2) return <p className="text-xs text-muted-foreground">Riwayat progres belum cukup untuk grafik.</p>
    const urut = (arr: Titik[]) => arr.filter((t) => t.tanggal && t.persen != null).sort((a, b) => (a.tanggal! < b.tanggal! ? -1 : 1))
    const tanggal = [...new Set(semua.map((t) => t.tanggal!))].sort()
    const jalur = (arr: Titik[]) => {
        const u = urut(arr)
        return u.map((t) => {
            const x = (tanggal.indexOf(t.tanggal!) / Math.max(1, tanggal.length - 1)) * 300
            const y = 110 - (Number(t.persen) / 100) * 100
            return `${x.toFixed(1)},${y.toFixed(1)}`
        }).join(' ')
    }
    return (
        <svg viewBox="0 0 300 120" className="h-32 w-full" role="img" aria-label="Kurva S rencana dan realisasi">
            <line x1="0" y1="110" x2="300" y2="110" className="stroke-border" strokeWidth="1" />
            <polyline points={jalur(rencana)} fill="none" className="stroke-muted-foreground" strokeWidth="2" strokeDasharray="4 3" />
            <polyline points={jalur(realisasi)} fill="none" className="stroke-primary" strokeWidth="2.5" />
        </svg>
    )
}

export function ProyekDetailScreen({ id }: { id: number }) {
    const { tahunAnggaran } = useAppSettingsValues()
    const [indeksFoto, setIndeksFoto] = useState<number | null>(null)
    const queryClient = useQueryClient()
    const [pilihScan, setPilihScan] = useState(false)
    const [daftarScan, setDaftarScan] = useState<ScanTersimpan[] | null>(null)
    const [menambahScan, setMenambahScan] = useState<number | null>(null)
    const [pesanScan, setPesanScan] = useState<string | null>(null)

    const bukaPilihScan = async () => {
        setPilihScan(true)
        setPesanScan(null)
        try {
            setDaftarScan(await daftarScanTersimpan())
        } catch {
            setDaftarScan([])
            setPesanScan('Daftar hasil scan gagal dimuat.')
        }
    }

    const tambahDariScan = async (scan: ScanTersimpan) => {
        setMenambahScan(scan.id)
        setPesanScan(null)
        try {
            const pdf = await ambilPdfScanTersimpan(scan.id)
            const form = new FormData()
            form.append('pekerjaan_id', String(id))
            form.append('jenis_dokumen', scan.judul)
            form.append('file', pdf, namaBerkasScan(scan.judul))
            await createBerkas(form)
            await queryClient.invalidateQueries({ queryKey: ['mobile-proyek-detail', id] })
            setPilihScan(false)
            setPesanScan(`Berkas "${scan.judul}" ditambahkan dari hasil scan.`)
        } catch {
            setPesanScan('Berkas dari hasil scan gagal ditambahkan. Coba lagi.')
        } finally {
            setMenambahScan(null)
        }
    }

    const detail = useQuery({
        queryKey: ['mobile-proyek-detail', id],
        queryFn: async () => (await api.get<{ data: Detail } | Detail>(`/pekerjaan/${id}`)) as unknown,
        staleTime: 30_000,
    })
    const estimasi = useQuery({
        queryKey: ['mobile-proyek-estimasi', id, tahunAnggaran],
        queryFn: async () => (await api.get<{ data: Estimasi }>(`/pekerjaan/${id}/progress-estimasi`, { params: { tahun: tahunAnggaran } })) as unknown,
        staleTime: 30_000,
    })

    const raw = detail.data as { data?: Detail } | Detail | undefined
    const p: Detail | undefined = raw ? ('data' in raw && raw.data ? raw.data : (raw as Detail)) : undefined
    const es = (estimasi.data as { data?: Estimasi } | undefined)?.data
    const fisik = es?.fisik
    const keuangan = es?.keuangan

    if (detail.isLoading) return <p className="py-10 text-center text-sm text-muted-foreground">Memuat paket…</p>
    if (detail.isError || !p) {
        return (
            <div className="flex flex-col items-center gap-3 p-6 text-center">
                <p className="text-sm text-error">Detail paket tidak bisa dimuat.</p>
                <Link to={'/m/proyek' as never} className="min-h-11 rounded-full bg-card px-5 py-2.5 text-sm font-semibold shadow-[0_3px_12px_rgba(20,20,20,0.06)]">Kembali ke pekerjaan</Link>
            </div>
        )
    }

    const fisikReal = Number(fisik?.latest_realisasi ?? p.progress_estimasi_fisik ?? 0)
    const fisikRencana = fisik?.latest_rencana
    const keuReal = Number(keuangan?.latest_realisasi ?? p.progress_estimasi_keuangan ?? 0)
    const lokasi = [p.desa?.nama_desa && `Desa ${p.desa.nama_desa}`, p.kecamatan?.nama_kecamatan && `Kec. ${p.kecamatan.nama_kecamatan}`]
        .filter(Boolean)
        .join(', ')
    const deviasi = Number(p.deviasi_estimasi_fisik ?? fisik?.deviasi ?? 0)
    const kontrak = p.kontrak?.[0]
    const penyedia = kontrak?.penyedia?.nama ?? p.usulan_penyedia?.nama ?? '–'
    const fotoList = p.foto ?? []
    const berkasList = p.berkas ?? []

    return (
        <>
            <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
                <div className={`${MOBILE_CONTAINER_CLASS} flex h-16 items-center justify-between gap-2 px-3`}>
                    <div className="flex min-w-0 items-center gap-1">
                        <Link to={'/m/proyek' as never} aria-label="Kembali ke Pekerjaan" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card shadow-[0_3px_12px_rgba(20,20,20,0.08)] active:bg-muted">
                            <ArrowLeft className="h-5 w-5" aria-hidden />
                        </Link>
                        <span className="m-display truncate text-lg font-extrabold tracking-tight">Detail pekerjaan</span>
                    </div>
                    <DeviasiBadge deviasi={deviasi} />
                </div>
            </header>
            {/* Ruang bawah agar konten terakhir bisa di-scroll sampai
                utuh di atas tombol melayang + navigasi bawah:
                tombol setinggi 3rem dengan tepi bawah 5,5rem dari
                bawah layar (tepi atas 8,5rem + safe-area), navigasi
                di bawahnya. MobileShell memberi 7rem + safe-area,
                pb-20 di sini menambah 5rem, jadi total 12rem +
                safe-area: konten terakhir berhenti 3,5rem di atas
                tepi atas tombol saat scroll mentok. */}
            <MobileContainer as='main' className='flex flex-col gap-5 px-4 pb-20 pt-4'>
                <section aria-label="Informasi paket" className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-success-container px-3 py-1 text-xs font-bold text-on-success-container">Aktif</span>
                        <span className="rounded-full bg-card px-3 py-1 text-xs font-bold text-muted-foreground shadow-[0_3px_12px_rgba(20,20,20,0.06)]">TA {tahunAnggaran || '–'}</span>
                    </div>
                    <h1 className="m-display text-[28px] font-extrabold leading-tight tracking-tight">{p.nama_paket}</h1>
                    <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        <span>{lokasi || 'Lokasi belum diisi'}</span>
                    </p>
                    {p.kegiatan?.nama_sub_kegiatan ? <p className="text-xs text-muted-foreground">{p.kegiatan.nama_sub_kegiatan}</p> : null}
                </section>

                <section aria-label="Kurva S dan progres" className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 gap-3">
                        <Kartu className="flex flex-col gap-1.5">
                            <span className="text-xs font-bold text-muted-foreground">Realisasi fisik</span>
                            <span className="m-display text-[28px] font-extrabold tabular-nums">{persen(fisikReal)}</span>
                            <ProgressBar fisik={fisikReal} rencana={Number(fisikRencana ?? fisikReal)} tertinggal={deviasi < 0} />
                        </Kartu>
                        <Kartu className="flex flex-col gap-1.5">
                            <span className="text-xs font-bold text-muted-foreground">Rencana saat ini</span>
                            <span className="m-display text-[28px] font-extrabold tabular-nums">{fisikRencana == null ? '–' : persen(Number(fisikRencana))}</span>
                            <p className="pt-1 text-xs text-muted-foreground tabular-nums">Deviasi {deviasi > 0 ? '+' : ''}{persen(deviasi)}</p>
                        </Kartu>
                    </div>
                    <Kartu className="flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold">Kurva S (rencana vs realisasi)</span>
                            <div className="flex gap-3 text-[11px] text-muted-foreground">
                                <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-muted-foreground" />Rencana</span>
                                <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-4 rounded bg-primary" />Realisasi</span>
                            </div>
                        </div>
                        <KurvaS rencana={fisik?.rencana ?? []} realisasi={fisik?.realisasi ?? []} />
                        <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                            <span className="text-muted-foreground">Serapan keuangan</span>
                            <span className="font-bold tabular-nums">{persen(keuReal)}</span>
                        </div>
                    </Kartu>
                </section>

                <section aria-label="Kontrak dan penyedia" className="flex flex-col gap-3">
                    <h2 className="m-display text-[22px] font-extrabold tracking-tight">Kontrak & penyedia</h2>
                    <Kartu>
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                            <div className="col-span-2">
                                <dt className="text-xs text-muted-foreground">Nomor kontrak</dt>
                                <dd className="m-mono mt-0.5 font-medium">{kontrak?.kode_paket ?? '–'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Nilai kontrak</dt>
                                <dd className="mt-0.5 font-bold tabular-nums">{kontrak?.nilai_kontrak ? formatCurrency(Number(kontrak.nilai_kontrak)) : '–'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Pagu</dt>
                                <dd className="mt-0.5 font-bold tabular-nums">{p.pagu ? formatCurrency(Number(p.pagu)) : '–'}</dd>
                            </div>
                            <div className="col-span-2">
                                <dt className="text-xs text-muted-foreground">Penyedia</dt>
                                <dd className="mt-0.5 font-medium">{penyedia}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">SPMK</dt>
                                <dd className="mt-0.5 font-medium">{kontrak?.tgl_spmk ?? '–'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Target selesai</dt>
                                <dd className="mt-0.5 font-medium">{kontrak?.tgl_selesai ?? '–'}</dd>
                            </div>
                        </dl>
                    </Kartu>
                </section>

                <section aria-label="Dokumentasi lapangan" className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                        <h2 className="m-display text-[22px] font-extrabold tracking-tight">Foto dokumentasi</h2>
                        <span className="text-xs text-muted-foreground tabular-nums">{fotoList.length} foto</span>
                    </div>
                    {fotoList.length === 0 ? (
                        <p className="rounded-[26px] bg-card p-5 text-center text-sm text-muted-foreground shadow-[0_3px_12px_rgba(20,20,20,0.06)]">Belum ada foto lapangan.</p>
                    ) : (
                        <ul className="grid grid-cols-2 gap-3">
                            {fotoList.map((f, i) => (
                                <li key={f.id} className="overflow-hidden rounded-[26px] bg-card shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
                                    <button
                                        type="button"
                                        onClick={() => setIndeksFoto(i)}
                                        aria-label={`Lihat ${f.komponen?.nama ?? `Foto ${f.id}`} layar penuh`}
                                        className="flex w-full flex-col text-left active:opacity-80"
                                    >
                                    <div className="relative w-full">
                                        <img
                                            src={getFotoThumbUrl({ foto_url: normalizeStorageUrl(f.foto_url), foto_thumb_url: f.foto_thumb_url ? normalizeStorageUrl(f.foto_thumb_url) : undefined })}
                                            alt={f.komponen?.nama ?? `Foto ${f.id}`}
                                            className="aspect-[4/3] w-full object-cover"
                                            loading="lazy"
                                        />
                                        {f.validasi_koordinat ? (
                                            <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-card/95 px-2 py-0.5 text-[10px] font-bold text-success">
                                                <ShieldCheck className="h-3 w-3" aria-hidden /> Terverifikasi
                                            </span>
                                        ) : null}
                                    </div>
                                    <div className="flex flex-col gap-0.5 p-2.5">
                                        <span className="line-clamp-2 text-xs font-bold leading-snug">{f.komponen?.nama ?? `Foto ${f.id}`}</span>
                                        {f.created_at ? (
                                            <span className="text-[11px] text-muted-foreground">{new Date(f.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                        ) : null}
                                    </div>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section aria-label="Daftar berkas" className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="m-display text-[22px] font-extrabold tracking-tight">Daftar berkas</h2>
                        <button type="button" onClick={() => void bukaPilihScan()} className="flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 text-sm font-bold shadow-[0_3px_12px_rgba(20,20,20,0.06)] active:bg-muted">
                            <ScanLine className="h-4 w-4" aria-hidden /> Dari hasil scan
                        </button>
                    </div>
                    {pesanScan ? <p className="text-sm text-muted-foreground" role="status">{pesanScan}</p> : null}
                    {berkasList.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Belum ada berkas.</p>
                    ) : (
                        <ul className="flex flex-col gap-2">
                            {berkasList.map((b) => (
                                <li key={b.id}>
                                    <a href={normalizeStorageUrl(b.berkas_url ?? '')} target="_blank" rel="noreferrer" className="flex min-h-16 items-center gap-3 rounded-[22px] bg-card px-4 py-3 text-sm shadow-[0_3px_12px_rgba(20,20,20,0.06)] active:bg-muted">
                                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
                                            <FileText className="h-5 w-5" aria-hidden />
                                        </span>
                                        <span className="min-w-0 flex-1 truncate font-medium">{b.original_name ?? b.jenis_dokumen ?? `Berkas ${b.id}`}</span>
                                        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </MobileContainer>

            <div className="fixed inset-x-0 z-30 px-4" style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}>
                <Link
                    to={'/m/proyek/$id/foto' as never}
                    params={{ id: String(p.id) } as never}
                    className="m-cta-bg mx-auto flex h-14 w-full max-w-md items-center justify-between rounded-full py-1.5 pl-6 pr-1.5 text-base font-bold text-white shadow-[0_12px_28px_rgba(0,0,0,0.28)] ring-1 ring-white/10 sm:max-w-xl"
                >
                    <span>Input progres & foto</span>
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-white">
                        <Camera className="h-5 w-5" aria-hidden />
                    </span>
                </Link>
            </div>

            {pilihScan ? (
                <div className="fixed inset-0 z-50 flex items-end bg-black/60" role="dialog" aria-modal="true" aria-label="Pilih hasil scan">
                    <div className="max-h-[80dvh] w-full overflow-auto rounded-t-[28px] bg-background p-5" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="m-display text-lg font-extrabold">Tambah berkas dari hasil scan</h3>
                            <button type="button" onClick={() => setPilihScan(false)} aria-label="Tutup" className="grid h-11 w-11 place-items-center rounded-full bg-card">
                                <X className="h-5 w-5" aria-hidden />
                            </button>
                        </div>
                        {daftarScan === null ? (
                            <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memuat hasil scan…</p>
                        ) : daftarScan.length === 0 ? (
                            <p className="py-6 text-sm text-muted-foreground">Belum ada hasil scan tersimpan. Scan dokumen dulu, simpan ke server, lalu tambahkan ke berkas pekerjaan ini.</p>
                        ) : (
                            <ul className="flex flex-col gap-2">
                                {daftarScan.map((scan) => (
                                    <li key={scan.id}>
                                        <button type="button" disabled={menambahScan !== null} onClick={() => void tambahDariScan(scan)} className="flex min-h-16 w-full items-center gap-3 rounded-[22px] bg-card px-4 py-3 text-left text-sm shadow-[0_3px_12px_rgba(20,20,20,0.06)] active:bg-muted disabled:opacity-60">
                                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
                                                {menambahScan === scan.id ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <ScanLine className="h-5 w-5" aria-hidden />}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate font-medium">{scan.judul}</span>
                                                <span className="text-xs text-muted-foreground">{scan.jumlah_halaman} halaman</span>
                                            </span>
                                            <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            ) : null}

            <FotoViewer
                foto={fotoList.map((f) => ({
                    id: f.id,
                    url: getFotoFullUrl({ foto_url: normalizeStorageUrl(f.foto_url), foto_thumb_url: f.foto_thumb_url ? normalizeStorageUrl(f.foto_thumb_url) : undefined }),
                    label: f.komponen?.nama ?? `Foto ${f.id}`,
                    tanggal: f.created_at
                        ? new Date(f.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
                        : null,
                    terverifikasi: Boolean(f.validasi_koordinat),
                    koordinat: f.koordinat?.trim() ? f.koordinat : null,
                }))}
                indeks={indeksFoto}
                onIndeks={setIndeksFoto}
                onTutup={() => setIndeksFoto(null)}
            />
        </>
    )
}
