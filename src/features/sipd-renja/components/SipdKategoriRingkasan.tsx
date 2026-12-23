import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/format'
import {
    KATEGORI_BADGE_CLASS,
    ringkasKategori,
} from '@/features/sipd-renja/lib/rincian-view'
import {
    formatPersen,
    type RingkasanPenunjang,
} from '@/features/sipd-renja/lib/penunjang-realisasi'
import type { SipdRincianRow } from '@/features/sipd-renja/types'

/**
 * Breakdown Fisik/Konsultan/Penunjang seluruh rincian sub kegiatan plus
 * ringkasan realisasi penunjangnya. Dipakai halaman rincian klasik dan plus.
 */
export function SipdKategoriRingkasan({
    rows,
    penunjang,
    galatRealisasi,
}: {
    rows: SipdRincianRow[]
    penunjang: RingkasanPenunjang
    /** Pesan gagal memuat realisasi, ditampilkan apa adanya bila ada. */
    galatRealisasi?: string | null
}) {
    const breakdown = ringkasKategori(rows)
    const lewatPagu = penunjang.persen !== null && penunjang.persen > 100
    return (
        <div className="penunjang-tailwind space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
                {breakdown.map((item) => (
                    <div key={item.kategori} className="rounded-lg border p-3">
                        <Badge variant="outline" className={cn('text-[11px]', KATEGORI_BADGE_CLASS[item.kategori])}>
                            {item.kategori}
                        </Badge>
                        <p className="mt-2 text-base font-semibold tabular-nums break-words">
                            {formatCurrency(item.total)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {item.jumlahBaris} baris · {formatPersen(item.persen)} dari total rincian
                        </p>
                    </div>
                ))}
            </div>
            <div className="rounded-lg border p-3">
                <p className="text-sm font-medium">
                    Realisasi Penunjang
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {penunjang.jumlahItem} item penunjang, diinput manual per baris
                    </span>
                </p>
                {galatRealisasi ? (
                    <p role="alert" className="mt-1 text-sm text-destructive">
                        Gagal memuat realisasi penunjang: {galatRealisasi}
                    </p>
                ) : (
                    <div className="mt-2 grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
                        <div>
                            <p className="text-xs text-muted-foreground">Pagu penunjang</p>
                            <p className="font-semibold tabular-nums break-words">{formatCurrency(penunjang.pagu)}</p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground">Total realisasi</p>
                            <p className={cn('font-semibold tabular-nums break-words', lewatPagu && 'text-destructive')}>
                                {formatCurrency(penunjang.realisasi)}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground">Sisa</p>
                            <p className={cn('font-semibold tabular-nums break-words', penunjang.sisa < 0 && 'text-destructive')}>
                                {formatCurrency(penunjang.sisa)}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground">Persentase</p>
                            <p className={cn('font-semibold tabular-nums', lewatPagu && 'text-destructive')}>
                                {formatPersen(penunjang.persen)}
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
