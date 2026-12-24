import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, Loader2, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { getApiErrorMessage } from '@/lib/api-error-message'
import {
    getKontrakKonsolidasi,
    judulKontrakKonsolidasi,
    labelBerkasSpk,
    memuatPekerjaanTerpilih,
    namaPekerjaanAnggota,
} from '../lib/konsolidasi'

export type PekerjaanTerpilih = { id: number; nama: string }

type Props = {
    value: PekerjaanTerpilih | null
    onChange: (value: PekerjaanTerpilih) => void
}

type Mode = 'pekerjaan' | 'konsolidasi'

/** Jumlah hasil saat belum mencari, dan saat mencari. */
const JUMLAH_AWAL = 10
const JUMLAH_CARI = 50

/**
 * Pilih pekerjaan tujuan buku kontrak, dua mode:
 *
 * - Pekerjaan: 10 pekerjaan aktif pertama pada tahun anggaran terpilih;
 *   saat mengetik, pencarian dijalankan di server pada tahun yang sama.
 * - Konsolidasi: kontrak yang memuat lebih dari satu paket, default hanya
 *   yang sudah ada berkas SPK (filter bisa dimatikan). Klik kontraknya,
 *   pekerjaan-pekerjaan anggotanya muncul, lalu pilih satu pekerjaan —
 *   susunan otomatisnya memakai berkas pekerjaan itu termasuk mirror berkas
 *   kontrak (SPK bersama), dan buku kontrak disimpan ke pekerjaan terpilih.
 */
