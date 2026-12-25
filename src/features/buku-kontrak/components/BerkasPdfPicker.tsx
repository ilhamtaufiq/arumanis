import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { getBerkasList } from '@/features/berkas/api'
import type { Berkas } from '@/features/berkas/types'
import { didukung, didukungMime, namaUntukKonversi } from '../lib/convert-to-pdf'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    kontrakId: number | null
    onPilih: (berkas: Berkas[]) => void
}

const namaBerkas = (b: Berkas) => b.original_name || b.file_name || `berkas_${b.id}`

/** Pilih satu atau lebih berkas dari kontrak terpilih (shared + semua anggota), untuk dimasukkan ke buku kontrak. */
export function BerkasPdfPicker({ open, onOpenChange, kontrakId, onPilih }: Props) {
    const [terpilih, setTerpilih] = useState<Set<number>>(new Set())

    const { data: berkasList = [], isLoading, isError } = useQuery({
        queryKey: ['buku-kontrak', 'berkas', `kontrak-${kontrakId}`],
        queryFn: async () => {
            // Ambil semua halaman berkas kontrak, bukan hanya halaman pertama.
            const semua: Berkas[] = []
            let page = 1
            let lastPage = 1
            do {
                const res = await getBerkasList({
                    kontrak_id: kontrakId ?? undefined,
                    page,
                    per_page: 100,
                })
                semua.push(...res.data)
                lastPage = res.meta?.last_page ?? page
                page += 1
            } while (page <= lastPage)
            return semua
        },
        enabled: open && kontrakId !== null,
    })

    // Semua format yang bisa diubah ke PDF: PDF, gambar, spreadsheet, dan dokumen.
    // Berkas yang metadatanya tidak jelas tetap ditampilkan. Jenisnya dicek dari isi saat diambil.
    const pdf = berkasList.filter((b) => {
        const nama = namaUntukKonversi(namaBerkas(b), b.mime_type, b.file_name)
        const takBertipe = !didukungMime(b.mime_type) && !nama.includes('.')
        return didukungMime(b.mime_type) || didukung(nama) || takBertipe
    })

    const toggle = (id: number) =>
        setTerpilih((s) => {
            const n = new Set(s)
            if (n.has(id)) n.delete(id)
            else n.add(id)
            return n
        })

    const tambahkan = () => {
        onPilih(pdf.filter((b) => terpilih.has(b.id)))
        setTerpilih(new Set())
        onOpenChange(false)
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[560px]">
                <DialogHeader>
                    <DialogTitle>Ambil berkas dari kontrak</DialogTitle>
                    <DialogDescription>
                        PDF, gambar, Excel, dan dokumen ditampilkan. Format selain PDF akan diubah otomatis.
                    </DialogDescription>
                </DialogHeader>

                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto py-2">
                    {kontrakId === null ? (
                        <p className="text-sm text-muted-foreground">Pilih kontrak dulu.</p>
                    ) : isLoading ? (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin" /> Memuat berkas...
                        </div>
                    ) : isError ? (
                        <p className="text-sm text-destructive">Gagal memuat berkas kontrak.</p>
                    ) : pdf.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Kontrak ini belum punya berkas yang bisa dipakai.</p>
                    ) : (
                        pdf.map((b) => (
                            <label key={b.id} className="flex cursor-pointer items-start gap-3 rounded-md border p-3">
                                <input
                                    type="checkbox"
                                    className="mt-1"
                                    checked={terpilih.has(b.id)}
                                    onChange={() => toggle(b.id)}
                                />
                                <span className="min-w-0">
                                    <span className="block break-all text-sm font-medium">{namaBerkas(b)}</span>
                                    <span className="block text-xs text-muted-foreground">{b.jenis_dokumen}</span>
                                </span>
                            </label>
                        ))
                    )}
                </div>

                <DialogFooter className="gap-2 border-t pt-3">
                    <Button variant="ghost" onClick={() => onOpenChange(false)}>
                        Batal
                    </Button>
                    <Button onClick={tambahkan} disabled={terpilih.size === 0}>
                        Tambahkan ({terpilih.size})
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
