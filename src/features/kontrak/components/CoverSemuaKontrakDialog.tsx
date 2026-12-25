import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { berkasKeys } from '@/features/berkas/hooks/useBerkas'
import { generateCoverSemuaKontrak } from '../api/kontrak'
import { pesanCoverSemua, type CoverSemuaRingkasan } from '../lib/cover-kontrak'
import { getKontrakApiErrorMessage } from '../lib/kontrak-list-utils'

type Fase = 'konfirmasi' | 'proses' | 'hasil'

/**
 * Dialog generate cover semua kontrak TA aktif: konfirmasi scope, proses
 * (dialog tidak bisa ditutup dan tombol tidak bisa diklik ganda), lalu
 * ringkasan hasil beserta daftar kontrak yang gagal/sebagian.
 */
export function CoverSemuaKontrakDialog({
    open,
    onOpenChange,
    tahun,
}: {
    open: boolean
    onOpenChange: (open: boolean) => void
    tahun?: string
}) {
    const queryClient = useQueryClient()
    const [fase, setFase] = useState<Fase>('konfirmasi')
    const [hasil, setHasil] = useState<CoverSemuaRingkasan | null>(null)

    const tutup = (next: boolean) => {
        if (fase === 'proses') return
        if (!next) {
            setFase('konfirmasi')
            setHasil(null)
        }
        onOpenChange(next)
    }

    const jalankan = async () => {
        setFase('proses')
        try {
            const ringkasan = await generateCoverSemuaKontrak(tahun)
            setHasil(ringkasan)
            setFase('hasil')
            const pesan = pesanCoverSemua(ringkasan)
            if (pesan.jenis === 'sukses') toast.success(pesan.pesan)
            else toast.warning(pesan.pesan)
            await queryClient.invalidateQueries({ queryKey: berkasKeys.all })
        } catch (err: unknown) {
            console.error('Generate cover semua kontrak gagal:', err)
            toast.error(getKontrakApiErrorMessage(err, 'Gagal generate cover semua kontrak'))
            setFase('konfirmasi')
        }
    }

    return (
        <Dialog open={open} onOpenChange={tutup}>
            <DialogContent showCloseButton={fase !== 'proses'} className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Generate Cover Semua Kontrak</DialogTitle>
                    <DialogDescription>
                        {fase === 'hasil'
                            ? 'Ringkasan hasil generate cover semua kontrak.'
                            : `Semua kontrak tahun anggaran ${tahun ?? 'aktif'} diproses tanpa perlu dicentang.`}
                    </DialogDescription>
                </DialogHeader>

                {fase !== 'hasil' ? (
                    <div className="space-y-2 text-sm text-muted-foreground">
                        <p>
                            Cover setiap kontrak dibuat lalu disimpan sebagai satu berkas{' '}
                            <span className="font-medium text-foreground">Cover Kontrak</span>{' '}
                            bersama untuk kontrak tersebut, tampil di halaman kontrak dan di
                            berkas tiap pekerjaan anggotanya. Cover kontrak konsolidasi menyebut
                            semua paket anggotanya.
                        </p>
                        <p>
                            Bila berkas cover sudah ada, isinya ditimpa dengan yang terbaru, tidak
                            menjadi dobel. Kontrak tanpa pekerjaan dilewati.
                        </p>
                        <p>
                            Proses berjalan di server untuk semua kontrak TA {tahun ?? 'aktif'} dan
                            bisa memakan waktu beberapa saat. Jangan tutup halaman ini sampai
                            selesai.
                        </p>
                    </div>
                ) : hasil ? (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                            <div className="rounded-md border p-3">
                                <p className="text-muted-foreground">Total kontrak</p>
                                <p className="text-lg font-semibold">{hasil.total_kontrak}</p>
                            </div>
                            <div className="rounded-md border p-3">
                                <p className="text-muted-foreground">Berhasil</p>
                                <p className="text-lg font-semibold">{hasil.berhasil}</p>
                            </div>
                            <div className="rounded-md border p-3">
                                <p className="text-muted-foreground">Pekerjaan ter-cover</p>
                                <p className="text-lg font-semibold">
                                    {hasil.total_pekerjaan_tersimpan}
                                </p>
                            </div>
                            <div className="rounded-md border p-3">
                                <p className="text-muted-foreground">Hanya sebagian</p>
                                <p className="text-lg font-semibold">{hasil.sebagian}</p>
                            </div>
                            <div className="rounded-md border p-3">
                                <p className="text-muted-foreground">Gagal</p>
                                <p className="text-lg font-semibold">{hasil.gagal}</p>
                            </div>
                            <div className="rounded-md border p-3">
                                <p className="text-muted-foreground">Tanpa pekerjaan</p>
                                <p className="text-lg font-semibold">
                                    {hasil.dilewati_tanpa_pekerjaan}
                                </p>
                            </div>
                        </div>

                        {hasil.errors.length > 0 ? (
                            <div className="space-y-2">
                                <p className="flex items-center gap-2 text-sm font-medium">
                                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                                    Kontrak yang gagal atau hanya sebagian
                                </p>
                                <ul className="max-h-48 space-y-2 overflow-y-auto rounded-md border p-3 text-sm">
                                    {hasil.errors.map((e, i) => (
                                        <li key={`${e.nama}-${i}`}>
                                            <span className="font-medium">{e.nama}</span>
                                            <span className="block text-muted-foreground">
                                                {e.pesan}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                {hasil.errors_dipotong > 0 && (
                                    <p className="text-xs text-muted-foreground">
                                        Dan {hasil.errors_dipotong} error lain tidak ditampilkan.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                Semua kontrak yang mempunyai pekerjaan berhasil disimpan cover-nya.
                            </p>
                        )}
                    </div>
                ) : null}

                <DialogFooter>
                    {fase === 'hasil' ? (
                        <Button onClick={() => tutup(false)}>Tutup</Button>
                    ) : (
                        <>
                            <Button
                                variant="outline"
                                disabled={fase === 'proses'}
                                onClick={() => tutup(false)}
                            >
                                Batal
                            </Button>
                            <Button disabled={fase === 'proses'} onClick={() => void jalankan()}>
                                {fase === 'proses' ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Memproses semua kontrak...
                                    </>
                                ) : (
                                    'Generate Semua'
                                )}
                            </Button>
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