export function PekerjaanPicker({ value, onChange }: Props) {
    const { tahunAnggaran } = useAppSettingsValues()
    const tahunAktif = Number(tahunAnggaran) || new Date().getFullYear()
    const [tahun, setTahun] = useState(String(tahunAktif))
    const [ketikan, setKetikan] = useState('')
    const [cari, setCari] = useState('')
    const [mode, setMode] = useState<Mode>('pekerjaan')
    const [hanyaSpk, setHanyaSpk] = useState(true)
    const [kontrakTerbuka, setKontrakTerbuka] = useState<number | null>(null)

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

    const { data: hasil = [], isFetching } = useQuery({
        queryKey: ['buku-kontrak', 'pekerjaan-cari', tahun, cari],
        enabled: mode === 'pekerjaan',
        queryFn: async () =>
            (
                await getPekerjaan({
                    tahun,
                    search: cari || undefined,
                    per_page: cari ? JUMLAH_CARI : JUMLAH_AWAL,
                    status: 'active',
                })
            ).data,
    })

    const konsolidasi = useQuery({
        queryKey: ['buku-kontrak', 'konsolidasi', tahun, cari, hanyaSpk],
        enabled: mode === 'konsolidasi',
        queryFn: () =>
            getKontrakKonsolidasi({
                tahun,
                search: cari || undefined,
                hanyaSpk,
            }),
    })
    const daftarKonsolidasi = konsolidasi.data?.data ?? []

    // Kontrak yang memuat pekerjaan terpilih dibuka agar pilihannya terlihat.
    useEffect(() => {
        if (mode !== 'konsolidasi' || !value) return
        const pemilik = daftarKonsolidasi.find((k) => memuatPekerjaanTerpilih(k, value.id))
        if (pemilik) setKontrakTerbuka((sekarang) => sekarang ?? pemilik.id)
        // daftarKonsolidasi berubah tiap muat; cukup bereaksi pada pilihan/mode.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, value?.id, konsolidasi.data])

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Cara memilih pekerjaan">
                {(
                    [
                        { kunci: 'pekerjaan', label: 'Pekerjaan' },
                        { kunci: 'konsolidasi', label: 'Konsolidasi' },
                    ] as const
                ).map((tab) => (
                    <Button
                        key={tab.kunci}
                        type="button"
                        role="tab"
                        aria-selected={mode === tab.kunci}
                        variant={mode === tab.kunci ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setMode(tab.kunci)}
                    >
                        {tab.label}
                    </Button>
                ))}
                {mode === 'konsolidasi' ? (
                    <label className="ml-1 flex cursor-pointer items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={hanyaSpk}
                            onChange={(e) => setHanyaSpk(e.target.checked)}
                        />
                        Hanya yang sudah ada berkas SPK
                    </label>
                ) : null}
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
                        placeholder={
                            mode === 'konsolidasi'
                                ? 'Cari nama paket, nomor SPK, atau kode paket...'
                                : 'Cari nama paket atau kode rekening...'
                        }
                        value={ketikan}
                        onChange={(e) => setKetikan(e.target.value)}
                    />
                </div>
            </div>

            {value ? (
                <p className="text-sm">
                    Dipilih: <span className="font-medium">{value.nama}</span>
                </p>
            ) : null}

            {mode === 'pekerjaan' ? (
                <>
                    <div className="max-h-64 overflow-y-auto rounded-md border">
                        {isFetching ? (
                            <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" /> Memuat pekerjaan...
                            </div>
                        ) : hasil.length === 0 ? (
                            <p className="p-3 text-sm text-muted-foreground">
                                {cari ? 'Tidak ada pekerjaan yang cocok pada tahun ini.' : 'Belum ada pekerjaan aktif pada tahun ini.'}
                            </p>
                        ) : (
                            hasil.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => onChange({ id: p.id, nama: p.nama_paket })}
                                    className={`block w-full border-b px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted ${value?.id === p.id ? 'bg-muted font-medium' : ''}`}
                                >
                                    <span className="block break-words">{p.nama_paket}</span>
                                    {p.kode_rekening ? (
                                        <span className="block text-xs text-muted-foreground">{p.kode_rekening}</span>
                                    ) : null}
                                </button>
                            ))
                        )}
                    </div>
                    {!cari && hasil.length >= JUMLAH_AWAL ? (
                        <p className="text-xs text-muted-foreground">
                            Menampilkan {JUMLAH_AWAL} pekerjaan pertama. Ketik untuk mencari di semua pekerjaan TA {tahun}.
                        </p>
                    ) : null}
                </>
            ) : (
                <>
                    <div className="max-h-96 overflow-y-auto rounded-md border">
                        {konsolidasi.isFetching ? (
                            <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" /> Memuat kontrak konsolidasi...
                            </div>
                        ) : konsolidasi.isError ? (
                            <div className="space-y-2 p-3 text-sm">
                                <p className="text-destructive">
                                    {getApiErrorMessage(konsolidasi.error, 'Gagal memuat kontrak konsolidasi.')}
                                </p>
                                <Button type="button" variant="outline" size="sm" onClick={() => void konsolidasi.refetch()}>
                                    Coba lagi
                                </Button>
                            </div>
                        ) : daftarKonsolidasi.length === 0 ? (
                            <p className="p-3 text-sm text-muted-foreground">
                                {cari
                                    ? 'Tidak ada kontrak konsolidasi yang cocok pada tahun ini.'
                                    : hanyaSpk
                                      ? `Belum ada kontrak konsolidasi yang sudah ada berkas SPK pada TA ${tahun}. Matikan filter SPK untuk melihat semua kontrak konsolidasi.`
                                      : `Belum ada kontrak konsolidasi pada TA ${tahun}.`}
                            </p>
                        ) : (
                            daftarKonsolidasi.map((kontrak) => {
                                const terbuka = kontrakTerbuka === kontrak.id
                                return (
                                    <div key={kontrak.id} className="border-b last:border-b-0">
                                        <button
                                            type="button"
                                            aria-expanded={terbuka}
                                            onClick={() => setKontrakTerbuka(terbuka ? null : kontrak.id)}
                                            className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
                                        >
                                            {terbuka ? (
                                                <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                            ) : (
                                                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                            )}
                                            <span className="min-w-0 flex-1">
                                                <span className="block break-words font-medium">
                                                    {judulKontrakKonsolidasi(kontrak)}
                                                </span>
                                                <span className="block text-xs text-muted-foreground">
                                                    Konsolidasi {kontrak.jumlah_paket} paket
                                                    {kontrak.penyedia_nama ? ` · ${kontrak.penyedia_nama}` : ''}
                                                </span>
                                            </span>
                                            <Badge variant={kontrak.ada_berkas_spk ? 'outline' : 'destructive'}>
                                                {labelBerkasSpk(kontrak)}
                                            </Badge>
                                        </button>
                                        {terbuka ? (
                                            <div className="ml-6 border-l pb-1">
                                                {kontrak.pekerjaans.map((p) => (
                                                    <button
                                                        key={p.id}
                                                        type="button"
                                                        onClick={() =>
                                                            onChange({ id: p.id, nama: namaPekerjaanAnggota(p) })
                                                        }
                                                        className={`block w-full px-3 py-2 text-left text-sm hover:bg-muted ${value?.id === p.id ? 'bg-muted font-medium' : ''}`}
                                                    >
                                                        <span className="block break-words">{namaPekerjaanAnggota(p)}</span>
                                                        {p.kode_rekening ? (
                                                            <span className="block text-xs text-muted-foreground">
                                                                {p.kode_rekening}
                                                            </span>
                                                        ) : null}
                                                    </button>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                )
                            })
                        )}
                    </div>
                    {konsolidasi.data?.meta.terpotong ? (
                        <p className="text-xs text-muted-foreground">
                            Menampilkan {daftarKonsolidasi.length} dari {konsolidasi.data.meta.total} kontrak
                            konsolidasi. Ketik untuk mempersempit pencarian.
                        </p>
                    ) : null}
                </>
            )}
        </div>
    )
}
