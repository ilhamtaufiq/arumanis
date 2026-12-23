import { useEffect, useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/format'
import { getApiErrorMessage } from '@/lib/api-error-message'
import {
    hapusRealisasiPenunjang,
    tambahRealisasiPenunjang,
    ubahRealisasiPenunjang,
    type InputRealisasiPenunjang,
} from '@/features/sipd-renja/api/penunjang-realisasi'
import {
    useInvalidateRealisasiPenunjang,
    useRealisasiPenunjang,
} from '@/features/sipd-renja/hooks/use-penunjang-realisasi'
import { formatPersen, persenRealisasi } from '@/features/sipd-renja/lib/penunjang-realisasi'
import type { SipdPenunjangRealisasi, SipdRincianRow } from '@/features/sipd-renja/types'

function tanggalHariIni(): string {
    const kini = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${kini.getFullYear()}-${pad(kini.getMonth() + 1)}-${pad(kini.getDate())}`
}

function formatTanggal(tanggal: string): string {
    const d = new Date(`${tanggal}T00:00:00`)
    if (Number.isNaN(d.getTime())) return tanggal
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatWaktuInput(waktu: string | null): string {
    if (!waktu) return ''
    const d = new Date(waktu)
    if (Number.isNaN(d.getTime())) return waktu
    return d.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

/**
 * Dialog tracking realisasi satu baris Penunjang, dipakai bersama halaman
 * rincian SIPD (klasik dan plus) dan menu Penunjang. Entri dimuat sendiri
 * dengan queryKey yang sama dengan halaman rincian, jadi angka di semua
 * tempat ikut segar setelah tambah/ubah/hapus.
 */
export function PenunjangRealisasiDialog({
    open,
    onOpenChange,
    idSubBl,
    row,
}: {
    open: boolean
    onOpenChange: (open: boolean) => void
    idSubBl: number
    row: SipdRincianRow
}) {
    const idRinciSubBl = Number(row.id_rinci_sub_bl)
    const pagu = Number(row.total_harga || 0) || 0
    const invalidate = useInvalidateRealisasiPenunjang()
    const entriQuery = useRealisasiPenunjang(idSubBl, open)
    const entriBaris = useMemo(
        () => (entriQuery.data ?? []).filter((e) => e.id_rinci_sub_bl === idRinciSubBl),
        [entriQuery.data, idRinciSubBl],
    )
    const kumulatif = entriBaris.reduce((sum, e) => sum + (Number(e.nominal) || 0), 0)
    const sisa = pagu - kumulatif
    const persen = persenRealisasi(pagu, kumulatif)
    const lewatPagu = persen !== null && persen > 100

    const [tanggal, setTanggal] = useState(tanggalHariIni)
    const [nominalTeks, setNominalTeks] = useState('')
    const [keterangan, setKeterangan] = useState('')
    const [nomorBukti, setNomorBukti] = useState('')
    const [editEntri, setEditEntri] = useState<SipdPenunjangRealisasi | null>(null)
    const [hapusEntri, setHapusEntri] = useState<SipdPenunjangRealisasi | null>(null)
    const [galat, setGalat] = useState<string | null>(null)

    const resetForm = () => {
        setTanggal(tanggalHariIni())
        setNominalTeks('')
        setKeterangan('')
        setNomorBukti('')
        setEditEntri(null)
        setHapusEntri(null)
        setGalat(null)
    }

    useEffect(() => {
        if (open) resetForm()
    }, [open, idRinciSubBl])

    const selesaiMutasi = (pesan: string) => {
        invalidate(idSubBl)
        resetForm()
        toast.success(pesan)
    }
    const gagalMutasi = (error: unknown, fallback: string) => {
        // Error backend ditampilkan apa adanya di dialog, tidak ditelan.
        setGalat(getApiErrorMessage(error, fallback))
    }

    const tambahMutation = useMutation({
        mutationFn: (input: InputRealisasiPenunjang) =>
            tambahRealisasiPenunjang({
                ...input,
                idSubBl,
                idRinciSubBl,
                snapshotKodeAkun: row.kode_akun ?? null,
                snapshotNamaAkun: row.nama_akun ?? null,
                snapshotUraian: [row.subs_bl_teks, row.ket_bl_teks].filter(Boolean).join(' — ') || null,
                snapshotPagu: pagu,
            }),
        onSuccess: () => selesaiMutasi('Realisasi penunjang ditambahkan'),
        onError: (error) => gagalMutasi(error, 'Gagal menambah realisasi'),
    })
    const ubahMutation = useMutation({
        mutationFn: (input: { id: number; data: InputRealisasiPenunjang }) =>
            ubahRealisasiPenunjang(input.id, input.data),
        onSuccess: () => selesaiMutasi('Realisasi penunjang diubah'),
        onError: (error) => gagalMutasi(error, 'Gagal mengubah realisasi'),
    })
    const hapusMutation = useMutation({
        mutationFn: (id: number) => hapusRealisasiPenunjang(id),
        onSuccess: () => selesaiMutasi('Realisasi penunjang dihapus'),
        onError: (error) => gagalMutasi(error, 'Gagal menghapus realisasi'),
    })
    const sedangSimpan =
        tambahMutation.isPending || ubahMutation.isPending || hapusMutation.isPending

    const nominal = Number(nominalTeks.replace(/\D/g, '')) || 0

    const handleSimpan = () => {
        setGalat(null)
        if (!tanggal) return setGalat('Tanggal wajib diisi.')
        if (!(nominal > 0)) return setGalat('Nominal wajib berupa bilangan bulat rupiah lebih dari 0.')
        if (!keterangan.trim()) return setGalat('Keterangan wajib diisi.')
        const data: InputRealisasiPenunjang = {
            tanggal,
            nominal,
            keterangan: keterangan.trim(),
            nomor_bukti: nomorBukti.trim() || null,
        }
        if (editEntri) ubahMutation.mutate({ id: editEntri.id, data })
        else tambahMutation.mutate(data)
    }

    const mulaiEdit = (entri: SipdPenunjangRealisasi) => {
        setEditEntri(entri)
        setHapusEntri(null)
        setGalat(null)
        setTanggal(entri.tanggal)
        setNominalTeks(String(entri.nominal))
        setKeterangan(entri.keterangan)
        setNomorBukti(entri.nomor_bukti ?? '')
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Realisasi Penunjang</DialogTitle>
                    <DialogDescription className="break-words">
                        {row.subs_bl_teks || 'Baris rincian'}
                        {row.ket_bl_teks ? ` — ${row.ket_bl_teks}` : ''}
                        {row.nama_akun ? ` · ${row.nama_akun}` : ''}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <div>
                        <p className="text-xs text-muted-foreground">Pagu rincian</p>
                        <p className="font-semibold tabular-nums">{formatCurrency(pagu)}</p>
                    </div>
                    <div>
                        <p className="text-xs text-muted-foreground">Realisasi kumulatif</p>
                        <p className={cn('font-semibold tabular-nums', lewatPagu && 'text-destructive')}>
                            {formatCurrency(kumulatif)}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-muted-foreground">Sisa</p>
                        <p className={cn('font-semibold tabular-nums', sisa < 0 && 'text-destructive')}>
                            {formatCurrency(sisa)}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-muted-foreground">Persentase</p>
                        <p className={cn('font-semibold tabular-nums', lewatPagu && 'text-destructive')}>
                            {formatPersen(persen)}
                        </p>
                    </div>
                </div>
                {lewatPagu ? (
                    <p className="text-xs text-destructive">
                        Realisasi sudah melewati pagu rincian saat ini. Entri tetap bisa disimpan,
                        misalnya karena pagu berubah pada perubahan anggaran.
                    </p>
                ) : null}

                {galat ? (
                    <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                        {galat}
                    </p>
                ) : null}

                <div className="space-y-2">
                    <p className="text-sm font-medium">Riwayat entri</p>
                    {entriQuery.isLoading ? (
                        <p className="text-sm text-muted-foreground">Memuat entri realisasi...</p>
                    ) : entriQuery.isError ? (
                        <p role="alert" className="text-sm text-destructive">
                            {getApiErrorMessage(entriQuery.error, 'Gagal memuat entri realisasi.')}
                        </p>
                    ) : entriBaris.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Belum ada entri realisasi untuk baris ini.
                        </p>
                    ) : (
                        <ul className="divide-y rounded-md border">
                            {entriBaris.map((entri) => (
                                <li key={entri.id} className="flex flex-wrap items-start gap-2 px-3 py-2 text-sm">
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium tabular-nums">
                                            {formatCurrency(entri.nominal)}
                                            <span className="ml-2 font-normal text-muted-foreground">
                                                {formatTanggal(entri.tanggal)}
                                            </span>
                                        </p>
                                        <p className="break-words">{entri.keterangan}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {entri.nomor_bukti ? `Bukti/SP2D: ${entri.nomor_bukti} · ` : ''}
                                            Diinput {entri.created_by_nama || 'pengguna'}
                                            {entri.created_at ? ` · ${formatWaktuInput(entri.created_at)}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex gap-1">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 px-2 text-xs"
                                            onClick={() => mulaiEdit(entri)}
                                            disabled={sedangSimpan}
                                        >
                                            <Pencil className="mr-1 h-3 w-3" /> Edit
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                                            onClick={() => {
                                                setHapusEntri(entri)
                                                setEditEntri(null)
                                                setGalat(null)
                                            }}
                                            disabled={sedangSimpan}
                                        >
                                            <Trash2 className="mr-1 h-3 w-3" /> Hapus
                                        </Button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {hapusEntri ? (
                    <div className="space-y-2 rounded-md border border-destructive/40 px-3 py-2 text-sm">
                        <p>
                            Hapus entri {formatCurrency(hapusEntri.nominal)} tanggal{' '}
                            {formatTanggal(hapusEntri.tanggal)} ({hapusEntri.keterangan})?
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={sedangSimpan}
                                onClick={() => hapusMutation.mutate(hapusEntri.id)}
                            >
                                Ya, hapus entri
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={sedangSimpan}
                                onClick={() => setHapusEntri(null)}
                            >
                                Batal
                            </Button>
                        </div>
                    </div>
                ) : (
                    <form
                        className="space-y-3"
                        onSubmit={(e) => {
                            e.preventDefault()
                            handleSimpan()
                        }}
                    >
                        <p className="text-sm font-medium">
                            {editEntri ? 'Edit entri realisasi' : 'Tambah entri realisasi'}
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <Label htmlFor="realisasi-tanggal">Tanggal</Label>
                                <Input
                                    id="realisasi-tanggal"
                                    type="date"
                                    value={tanggal}
                                    onChange={(e) => setTanggal(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="realisasi-nominal">Nominal (Rp)</Label>
                                <Input
                                    id="realisasi-nominal"
                                    inputMode="numeric"
                                    placeholder="cth. 1500000"
                                    value={nominalTeks}
                                    onChange={(e) => setNominalTeks(e.target.value.replace(/[^\d]/g, ''))}
                                    required
                                />
                                {nominal > 0 ? (
                                    <p className="text-xs text-muted-foreground">{formatCurrency(nominal)}</p>
                                ) : null}
                            </div>
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="realisasi-keterangan">Keterangan</Label>
                            <Textarea
                                id="realisasi-keterangan"
                                placeholder="cth. Makan minum rapat koordinasi 20 orang"
                                value={keterangan}
                                onChange={(e) => setKeterangan(e.target.value)}
                                required
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="realisasi-nomor-bukti">Nomor bukti/SP2D (opsional)</Label>
                            <Input
                                id="realisasi-nomor-bukti"
                                placeholder="cth. SP2D/001/2026"
                                value={nomorBukti}
                                onChange={(e) => setNomorBukti(e.target.value)}
                            />
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button type="submit" size="sm" disabled={sedangSimpan}>
                                {sedangSimpan
                                    ? 'Menyimpan...'
                                    : editEntri
                                      ? 'Simpan perubahan'
                                      : 'Tambah realisasi'}
                            </Button>
                            {editEntri ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={sedangSimpan}
                                    onClick={resetForm}
                                >
                                    Batal edit
                                </Button>
                            ) : null}
                        </div>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    )
}
