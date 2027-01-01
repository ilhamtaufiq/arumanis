import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getDocumentTypes } from '@/features/pekerjaan/api/pekerjaan'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { ambilNomor, batalkanNomor } from '../api/penomoran'
import { jenisUntuk, perihalUntukJenis, type KodeNomorKontrak } from '../lib/nomor-surat'

type Props = {
    id: string
    label: string
    name: string
    kode: KodeNomorKontrak
    value: string
    onChange: (nomor: string) => void
    /** Tanggal dokumen (YYYY-MM-DD) dari kolom tanggal di sebelahnya. Nomor dibuat pada tanggal ini. */
    tanggal: string
    namaPenyedia?: string | null
    pekerjaanId: number | null
    /** Id kontrak bila sudah ada (mode edit); null untuk kontrak baru. */
    kontrakId: number | null
    /** Ledger reservasi nomor yang belum tersimpan ke kontrak, bila nomor diambil dari tombol ini. */
    ledgerId: number | null
    onReservasiDiambil: (ledgerId: number) => void
    /** Dipanggil sesudah reservasi berhasil dibatalkan; form membersihkan ledger_id-nya. */
    onReservasiBatal: (ledgerId: number) => void
    placeholder: string
}

/**
 * Kolom nomor dokumen kontrak dengan tombol "Buat nomor". Nomor diambil lewat penomoran
 * satu pintu sebagai reservasi ledger, sehingga tidak perlu berpindah halaman. Tombol hilang
 * setelah kolom terisi, supaya tidak ada nomor ganda. Mengosongkan kolom sesudah ambil nomor
 * membatalkan reservasinya; membatalkan form ditangani form induk.
 */
export function NomorDokumenInput({ id, label, name, kode, value, onChange, tanggal, namaPenyedia, pekerjaanId, kontrakId, ledgerId, onReservasiDiambil, onReservasiBatal, placeholder }: Props) {
    const qc = useQueryClient()
    const jenisQuery = useQuery({ queryKey: ['document-types'], queryFn: getDocumentTypes, staleTime: 5 * 60_000 })
    const pilihan = useMemo(() => jenisUntuk(jenisQuery.data ?? [], kode), [jenisQuery.data, kode])
    const [jenisId, setJenisId] = useState<string>('')
    const [membatalkan, setMembatalkan] = useState(false)
    // Hanya satu pilihan yang cocok: langsung dipakai. Lebih dari satu: pengguna memilih sendiri.
    const terpilihId = pilihan.some((j) => String(j.id) === jenisId)
        ? jenisId
        : pilihan.length === 1 ? String(pilihan[0].id) : ''
    const jenis = pilihan.find((j) => String(j.id) === terpilihId)
    // Kolom kontrak menampung SPK dan SP (Surat Perjanjian tender/seleksi).
    const labelKode = kode === 'SPK' ? 'SPK/SP' : kode

    const buat = useMutation({
        mutationFn: () => {
            const code = jenis?.code?.trim()
            if (!jenis || !code) throw new Error(`Pilih jenis surat ${labelKode} dulu.`)
            return ambilNomor({
                code,
                tanggal,
                perihal: perihalUntukJenis(kode, code, namaPenyedia),
                pekerjaan_id: pekerjaanId,
                kontrak_id: kontrakId,
                modul: 'kontrak',
            })
        },
        onSuccess: (res) => {
            onReservasiDiambil(res.ledger_id)
            onChange(res.nomor)
            void qc.invalidateQueries({ queryKey: ['penomoran'] })
            toast.success(`Nomor ${labelKode} dibuat: ${res.nomor}`)
        },
        onError: (err) => toast.error(getApiErrorMessage(err, `Gagal membuat nomor ${labelKode}`)),
    })

    const tanganiUbah = (nomor: string) => {
        onChange(nomor)
        // Kolom dikosongkan sesudah ambil nomor: reservasinya dibatalkan supaya
        // tercatat batal, bukan menggantung aktif. Bila gagal, ledger_id tetap
        // disimpan form dan pembatalan dicoba lagi saat form dibatalkan/ditutup.
        if (nomor.trim() !== '' || ledgerId === null || membatalkan) return
        const ledgerDibatalkan = ledgerId
        setMembatalkan(true)
        batalkanNomor(ledgerDibatalkan, `Nomor ${labelKode} dikosongkan di form kontrak`)
            .then(() => {
                onReservasiBatal(ledgerDibatalkan)
                void qc.invalidateQueries({ queryKey: ['penomoran'] })
            })
            .catch((err) => toast.error(getApiErrorMessage(err, `Gagal membatalkan nomor ${labelKode}`)))
            .finally(() => setMembatalkan(false))
    }

    const tanpaJenis = !jenisQuery.isPending && pilihan.length === 0
    const tanpaTanggal = tanggal.trim() === ''
    const bisaBuat = !value && !!jenis && !tanpaTanggal && !buat.isPending && !membatalkan
    const keterangan = tanpaJenis
        ? kode === 'SPK'
            ? 'Belum ada jenis surat SPK, SPK-*, SP, atau SP-* di Penomoran Surat.'
            : `Belum ada jenis surat ${kode} atau ${kode}-* di Penomoran Surat.`
        : !jenis
            ? 'Pilih jenis surat dulu.'
            : tanpaTanggal
                ? 'Isi tanggal dulu untuk membuat nomor.'
                : null

    return (
        <div className="space-y-2">
            <Label htmlFor={id} className="text-[10px] font-bold uppercase text-muted-foreground">{label}</Label>
            {!value && pilihan.length > 1 && (
                <select
                    aria-label={`Jenis surat ${label}`}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={terpilihId}
                    onChange={(e) => setJenisId(e.target.value)}
                >
                    <option value="">Pilih jenis surat…</option>
                    {pilihan.map((j) => (
                        <option key={j.id} value={String(j.id)}>
                            {j.code}
                            {j.name ? ` — ${j.name}` : ''}
                        </option>
                    ))}
                </select>
            )}
            <div className="flex gap-2">
                <Input id={id} name={name} value={value} onChange={(e) => tanganiUbah(e.target.value)} placeholder={placeholder} className="flex-1" />
                {!value && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        disabled={!bisaBuat}
                        onClick={() => buat.mutate()}
                        title={keterangan ?? `Ambil nomor ${labelKode} berikutnya lewat penomoran satu pintu`}
                    >
                        {buat.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wand2 className="mr-1.5 h-4 w-4" />}
                        Buat nomor
                    </Button>
                )}
            </div>
            {!value && keterangan && <p className="text-xs text-muted-foreground">{keterangan}</p>}
        </div>
    )
}
