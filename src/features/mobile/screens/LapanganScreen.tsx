import { useEffect, useRef, useState } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Camera, ChevronRight, Loader2, MapPin, Plus, Trash2, X } from 'lucide-react'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { getGPSFromExif } from '@/lib/image-gps-utils'
import { formatUkuranBerkas, siapkanFotoUpload } from '@/lib/kompres-foto'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAuthStore } from '@/stores/auth-stores'
import { toast } from 'sonner'
import { createPostLapangan, deletePostLapangan, getPostLapangan, type PostLapangan } from '../api/lapangan-post'
import { antreanUpload, layakDiantrekan } from '../lib/antrean-upload'
import { useOnline } from '../lib/koneksi'
import { ambilFotoNative, ambilKoordinatNative, apakahNative } from '../lib/native-shell'
import { MOBILE_CONTAINER_CLASS, MobileContainer } from '../components/MobileShell'

const CAPTION_MAKS = 500
const PER_HALAMAN = 10

function waktu(iso?: string | null) {
    if (!iso) return ''
    return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

/** Lapangan: posting cerita dan foto dari lapangan, terpisah dari foto pekerjaan. */
export function LapanganScreen() {
    const { tahunAnggaran } = useAppSettingsValues()
    const userId = useAuthStore((s) => s.auth.user?.id)
    const qc = useQueryClient()
    const [buka, setBuka] = useState(false)

    const feed = useInfiniteQuery({
        queryKey: ['mobile-lapangan-post', tahunAnggaran],
        queryFn: ({ pageParam }) => getPostLapangan({ page: pageParam, per_page: PER_HALAMAN, tahun: tahunAnggaran }),
        initialPageParam: 1,
        getNextPageParam: (last) => {
            const m = last.meta
            return m && m.current_page < m.last_page ? m.current_page + 1 : undefined
        },
        staleTime: 20_000,
    })

    const hapus = useMutation({
        mutationFn: (id: number) => deletePostLapangan(id),
        onSuccess: () => void qc.invalidateQueries({ queryKey: ['mobile-lapangan-post'] }),
    })

    const daftar: PostLapangan[] = feed.data?.pages.flatMap((h) => h.data ?? []) ?? []

    return (
        <>
            {/* pb-16: ruang tombol melayang; padding dasar dari MobileShell. */}
            <MobileContainer as='main' className='flex flex-col gap-5 px-4 pb-16 pt-3 lg:max-w-2xl 2xl:max-w-3xl'>
                <div>
                    <h1 className="m-display text-3xl font-bold tracking-tight">Lapangan</h1>
                    <p className="text-sm text-muted-foreground">Catatan pengawas dari lapangan</p>
                </div>

                {feed.isLoading ? (
                    <p className="py-10 text-center text-sm text-muted-foreground">Memuat kabar lapangan…</p>
                ) : feed.isError ? (
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-border p-4 text-center">
                        <p className="text-sm text-error">Kabar lapangan gagal dimuat.</p>
                        <button type="button" onClick={() => void feed.refetch()} className="rounded-full border px-4 py-1.5 text-sm">Coba lagi</button>
                    </div>
                ) : daftar.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                        Belum ada posting lapangan. Mulai dengan tombol Tambah posting.
                    </p>
                ) : (
                    <ul className="flex flex-col gap-5">
                        {daftar.map((p) => (
                            <li key={p.id} className="overflow-hidden rounded-xl border border-border bg-card">
                                <header className="flex items-center justify-between gap-2 px-4 py-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-container text-sm font-bold text-primary">
                                            {inisial(p.user_name)}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-bold">{p.user_name ?? 'Seseorang'}</p>
                                            <p className="text-xs text-muted-foreground">{waktu(p.created_at)}</p>
                                        </div>
                                    </div>
                                    {userId !== undefined && p.user_id === userId ? (
                                        <button
                                            type="button"
                                            aria-label="Hapus postingan"
                                            onClick={() => { if (window.confirm('Hapus posting ini?')) hapus.mutate(p.id) }}
                                            className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground active:bg-muted"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden />
                                        </button>
                                    ) : null}
                                </header>
                                {p.foto_url ? (
                                    <img src={p.foto_url} alt={`Foto lapangan ${p.nama_paket ?? ''}`} className="aspect-[4/3] w-full bg-muted object-cover" loading="lazy" />
                                ) : null}
                                <div className="flex flex-col gap-3 p-4">
                                    {p.caption ? <p className="text-sm leading-relaxed">{p.caption}</p> : null}
                                    <Link
                                        to={'/m/proyek/$id' as never}
                                        params={{ id: String(p.pekerjaan_id) } as never}
                                        className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm font-semibold text-foreground active:bg-muted/70"
                                    >
                                        <span className="min-w-0 flex-1 truncate">{p.nama_paket ?? `Pekerjaan #${p.pekerjaan_id}`}</span>
                                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                                    </Link>
                                    <p className="m-mono flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                        {p.koordinat || 'Lokasi belum ada'}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {feed.hasNextPage ? (
                    <button type="button" onClick={() => void feed.fetchNextPage()} disabled={feed.isFetchingNextPage} className="h-11 rounded-full border border-border bg-card text-sm font-semibold disabled:opacity-60">
                        {feed.isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
                    </button>
                ) : null}
            </MobileContainer>

            <div className="fixed inset-x-0 z-40 mx-auto flex w-full max-w-md justify-end px-4 sm:max-w-xl lg:max-w-2xl 2xl:max-w-3xl" style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}>
                <button
                    type="button"
                    onClick={() => setBuka(true)}
                    className="flex h-14 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-black/20"
                >
                    <Plus className="h-5 w-5" aria-hidden /> Tambah posting
                </button>
            </div>

            {buka ? <Posting onTutup={() => setBuka(false)} /> : null}
        </>
    )
}

function inisial(nama?: string | null) {
    return (nama ?? 'S').trim().charAt(0).toUpperCase() || 'S'
}

function Posting({ onTutup }: { onTutup: () => void }) {
    const qc = useQueryClient()
    const inputFoto = useRef<HTMLInputElement>(null)
    const [berkas, setBerkas] = useState<File | null>(null)
    const [pratinjau, setPratinjau] = useState<string | null>(null)
    const [cari, setCari] = useState('')
    const [kataCari, setKataCari] = useState('')
    const [paketId, setPaketId] = useState<number | null>(null)
    const [paketNama, setPaketNama] = useState('')
    const [caption, setCaption] = useState('')
    const [koordinat, setKoordinat] = useState('')
    const [galat, setGalat] = useState<string | null>(null)
    const [mencariGps, setMencariGps] = useState(false)
    const [fotoAsli, setFotoAsli] = useState(false)
    const [memprosesFoto, setMemprosesFoto] = useState(false)
    const [infoUkuran, setInfoUkuran] = useState<string | null>(null)
    const [mengirim, setMengirim] = useState(false)
    const online = useOnline()
    const berkasAsliRef = useRef<File | null>(null)

    useEffect(() => {
        if (!berkas) { setPratinjau(null); return }
        const url = URL.createObjectURL(berkas)
        setPratinjau(url)
        return () => URL.revokeObjectURL(url)
    }, [berkas])

    useEffect(() => {
        const t = setTimeout(() => setKataCari(cari.trim()), 300)
        return () => clearTimeout(t)
    }, [cari])

    const hasilPaket = useQuery({
        queryKey: ['mobile-posting-paket', kataCari],
        queryFn: () => getPekerjaan({ search: kataCari, per_page: 6, status: 'active' }),
        enabled: kataCari.length >= 3 && paketId === null,
    })

    // Koordinat EXIF diekstrak dari berkas asli SEBELUM kompres
    // (hasil kompres tidak membawa EXIF), lalu foto dikompres
    // kecuali pengguna memilih foto asli.
    const pilihBerkas = async (dipilih: File | null, kirimAsli: boolean) => {
        berkasAsliRef.current = dipilih
        if (!dipilih) {
            setBerkas(null)
            setInfoUkuran(null)
            return
        }
        setMemprosesFoto(true)
        try {
            const hasil = await siapkanFotoUpload(dipilih, {
                fotoAsli: kirimAsli,
                ekstrakKoordinat: getGPSFromExif,
            })
            setBerkas(hasil.berkas)
            if (hasil.koordinat) {
                setKoordinat((prev) => prev || hasil.koordinat || '')
            }
            setInfoUkuran(
                hasil.dikompres
                    ? `Ukuran kirim ${formatUkuranBerkas(hasil.berkas.size)} (asli ${formatUkuranBerkas(dipilih.size)})`
                    : `Ukuran kirim ${formatUkuranBerkas(hasil.berkas.size)} (foto asli)`,
            )
        } catch {
            setBerkas(dipilih)
            setInfoUkuran(`Ukuran kirim ${formatUkuranBerkas(dipilih.size)} (foto asli)`)
        } finally {
            setMemprosesFoto(false)
        }
    }

    const ambilGps = () => {
        // Di shell Android pakai GPS native; di browser biasa jalur
        // navigator.geolocation di bawah persis seperti semula.
        if (apakahNative()) {
            setMencariGps(true)
            ambilKoordinatNative()
                .then(({ latitude, longitude }) => {
                    setKoordinat(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`)
                })
                .catch((e: unknown) => {
                    setGalat(e instanceof Error ? e.message : 'Lokasi tidak bisa diambil. Izinkan akses lokasi lalu coba lagi.')
                })
                .finally(() => setMencariGps(false))
            return
        }
        if (!('geolocation' in navigator)) { setGalat('Perangkat ini tidak mendukung lokasi.'); return }
        setMencariGps(true)
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setKoordinat(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`)
                setMencariGps(false)
            },
            () => {
                setGalat('Lokasi tidak bisa diambil. Izinkan akses lokasi lalu coba lagi.')
                setMencariGps(false)
            },
            { enableHighAccuracy: true, timeout: 15000 },
        )
    }

    // Berkas yang dikirim/diantrekan adalah berkas siap kirim di state
    // `berkas` (sudah terkompres bila dipilih) beserta koordinatnya.
    const simpanKeAntrean = async () => {
        if (!berkas || paketId === null) return
        const fields: Record<string, string> = { pekerjaan_id: String(paketId) }
        if (caption.trim()) fields.caption = caption.trim()
        if (koordinat) fields.koordinat = koordinat
        await antreanUpload().tambah({
            jenis: 'lapangan',
            label: `Posting Lapangan — ${paketNama || `Pekerjaan #${paketId}`}`,
            berkas,
            namaBerkas: berkas.name,
            tipeBerkas: berkas.type,
            fields,
        })
        toast.success('Posting disimpan di antrean dan akan terkirim otomatis saat online.')
        onTutup()
    }

    const kirimPosting = async () => {
        if (!berkas || paketId === null || mengirim) return
        setGalat(null)
        if (!online) {
            await simpanKeAntrean()
            return
        }
        setMengirim(true)
        try {
            const fd = new FormData()
            fd.append('file', berkas)
            fd.append('pekerjaan_id', String(paketId))
            if (caption.trim()) fd.append('caption', caption.trim())
            if (koordinat) fd.append('koordinat', koordinat)
            await createPostLapangan(fd)
            void qc.invalidateQueries({ queryKey: ['mobile-lapangan-post'] })
            onTutup()
        } catch (e) {
            if (layakDiantrekan(e)) {
                await simpanKeAntrean()
            } else {
                setGalat(e instanceof Error ? e.message : 'Posting gagal. Coba lagi.')
            }
        } finally {
            setMengirim(false)
        }
    }

    const siap = !!berkas && paketId !== null && !mengirim && !memprosesFoto

    return (
        <div className="m-theme fixed inset-0 z-50 flex flex-col bg-background" role="dialog" aria-modal="true" aria-label="Posting lapangan">
            <div className="flex items-center justify-between border-b border-border px-3 pb-3" style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}>
                <button type="button" onClick={onTutup} aria-label="Tutup" className="grid h-11 w-11 place-items-center rounded-full active:bg-muted"><X className="h-5 w-5" /></button>
                <span className="m-display text-base font-bold">Posting lapangan</span>
                <button type="button" disabled={!siap} onClick={() => void kirimPosting()} className="h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-40">
                    {mengirim ? 'Mengirim…' : online ? 'Bagikan' : 'Simpan ke antrean'}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto">
                <div className={`${MOBILE_CONTAINER_CLASS} flex flex-col gap-5 px-4 py-4 lg:max-w-2xl 2xl:max-w-3xl`}>
                    <section className="flex flex-col gap-2">
                        <span className="text-sm font-bold">Foto lapangan</span>
                        <button type="button" onClick={() => {
                            // Di shell Android kamera native; berkas hasilnya
                            // masuk jalur yang sama (ekstrak EXIF, kompres,
                            // antrean offline). Di browser biasa input
                            // capture seperti semula.
                            if (apakahNative()) {
                                ambilFotoNative()
                                    .then((berkasNative) => {
                                        if (berkasNative) return pilihBerkas(berkasNative, fotoAsli)
                                        return undefined
                                    })
                                    .catch((e: unknown) => setGalat(e instanceof Error ? e.message : 'Kamera tidak bisa dibuka. Coba lagi.'))
                            } else {
                                inputFoto.current?.click()
                            }
                        }} className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-card">
                            {pratinjau ? <img src={pratinjau} alt="Pratinjau foto" className="h-full w-full object-cover" /> : (
                                <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground"><Camera className="h-8 w-8" aria-hidden />Ambil atau pilih foto</span>
                            )}
                        </button>
                        <input ref={inputFoto} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void pilihBerkas(e.target.files?.[0] ?? null, fotoAsli)} />
                        <p className="text-xs text-muted-foreground">
                            Foto dikompres sebelum dikirim (maks 1920px) agar upload lebih ringan.
                            {infoUkuran ? ` ${infoUkuran}.` : ''}
                            {memprosesFoto ? ' Memproses foto…' : ''}
                        </p>
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={fotoAsli}
                                onChange={(e) => {
                                    setFotoAsli(e.target.checked)
                                    if (berkasAsliRef.current) void pilihBerkas(berkasAsliRef.current, e.target.checked)
                                }}
                                className="h-5 w-5 shrink-0"
                            />
                            Kirim foto asli tanpa kompres
                        </label>
                    </section>

                    <section className="flex flex-col gap-2">
                        <span className="text-sm font-bold">Pekerjaan</span>
                        {paketId === null ? (
                            <>
                                <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama pekerjaan (min. 3 huruf)" className="h-11 rounded-xl border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" />
                                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                                    {(hasilPaket.data?.data ?? []).map((p) => (
                                        <li key={p.id}>
                                            <button type="button" onClick={() => { setPaketId(p.id); setPaketNama(p.nama_paket) }} className="flex w-full flex-col items-start px-4 py-3 text-left">
                                                <span className="text-sm font-medium">{p.nama_paket}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        ) : (
                            <div className="flex items-start justify-between gap-2 rounded-xl border border-border bg-card p-3 text-sm">
                                <span className="font-medium">{paketNama}</span>
                                <button type="button" onClick={() => setPaketId(null)} className="shrink-0 text-xs text-primary">Ganti</button>
                            </div>
                        )}
                    </section>

                    <section className="flex flex-col gap-2">
                        <span className="text-sm font-bold">Cerita singkat</span>
                        <textarea value={caption} maxLength={CAPTION_MAKS} onChange={(e) => setCaption(e.target.value)} rows={4} placeholder="Tulis kondisi pekerjaan atau kendala di lapangan…" className="rounded-xl border border-border bg-card p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" />
                        <span className="text-right text-xs text-muted-foreground">{caption.length}/{CAPTION_MAKS}</span>
                    </section>

                    <section className="flex flex-col gap-2">
                        <span className="text-sm font-bold">Lokasi GPS</span>
                        <button type="button" onClick={ambilGps} disabled={mencariGps} className="m-mono flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium disabled:opacity-60">
                            {mencariGps ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <MapPin className="h-4 w-4" aria-hidden />}
                            {koordinat ? `Lokasi: ${koordinat}` : 'Ambil lokasi saat ini'}
                        </button>
                    </section>

                    {!online ? (
                        <p role="status" className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
                            Anda sedang offline. Posting akan disimpan di antrean dan terkirim otomatis saat online lagi.
                        </p>
                    ) : null}
                    {galat ? <p role="alert" className="text-sm text-error">{galat}</p> : null}
                </div>
            </div>
        </div>
    )
}
