import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Eye, Loader2, Save, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getApiErrorMessage } from '@/lib/api-error-message'
import {
    formatTanggalBukuKontrak,
    getKontrakBukuKontrak,
    judulKontrak,
    kategoriBelumAda,
    labelBerkasSpk,
    namaFileBukuKontrak,
    namaPekerjaanAnggota,
    ringkasanAnggota,
    skorKelengkapan,
    type KontrakBukuKontrak,
} from '../lib/kontrak'
import { formatUkuran } from '../lib/server-preview'
import { ambilSusunanBawaan } from '../lib/susunan-bawaan'

export type KontrakTerpilih = {
    id: number
    judul: string
    /** Nama file hasil buku kontrak kontrak ini. */
    namaFile: string
    jumlahPaket: number
    anggota: { id: number; nama: string }[]
}

/** Aksi per baris tabel: buat & simpan langsung, atau preview server. */
export type AksiBarisBukuKontrak = 'generate' | 'preview'

type Props = {
    value: KontrakTerpilih | null
    /** Klik baris di luar tombol: buka susunan detail kontrak ini. */
    onChange: (value: KontrakTerpilih) => void
    /**
     * Generate/Preview satu baris dari susunan bawaan (semua berkas
     * kategori tercentang). Halaman yang menjalankan proses server,
     * toast, dan dialog preview; tabel menandai baris yang berproses
     * selama promise ini belum selesai.
     */
    onAksiBaris: (
        aksi: AksiBarisBukuKontrak,
        kontrak: KontrakTerpilih,
        berkasIds: number[],
        kategoriTidakAda: string[],
    ) => Promise<void>
}

/** Jumlah hasil saat belum mencari, dan saat mencari. */
const JUMLAH_AWAL = 10
const JUMLAH_CARI = 50

function jadiTerpilih(kontrak: KontrakBukuKontrak): KontrakTerpilih {
    return {
        id: kontrak.id,
        judul: judulKontrak(kontrak),
        namaFile: namaFileBukuKontrak(kontrak),
        jumlahPaket: kontrak.jumlah_paket,
        anggota: kontrak.pekerjaans.map((p) => ({ id: p.id, nama: namaPekerjaanAnggota(p) })),
    }
}

