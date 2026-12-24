import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'

type Props = {
    /** Blob URL PDF hasil gabungan; null berarti dialog tertutup. */
    url: string | null
    jumlahHalaman: number
    onTutup: () => void
}

/**
 * Preview satu file PDF hasil gabungan sebelum disimpan ke berkas.
 * Blob URL dibuat dan dicabut oleh halaman pemanggil.
 */
export function PreviewGabunganDialog({ url, jumlahHalaman, onTutup }: Props) {
    return (
        <Dialog open={url !== null} onOpenChange={(open) => !open && onTutup()}>
            <DialogContent className="flex max-h-[92vh] flex-col sm:max-w-[860px]">
                <DialogHeader>
                    <DialogTitle>Preview buku kontrak</DialogTitle>
                    <DialogDescription>
                        Hasil gabungan {jumlahHalaman} halaman dalam satu file PDF. Periksa dulu sebelum disimpan ke
                        berkas pekerjaan.
                    </DialogDescription>
                </DialogHeader>
                {url ? (
                    <iframe
                        src={url}
                        title="Preview buku kontrak hasil gabungan"
                        className="h-[70vh] w-full rounded-md border bg-white"
                    />
                ) : null}
                <DialogFooter className="border-t pt-3">
                    <Button variant="outline" onClick={onTutup}>
                        Tutup
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
