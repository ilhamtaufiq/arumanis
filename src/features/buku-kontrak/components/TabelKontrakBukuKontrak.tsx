import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
    Check,
    ChevronLeft,
    ChevronRight,
    Eye,
    Loader2,
    MoreHorizontal,
    Save,
    Search,
    X,
} from 'lucide-react'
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
    keteranganPerluGenerateUlang,
    labelBerkasSpk,
    labelGenerateBukuKontrak,
    namaFileBukuKontrak,
    namaPekerjaanAnggota,
    perluGenerateUlang,
    ringkasanAnggota,
    skorKelengkapan,
    type KontrakBukuKontrak,
} from '../lib/kontrak'
import { halamanMundur, jendelaNomorHalaman, rentangTampil } from '../lib/paginasi'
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

/** Pilihan jumlah baris per halaman tabel. */
const PILIHAN_PER_HALAMAN = [10, 20, 50]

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

/**
 * Status buku kontrak shared: belum ada, sudah ada (tanggal + ukuran),
 * atau sudah ada tetapi ketinggalan karena ada berkas sumber yang
 * lebih baru sehingga perlu di-generate ulang.
 */
function StatusBuku({ kontrak }: { kontrak: KontrakBukuKontrak }) {
    const buku = kontrak.buku_kontrak
    if (!buku?.ada) {
        return <Badge variant="destructive">Belum ada</Badge>
    }
    const tanggal = formatTanggalBukuKontrak(buku.tanggal)
    const keterangan = keteranganPerluGenerateUlang(kontrak)
    return (
        <div className="space-y-1">
            {keterangan ? (
                <Badge
                    variant="outline"
                    className="whitespace-normal text-left border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
                >
                    Ada berkas baru — perlu generate ulang
                </Badge>
            ) : (
                <Badge variant="outline">Sudah ada</Badge>
            )}
            {keterangan ? (
                <p className="max-w-56 text-xs text-amber-700 dark:text-amber-300">{keterangan}</p>
            ) : null}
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
 * belum ada berkas SPK (saling meniadakan dengan ceklis sudah ada
 * SPK; keduanya mati berarti semua kontrak), hanya yang kumplit,
 * hanya yang belum ada buku kontrak, dan hanya yang perlu
 * generate ulang, dan pencarian semuanya dijalankan di
 * server pada tahun anggaran terpilih. Baris yang buku kontraknya
 * ketinggalan ditandai badge kuning dan tombolnya menjadi Generate
 * ulang; kliknya sama persis, menimpa shared lama.
 * Tabel terpaginasi di server (page/per_page): ganti filter, pencarian,
 * tahun, atau jumlah per halaman kembali ke halaman pertama, dan data
 * halaman sebelumnya tetap tampil selama halaman berikutnya dimuat.
 */
export function TabelKontrakBukuKontrak({ value, onChange, onAksiBaris }: Props) {
    const { tahunAnggaran } = useAppSettingsValues()
    const tahunAktif = Number(tahunAnggaran) || new Date().getFullYear()
    const [tahun, setTahun] = useState(String(tahunAktif))
    const [ketikan, setKetikan] = useState('')
    const [cari, setCari] = useState('')
    const [hanyaSpk, setHanyaSpk] = useState(true)
    const [hanyaBelumSpk, setHanyaBelumSpk] = useState(false)
    const [hanyaKumplit, setHanyaKumplit] = useState(false)
    const [hanyaBelumBuku, setHanyaBelumBuku] = useState(false)
    const [hanyaPerluGenerateUlang, setHanyaPerluGenerateUlang] = useState(false)
    const [halaman, setHalaman] = useState(1)
    const [perHalaman, setPerHalaman] = useState(20)
    // Baris yang sedang Generate/Preview, kunci `${id}:${aksi}`.
    const [prosesBaris, setProsesBaris] = useState<Set<string>>(new Set())

    // Tahun ikut pengaturan aplikasi begitu sudah termuat.
    useEffect(() => {
        setTahun(String(tahunAktif))
        setHalaman(1)
    }, [tahunAktif])

    // Tunda pencarian sebentar agar tidak mengirim permintaan setiap
    // ketukan; pencarian baru selalu mulai dari halaman pertama.
    useEffect(() => {
        const t = setTimeout(() => {
            setCari(ketikan.trim())
            setHalaman(1)
        }, 300)
        return () => clearTimeout(t)
    }, [ketikan])

    const daftarTahun = useMemo(() => {
        const dasar = tahunAktif
        return [dasar + 1, dasar, dasar - 1, dasar - 2, dasar - 3].map(String)
    }, [tahunAktif])

    const daftar = useQuery({
        queryKey: [
            'buku-kontrak',
            'kontrak',
            tahun,
            cari,
            hanyaSpk,
            hanyaBelumSpk,
            hanyaKumplit,
            hanyaBelumBuku,
            hanyaPerluGenerateUlang,
            halaman,
            perHalaman,
        ],
        queryFn: () =>
            getKontrakBukuKontrak({
                tahun,
                search: cari || undefined,
                hanyaSpk,
                hanyaBelumSpk,
                hanyaKumplit,
                hanyaBelumBuku,
                hanyaPerluGenerateUlang,
                page: halaman,
                perPage: perHalaman,
            }),
        // Halaman/filter sebelumnya tetap tampil selama data baru
        // dimuat, tabel tidak berkedip kosong. Invalidate sesudah
        // Generate/Preview mengenai awalan kunci ini, jadi halaman
        // yang sama dimuat ulang tanpa lompat halaman.
        placeholderData: keepPreviousData,
    })
    const hasil = daftar.data?.data ?? []
    const total = daftar.data?.total ?? 0
    const totalHalaman = daftar.data?.total_pages ?? 0
    const { dari, sampai } = rentangTampil(halaman, perHalaman, total)
    const adaFilter =
        hanyaSpk || hanyaBelumSpk || hanyaKumplit || hanyaBelumBuku || hanyaPerluGenerateUlang

    // Halaman saat ini bisa hilang bila total menyusut, mis. sesudah
    // Generate pada filter hanya yang belum ada buku kontrak atau
    // Generate ulang pada filter perlu generate ulang. Mundur
    // otomatis ke halaman terakhir yang masih ada; data placeholder
    // halaman sebelumnya tidak dipakai untuk keputusan ini.
    useEffect(() => {
        if (!daftar.data || daftar.isPlaceholderData || daftar.isFetching) return
        const mundur = halamanMundur(halaman, totalHalaman, total)
        if (mundur !== null) setHalaman(mundur)
    }, [daftar.data, daftar.isPlaceholderData, daftar.isFetching, halaman, totalHalaman, total])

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
                        onChange={(e) => {
                            setHanyaSpk(e.target.checked)
                            if (e.target.checked) setHanyaBelumSpk(false)
                            setHalaman(1)
                        }}
                    />
                    Hanya yang sudah ada berkas SPK
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hanyaBelumSpk}
                        onChange={(e) => {
                            setHanyaBelumSpk(e.target.checked)
                            if (e.target.checked) setHanyaSpk(false)
                            setHalaman(1)
                        }}
                    />
                    Hanya yang belum ada berkas SPK
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hanyaKumplit}
                        onChange={(e) => { setHanyaKumplit(e.target.checked); setHalaman(1) }}
                    />
                    Hanya yang kumplit (9/9)
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hanyaBelumBuku}
                        onChange={(e) => { setHanyaBelumBuku(e.target.checked); setHalaman(1) }}
                    />
                    Hanya yang belum ada buku kontrak
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hanyaPerluGenerateUlang}
                        onChange={(e) => { setHanyaPerluGenerateUlang(e.target.checked); setHalaman(1) }}
                    />
                    Hanya yang perlu generate ulang
                </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
                <select
                    value={tahun}
                    onChange={(e) => { setTahun(e.target.value); setHalaman(1) }}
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

            <div
                className={`max-h-[36rem] overflow-auto rounded-md border transition-opacity ${
                    daftar.isFetching && hasil.length > 0 ? 'opacity-60' : ''
                }`}
                aria-busy={daftar.isFetching}
            >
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
                                                    title={
                                                        perluGenerateUlang(kontrak)
                                                            ? 'Ada berkas baru sejak buku kontrak dibuat; buat ulang dan timpa buku kontrak lama kontrak ini'
                                                            : 'Buat dan simpan langsung buku kontrak susunan bawaan kontrak ini'
                                                    }
                                                >
                                                    {generateProses ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Save className="h-4 w-4" />
                                                    )}
                                                    {generateProses
                                                        ? 'Memproses...'
                                                        : labelGenerateBukuKontrak(kontrak)}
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
            {daftar.data ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                        Menampilkan {dari}–{sampai} dari {total} kontrak
                        {daftar.isFetching ? (
                            <span className="ml-2 inline-flex items-center gap-1">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                Memuat...
                            </span>
                        ) : null}
                    </p>
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        Per halaman
                        <select
                            value={perHalaman}
                            onChange={(e) => {
                                setPerHalaman(Number(e.target.value))
                                setHalaman(1)
                            }}
                            className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                            aria-label="Jumlah kontrak per halaman"
                        >
                            {PILIHAN_PER_HALAMAN.map((n) => (
                                <option key={n} value={n}>
                                    {n}
                                </option>
                            ))}
                        </select>
                    </label>
                    <nav
                        aria-label="Paginasi tabel kontrak"
                        className="flex flex-wrap items-center gap-1 sm:ml-auto"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1"
                            disabled={halaman <= 1}
                            onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                            aria-label="Halaman sebelumnya"
                        >
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                            <span className="hidden sm:inline">Sebelumnya</span>
                        </Button>
                        {jendelaNomorHalaman(halaman, totalHalaman).map((nomor, i) =>
                            nomor === 'elipsis' ? (
                                <span
                                    key={`elipsis-${i}`}
                                    className="flex h-9 w-7 items-center justify-center text-muted-foreground"
                                    aria-hidden="true"
                                >
                                    <MoreHorizontal className="h-4 w-4" />
                                </span>
                            ) : (
                                <Button
                                    key={nomor}
                                    type="button"
                                    variant={nomor === halaman ? 'default' : 'outline'}
                                    size="sm"
                                    className="min-w-9 px-2"
                                    aria-current={nomor === halaman ? 'page' : undefined}
                                    aria-label={`Halaman ${nomor}`}
                                    onClick={() => setHalaman(nomor)}
                                >
                                    {nomor}
                                </Button>
                            ),
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1"
                            disabled={totalHalaman < 1 || halaman >= totalHalaman}
                            onClick={() => setHalaman((h) => Math.min(totalHalaman, h + 1))}
                            aria-label="Halaman selanjutnya"
                        >
                            <span className="hidden sm:inline">Selanjutnya</span>
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                    </nav>
                </div>
            ) : null}
        </div>
    )
}