/** Sembilan tanda kategori: ada (centang) atau belum ada (silang) per kategori. */
function TandaKelengkapan({ kontrak }: { kontrak: KontrakBukuKontrak }) {
    const kategori = kontrak.kelengkapan?.kategori ?? []
    const { skor, total } = skorKelengkapan(kontrak)
    const belumAda = kategoriBelumAda(kontrak)
    return (
        <div className="space-y-1.5">
            <Badge variant={skor === total ? 'default' : 'secondary'}>
                {skor}/{total} kategori
            </Badge>
            {/* Layar lebar: tanda ada/belum per kategori. */}
            <div className="hidden max-w-72 grid-cols-3 gap-1 lg:grid">
                {kategori.map((k) => (
                    <span
                        key={k.kunci}
                        title={
                            k.ada
                                ? `${k.label}: ada, ${k.jumlah} berkas`
                                : `${k.label}: belum ada`
                        }
                        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] leading-tight ${
                            k.ada
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
                                : 'border-destructive/40 bg-destructive/5 text-destructive'
                        }`}
                    >
                        {k.ada ? (
                            <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : (
                            <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{k.label}</span>
                        <span className="sr-only">{k.ada ? 'ada' : 'belum ada'}</span>
                    </span>
                ))}
            </div>
            {/* Layar sempit: skor ringkas dan kategori yang belum ada disebut. */}
            <p className="max-w-44 text-xs text-muted-foreground lg:hidden">
                {belumAda.length > 0 ? `Belum ada: ${belumAda.join(', ')}` : 'Kumplit 9/9'}
            </p>
        </div>
    )
}

/** Status buku kontrak shared: sudah ada (tanggal + ukuran) atau belum. */
function StatusBuku({ kontrak }: { kontrak: KontrakBukuKontrak }) {
    const buku = kontrak.buku_kontrak
    if (!buku?.ada) {
        return <Badge variant="destructive">Belum ada</Badge>
    }
    const tanggal = formatTanggalBukuKontrak(buku.tanggal)
    return (
        <div className="space-y-1">
            <Badge variant="outline">Sudah ada</Badge>
            <p className="whitespace-nowrap text-xs text-muted-foreground">
                {[tanggal, buku.ukuran_byte !== null ? formatUkuran(buku.ukuran_byte) : null]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
        </div>
    )
}

/**
 * Tabel kontrak buku kontrak, dipakai bersama klasik dan arumanis+.
 * Semua kontrak yang punya pekerjaan anggota tampil dalam satu tabel,
 * termasuk kontrak satu paket dan konsolidasi banyak paket, lengkap
 * dengan kelengkapan sembilan kategori dan status buku kontraknya.
 * Klik baris membuka susunan detail; tombol Generate dan Preview per
 * baris memakai susunan bawaan semua berkas kategori tercentang tanpa
 * membuka detail. Hasilnya disimpan shared satu file untuk kontrak
 * itu dan buat ulang menimpa yang lama.
 *
 * Default hanya kontrak yang sudah ada berkas SPK. Filter hanya yang
 * kumplit dan hanya yang belum ada buku kontrak, ceklis SPK, dan
 * pencarian semuanya dijalankan di server pada tahun anggaran terpilih.
 */
export function TabelKontrakBukuKontrak({ value, onChange, onAksiBaris }: Props) {
    const { tahunAnggaran } = useAppSettingsValues()
    const tahunAktif = Number(tahunAnggaran) || new Date().getFullYear()
    const [tahun, setTahun] = useState(String(tahunAktif))
    const [ketikan, setKetikan] = useState('')
    const [cari, setCari] = useState('')
    const [hanyaSpk, setHanyaSpk] = useState(true)
    const [hanyaKumplit, setHanyaKumplit] = useState(false)
    const [hanyaBelumBuku, setHanyaBelumBuku] = useState(false)
    // Baris yang sedang Generate/Preview, kunci `${id}:${aksi}`.
    const [prosesBaris, setProsesBaris] = useState<Set<string>>(new Set())

    // Tahun ikut pengaturan aplikasi begitu sudah termuat.
    useEffect(() => {
        setTahun(String(tahunAktif))
    }, [tahunAktif])

    // Tunda pencarian sebentar agar tidak mengirim permintaan setiap ketukan.
    useEffect(() => {
        const t = setTimeout(() => setCari(ketikan.trim()), 300)
        return () => clearTimeout(t)
    }, [ketikan])

    const daftarTahun = useMemo(() => {
        const dasar = tahunAktif
        return [dasar + 1, dasar, dasar - 1, dasar - 2, dasar - 3].map(String)
    }, [tahunAktif])

    const daftar = useQuery({
        queryKey: ['buku-kontrak', 'kontrak', tahun, cari, hanyaSpk, hanyaKumplit, hanyaBelumBuku],
        queryFn: () =>
            getKontrakBukuKontrak({
                tahun,
                search: cari || undefined,
                hanyaSpk,
                hanyaKumplit,
                hanyaBelumBuku,
                limit: cari ? JUMLAH_CARI : JUMLAH_AWAL,
            }),
    })
    const hasil = daftar.data?.data ?? []
    const adaFilter = hanyaSpk || hanyaKumplit || hanyaBelumBuku

    /**
     * Generate/Preview satu baris: muat agregat kontrak, susun bawaan
     * semua berkas kategori tercentang (manifest sama panel detail),
     * lalu serahkan ke halaman. Belum kumplit tetap boleh dibuat;
     * kategori yang belum ada disebut di toast halaman.
     */
    const jalankanAksiBaris = async (aksi: AksiBarisBukuKontrak, kontrak: KontrakBukuKontrak) => {
        const kunci = `${kontrak.id}:${aksi}`
        if (prosesBaris.has(kunci)) return
        setProsesBaris((s) => new Set(s).add(kunci))
        try {
            const susunan = await ambilSusunanBawaan(
                kontrak.id,
                kontrak.pekerjaans.map((p) => p.id),
            )
            if (susunan.berkasIds.length === 0) {
                toast.error(
                    `Belum ada berkas kategori buku kontrak untuk ${judulKontrak(kontrak)}. Belum ada: ${susunan.tidakAda.join(', ')}.`,
                )
                return
            }
            await onAksiBaris(aksi, jadiTerpilih(kontrak), susunan.berkasIds, susunan.tidakAda)
        } catch (error) {
            toast.error(
                getApiErrorMessage(
                    error,
                    aksi === 'generate'
                        ? 'Gagal membuat buku kontrak dari baris ini'
                        : 'Gagal membuat preview buku kontrak dari baris ini',
                ),
            )
        } finally {
            setProsesBaris((s) => {
                const n = new Set(s)
                n.delete(kunci)
                return n
            })
        }
    }

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hanyaSpk}
                        onChange={(e) => setHanyaSpk(e.target.checked)}
                    />
                    Hanya yang sudah ada berkas SPK
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hanyaKumplit}
                        onChange={(e) => setHanyaKumplit(e.target.checked)}
                    />
                    Hanya yang kumplit (9/9)
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hanyaBelumBuku}
                        onChange={(e) => setHanyaBelumBuku(e.target.checked)}
                    />
                    Hanya yang belum ada buku kontrak
                </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
                <select
                    value={tahun}
                    onChange={(e) => setTahun(e.target.value)}
                    className="h-9 rounded-md border bg-background px-3 text-sm sm:w-32"
                    aria-label="Tahun anggaran"
                >
                    {daftarTahun.map((t) => (
                        <option key={t} value={t}>
                            TA {t}
                        </option>
                    ))}
                </select>
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        className="pl-9"
                        placeholder="Cari nama paket, nomor SPK, atau kode paket..."
                        value={ketikan}
                        onChange={(e) => setKetikan(e.target.value)}
                    />
                </div>
            </div>

            {value ? (
                <p className="text-sm">
                    Dipilih: <span className="font-medium">{value.judul}</span>
                    <span className="text-muted-foreground">
                        {' '}
                        — {value.jumlahPaket} paket anggota. Buku kontrak disimpan shared satu
                        file untuk kontrak ini, tampil di halaman kontrak dan tab Berkas semua
                        anggota; buat ulang menimpa yang lama.
                    </span>
                </p>
            ) : null}

            <div className="max-h-[36rem] overflow-auto rounded-md border">
                <Table>
                    <TableHeader className="sticky top-0 z-10 bg-background">
                        <TableRow>
                            <TableHead>Kontrak</TableHead>
                            <TableHead className="hidden md:table-cell">Anggota</TableHead>
                            <TableHead className="hidden sm:table-cell">SPK</TableHead>
                            <TableHead>Kelengkapan</TableHead>
                            <TableHead>Buku kontrak</TableHead>
                            <TableHead>Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {daftar.isFetching && hasil.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-muted-foreground">
                                    <span className="flex items-center gap-2">
                                        <Loader2 className="h-4 w-4 animate-spin" /> Memuat
                                        kontrak...
                                    </span>
                                </TableCell>
                            </TableRow>
                        ) : daftar.isError ? (
                            <TableRow>
                                <TableCell colSpan={6}>
                                    <div className="space-y-2">
                                        <p className="text-destructive">
                                            {getApiErrorMessage(
                                                daftar.error,
                                                'Gagal memuat kontrak.',
                                            )}
                                        </p>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => void daftar.refetch()}
                                        >
                                            Coba lagi
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : hasil.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-muted-foreground">
                                    {cari || adaFilter
                                        ? `Tidak ada kontrak yang cocok dengan pencarian dan filter pada TA ${tahun}. Longgarkan filter untuk melihat kontrak lain.`
                                        : `Belum ada kontrak pada TA ${tahun}.`}
                                </TableCell>
                            </TableRow>
                        ) : (
                            hasil.map((kontrak) => {
                                const generateProses = prosesBaris.has(`${kontrak.id}:generate`)
                                const previewProses = prosesBaris.has(`${kontrak.id}:preview`)
                                const barisProses = generateProses || previewProses
                                return (
                                    <TableRow
                                        key={kontrak.id}
                                        data-state={value?.id === kontrak.id ? 'selected' : undefined}
                                        onClick={() => onChange(jadiTerpilih(kontrak))}
                                        className="cursor-pointer align-top"
                                        title="Klik untuk membuka susunan detail kontrak ini"
                                    >
                                        <TableCell className="min-w-44">
                                            <span className="block break-words font-medium">
                                                {judulKontrak(kontrak)}
                                            </span>
                                            {kontrak.spk && kontrak.kode_paket ? (
                                                <span className="block text-xs text-muted-foreground">
                                                    Kode paket {kontrak.kode_paket}
                                                </span>
                                            ) : null}
                                            {kontrak.penyedia_nama ? (
                                                <span className="block break-words text-xs text-muted-foreground">
                                                    {kontrak.penyedia_nama}
                                                </span>
                                            ) : null}
                                            <span className="mt-1 block text-xs text-muted-foreground md:hidden">
                                                {kontrak.jumlah_paket} paket ·{' '}
                                                {ringkasanAnggota(kontrak, 1)}
                                            </span>
                                            <span className="mt-1 block sm:hidden">
                                                <Badge
                                                    variant={
                                                        kontrak.ada_berkas_spk
                                                            ? 'outline'
                                                            : 'destructive'
                                                    }
                                                >
                                                    {labelBerkasSpk(kontrak)}
                                                </Badge>
                                            </span>
                                        </TableCell>
                                        <TableCell className="hidden max-w-64 md:table-cell">
                                            <span className="block font-medium">
                                                {kontrak.jumlah_paket} paket
                                            </span>
                                            <span
                                                className="block break-words text-xs text-muted-foreground"
                                                title={kontrak.pekerjaans
                                                    .map(namaPekerjaanAnggota)
                                                    .join('; ')}
                                            >
                                                {ringkasanAnggota(kontrak)}
                                            </span>
                                        </TableCell>
                                        <TableCell className="hidden sm:table-cell">
                                            <Badge
                                                variant={
                                                    kontrak.ada_berkas_spk
                                                        ? 'outline'
                                                        : 'destructive'
                                                }
                                            >
                                                {labelBerkasSpk(kontrak)}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <TandaKelengkapan kontrak={kontrak} />
                                        </TableCell>
                                        <TableCell>
                                            <StatusBuku kontrak={kontrak} />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col gap-1.5 xl:flex-row">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    className="gap-1.5"
                                                    disabled={barisProses}
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        void jalankanAksiBaris(
                                                            'generate',
                                                            kontrak,
                                                        )
                                                    }}
                                                    title="Buat dan simpan langsung buku kontrak susunan bawaan kontrak ini"
                                                >
                                                    {generateProses ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Save className="h-4 w-4" />
                                                    )}
                                                    {generateProses ? 'Memproses...' : 'Generate'}
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="gap-1.5"
                                                    disabled={barisProses}
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        void jalankanAksiBaris('preview', kontrak)
                                                    }}
                                                    title="Preview buku kontrak susunan bawaan kontrak ini di server"
                                                >
                                                    {previewProses ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Eye className="h-4 w-4" />
                                                    )}
                                                    {previewProses ? 'Memproses...' : 'Preview'}
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                )
                            })
                        )}
                    </TableBody>
                </Table>
            </div>
            {daftar.data?.meta.terpotong ? (
                <p className="text-xs text-muted-foreground">
                    Menampilkan {hasil.length} dari {daftar.data.meta.total} kontrak. Ketik untuk
                    mempersempit pencarian di TA {tahun}.
                </p>
            ) : !cari && hasil.length >= JUMLAH_AWAL ? (
                <p className="text-xs text-muted-foreground">
                    Menampilkan {JUMLAH_AWAL} kontrak pertama. Ketik untuk mencari di semua
                    kontrak TA {tahun}.
                </p>
            ) : null}
        </div>
    )
}
