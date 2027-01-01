import { Loader2, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import {
    formatUkuran,
    pisahPeringatanBerkas,
    teksHalamanDideskew,
    type PeringatanBerkas,
} from '../lib/server-preview'

type Props = {
    /** Blob URL PDF hasil gabungan; null berarti dialog tertutup. */
    url: string | null
    jumlahHalaman: number
    /** Ukuran hasil gabungan (jalur server); ditampilkan bila ada. */
    ukuran?: number
    /** Peringatan per berkas dari server, bila ada. */
    warnings?: PeringatanBerkas[]
    /** Halaman scan yang diluruskan (deskew); ditampilkan bila lebih dari 0. */
    halamanDideskew?: number
    /** Simpan langsung dari preview ini (jalur server bertoken). */
    onSimpan?: () => void
    menyimpan?: boolean
    onTutup: () => void
}

/**
 * Preview satu file PDF hasil gabungan sebelum disimpan ke berkas.
 * Blob URL dibuat dan dicabut oleh halaman pemanggil. Pada jalur server,
 * file yang di-preview persis yang tersimpan saat tombol simpan ditekan,
 * dan peringatan per berkas ditampilkan terpisah: yang tidak ikut
 * tergabung dan yang tetap tergabung apa adanya (deskew dilewati).
 */
export function PreviewGabunganDialog({
    url,
    jumlahHalaman,
    ukuran,
    warnings,
    halamanDideskew,
    onSimpan,
    menyimpan,
    onTutup,
}: Props) {
    const { gagal, tetapTergabung } = pisahPeringatanBerkas(warnings)
    return (
        <Dialog open={url !== null} onOpenChange={(open) => !open && onTutup()}>
            <DialogContent className="flex max-h-[92vh] flex-col sm:max-w-[860px]">
                <DialogHeader>
                    <DialogTitle>Preview buku kontrak</DialogTitle>
                    <DialogDescription>
                        Hasil gabungan {jumlahHalaman} halaman
                        {ukuran !== undefined ? ` (${formatUkuran(ukuran)})` : ''} dalam satu file
                        PDF.
                        {teksHalamanDideskew(halamanDideskew)
                            ? ` ${teksHalamanDideskew(halamanDideskew)}`
                            : ''}{' '}
                        Periksa dulu sebelum disimpan ke berkas pekerjaan.
                    </DialogDescription>
                </DialogHeader>
                {gagal.length > 0 || tetapTergabung.length > 0 ? (
                    <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                        {gagal.length > 0 ? (
                            <>
                                <p className="font-medium">
                                    {gagal.length} berkas tidak ikut tergabung:
                                </p>
                                <DaftarPeringatan daftar={gagal} />
                                <p className="mt-1">
                                    Periksa hasilnya; bila berkas itu wajib ada, tutup preview ini
                                    dan perbaiki dulu berkasnya.
                                </p>
                            </>
                        ) : null}
                        {tetapTergabung.length > 0 ? (
                            <>
                                <p className={`font-medium ${gagal.length > 0 ? 'mt-2' : ''}`}>
                                    {tetapTergabung.length} berkas tetap tergabung apa adanya
                                    (deskew dilewati):
                                </p>
                                <DaftarPeringatan daftar={tetapTergabung} />
                            </>
                        ) : null}
                    </div>
                ) : null}
                {url ? (
                    <iframe
                        src={url}
                        title="Preview buku kontrak hasil gabungan"
                        className="h-[70vh] w-full rounded-md border bg-white"
                    />
                ) : null}
                <DialogFooter className="border-t pt-3">
                    <Button variant="outline" onClick={onTutup} disabled={menyimpan}>
                        Tutup
                    </Button>
                    {onSimpan ? (
                        <Button onClick={onSimpan} disabled={menyimpan} className="gap-2">
                            {menyimpan ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <Save className="h-4 w-4" />
                            )}
                            Simpan ke berkas pekerjaan
                        </Button>
                    ) : null}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

function DaftarPeringatan({ daftar }: { daftar: PeringatanBerkas[] }) {
    return (
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {daftar.map((w, i) => (
                <li key={`${w.berkas_id}-${i}`} className="break-all">
                    {w.nama}: {w.alasan}
                </li>
            ))}
        </ul>
    )
}
