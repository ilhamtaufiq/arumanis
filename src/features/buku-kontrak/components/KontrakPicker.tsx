import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getApiErrorMessage } from '@/lib/api-error-message'
import {
    getKontrakBukuKontrak,
    judulKontrak,
    labelBerkasSpk,
    namaFileBukuKontrak,
    namaPekerjaanAnggota,
    type KontrakBukuKontrak,
} from '../lib/kontrak'

export type KontrakTerpilih = {
    id: number
    judul: string
    /** Nama file hasil buku kontrak kontrak ini. */
    namaFile: string
    jumlahPaket: number
    anggota: { id: number; nama: string }[]
}

type Props = {
    value: KontrakTerpilih | null
    onChange: (value: KontrakTerpilih) => void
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

/**
 * Pilih kontrak buku kontrak. Semua kontrak yang punya pekerjaan
 * anggota tampil dalam satu daftar, termasuk kontrak satu paket dan
 * konsolidasi banyak paket; klik kontraknya langsung membuka susunan
 * berkas kontrak + semua pekerjaan anggota. Hasilnya disimpan shared
 * satu file untuk kontrak itu, tampil di halaman kontrak dan tab
 * Berkas semua anggota, dan buat ulang menimpa yang lama.
 *
 * Default hanya kontrak yang sudah ada berkas SPK (filter bisa
 * dimatikan). Pencarian dijalankan di server pada tahun anggaran
 * terpilih.
 */
export function KontrakPicker({ value, onChange }: Props) {
    const { tahunAnggaran } = useAppSettingsValues()
    const tahunAktif = Number(tahunAnggaran) || new Date().getFullYear()
    const [tahun, setTahun] = useState(String(tahunAktif))
    const [ketikan, setKetikan] = useState('')
    const [cari, setCari] = useState('')
    const [hanyaSpk, setHanyaSpk] = useState(true)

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
        queryKey: ['buku-kontrak', 'kontrak', tahun, cari, hanyaSpk],
        queryFn: () =>
            getKontrakBukuKontrak({
                tahun,
                search: cari || undefined,
                hanyaSpk,
                limit: cari ? JUMLAH_CARI : JUMLAH_AWAL,
            }),
    })
    const hasil = daftar.data?.data ?? []

    return (
        <div className="space-y-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={hanyaSpk}
                    onChange={(e) => setHanyaSpk(e.target.checked)}
                />
                Hanya yang sudah ada berkas SPK
            </label>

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

            <div className="max-h-96 overflow-y-auto rounded-md border">
                {daftar.isFetching ? (
                    <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Memuat kontrak...
                    </div>
                ) : daftar.isError ? (
                    <div className="space-y-2 p-3 text-sm">
                        <p className="text-destructive">
                            {getApiErrorMessage(daftar.error, 'Gagal memuat kontrak.')}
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
                ) : hasil.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground">
                        {cari
                            ? hanyaSpk
                                ? 'Tidak ada kontrak yang cocok dan sudah ada berkas SPK pada tahun ini. Matikan filter SPK untuk melihat semua kontrak.'
                                : 'Tidak ada kontrak yang cocok pada tahun ini.'
                            : hanyaSpk
                              ? `Belum ada kontrak yang sudah ada berkas SPK pada TA ${tahun}. Matikan filter SPK untuk melihat semua kontrak.`
                              : `Belum ada kontrak pada TA ${tahun}.`}
                    </p>
                ) : (
                    hasil.map((kontrak) => (
                        <button
                            key={kontrak.id}
                            type="button"
                            onClick={() => onChange(jadiTerpilih(kontrak))}
                            className={`flex w-full items-start gap-2 border-b px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted ${value?.id === kontrak.id ? 'bg-muted' : ''}`}
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block break-words font-medium">
                                    {judulKontrak(kontrak)}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                    {kontrak.jumlah_paket} paket
                                    {kontrak.penyedia_nama ? ` · ${kontrak.penyedia_nama}` : ''}
                                </span>
                                <span className="block break-words text-xs text-muted-foreground">
                                    {kontrak.pekerjaans.map(namaPekerjaanAnggota).join('; ')}
                                </span>
                            </span>
                            <Badge variant={kontrak.ada_berkas_spk ? 'outline' : 'destructive'}>
                                {labelBerkasSpk(kontrak)}
                            </Badge>
                        </button>
                    ))
                )}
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
