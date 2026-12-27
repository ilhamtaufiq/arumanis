import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { saranKomponenBaku } from '../lib/kemiripan-komponen'

interface Props {
    /** Nama komponen yang sedang terisi di form. */
    nilai: string
    /** Daftar komponen baku bidang paket. */
    daftarBaku: string[]
    onPakaiBaku: (namaBaku: string) => void
}

/**
 * Saran nama baku bila komponen manual mirip nama baku (salah ketik atau
 * beda kapital). Tidak memblokir: pengguna boleh tetap menyimpan nama
 * manualnya, tombol hanya menawarkan nama bakunya.
 */
export function PeringatanKomponenMirip({ nilai, daftarBaku, onPakaiBaku }: Props) {
    const saran = saranKomponenBaku(nilai, daftarBaku)
    if (!saran) return null

    return (
        <div
            role="note"
            className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
            <span className="flex items-center gap-2">
                <TriangleAlert className="h-4 w-4 shrink-0" />
                Nama ini mirip komponen baku &ldquo;{saran}&rdquo;. Pakai nama baku agar rekap tidak terpecah?
            </span>
            <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-amber-400 bg-transparent hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900/40"
                onClick={() => onPakaiBaku(saran)}
            >
                Pakai &ldquo;{saran}&rdquo;
            </Button>
        </div>
    )
}
