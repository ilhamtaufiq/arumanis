import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/format'
import {
    formatPersen,
    LABEL_STATUS_REALISASI,
    ringkasDaftarPenunjang,
    saringUrutPenunjang,
    type ItemPenunjang,
    type StatusRealisasi,
    type UrutPenunjang,
} from '@/features/sipd-renja/lib/penunjang-realisasi'
import type { GagalRincianPenunjang } from '@/features/sipd-renja/hooks/use-daftar-penunjang'
import type { SipdRincianRow } from '@/features/sipd-renja/types'

const STATUS_BADGE_CLASS: Record<StatusRealisasi, string> = {
    belum: 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
    sebagian:
        'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
    tuntas:
        'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
}

const BATAS_TAMPIL_AWAL = 100

function StatusBadge({ item }: { item: ItemPenunjang }) {
    return (
        <Badge variant="outline" className={cn('whitespace-nowrap text-[11px]', STATUS_BADGE_CLASS[item.status])}>
            {LABEL_STATUS_REALISASI[item.status]}
        </Badge>
    )
}

function AngkaRealisasi({ item }: { item: ItemPenunjang }) {
    const lewat = item.persen !== null && item.persen > 100
    return (
        <span className={cn('tabular-nums', lewat && 'font-semibold text-destructive')}>
            {formatCurrency(item.realisasi)} ({formatPersen(item.persen)})
        </span>
    )
}

/**
 * Daftar menu Penunjang bersama klasik dan arumanis+: ringkasan atas,
 * filter pencarian/sub kegiatan/status, urutan pagu/sisa/persentase,
 * tabel di layar lebar dan kartu di layar sempit.
 */
export function PenunjangList({
    daftar,
    gagal,
    memuat,
    progres,
    galatRingkasan,
    onInputRealisasi,
    hrefRincian,
}: {
    daftar: ItemPenunjang[]
    gagal: GagalRincianPenunjang[]
    memuat: boolean
    progres: { selesai: number; total: number }
    galatRingkasan?: string | null
    onInputRealisasi: (idSubBl: number, row: SipdRincianRow) => void
    hrefRincian: (item: ItemPenunjang) => string
}) {
    const [cari, setCari] = useState('')
    const [idSubBl, setIdSubBl] = useState<number | null>(null)
    const [status, setStatus] = useState<StatusRealisasi | 'semua'>('semua')
    const [urut, setUrut] = useState<UrutPenunjang>('pagu-desc')
    const [batasTampil, setBatasTampil] = useState(BATAS_TAMPIL_AWAL)

    useEffect(() => {
        setBatasTampil(BATAS_TAMPIL_AWAL)
    }, [cari, idSubBl, status, urut])

    const ringkasan = useMemo(() => ringkasDaftarPenunjang(daftar), [daftar])
    const opsiSubKegiatan = useMemo(() => {
        const peta = new Map<number, string>()
        for (const item of daftar) {
            if (!peta.has(item.idSubBl)) {
                peta.set(
                    item.idSubBl,
                    [item.kodeSubGiat, item.namaSubGiat].filter(Boolean).join(' — ') ||
                        `Sub kegiatan ${item.idSubBl}`,
                )
            }
        }
        return [...peta.entries()].sort((a, b) => a[1].localeCompare(b[1], 'id'))
    }, [daftar])
    const terfilter = useMemo(
        () => saringUrutPenunjang(daftar, { cari, idSubBl, status, urut }),
        [daftar, cari, idSubBl, status, urut],
    )
    const tampil = terfilter.slice(0, batasTampil)
    const lewatPagu = ringkasan.persen !== null && ringkasan.persen > 100

    const aksi = (item: ItemPenunjang) => (
        <div className="flex flex-wrap gap-1">
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => onInputRealisasi(item.idSubBl, item.row)}
            >
                Input Realisasi
            </Button>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                <a href={hrefRincian(item)}>Rincian SIPD</a>
            </Button>
        </div>
    )

    return (
        <div className="penunjang-tailwind space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[
                    { label: 'Total pagu penunjang', nilai: formatCurrency(ringkasan.pagu) },
                    {
                        label: 'Total realisasi',
                        nilai: formatCurrency(ringkasan.realisasi),
                        merah: lewatPagu,
                    },
                    {
                        label: 'Sisa',
                        nilai: formatCurrency(ringkasan.sisa),
                        merah: ringkasan.sisa < 0,
                    },
                    { label: 'Persentase', nilai: formatPersen(ringkasan.persen), merah: lewatPagu },
                    { label: 'Jumlah item', nilai: String(ringkasan.jumlahItem) },
                ].map((kartu) => (
                    <div key={kartu.label} className="rounded-lg border p-3">
                        <p className="text-xs text-muted-foreground">{kartu.label}</p>
                        <p
                            className={cn(
                                'text-base font-semibold tabular-nums break-words sm:text-lg',
                                kartu.merah && 'text-destructive',
                            )}
                        >
                            {memuat && daftar.length === 0 ? '…' : kartu.nilai}
                        </p>
                    </div>
                ))}
            </div>

            {memuat ? (
                <p className="text-sm text-muted-foreground" aria-live="polite">
                    Memuat rincian sub kegiatan… {progres.selesai} dari {progres.total} sub kegiatan
                    selesai.
                </p>
            ) : null}
            {gagal.length > 0 ? (
                <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
                    Rincian {gagal.length} sub kegiatan gagal dimuat dan tidak ikut dihitung:{' '}
                    {gagal
                        .slice(0, 5)
                        .map((g) => [g.kodeSubGiat, g.namaSubGiat].filter(Boolean).join(' ') || g.idSubBl)
                        .join('; ')}
                    {gagal.length > 5 ? `; dan ${gagal.length - 5} lainnya` : ''}. Muat ulang halaman
                    untuk mencoba lagi.
                </div>
            ) : null}
            {galatRingkasan ? (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    Gagal memuat ringkasan realisasi: {galatRingkasan}
                </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
                <Input
                    value={cari}
                    onChange={(e) => setCari(e.target.value)}
                    placeholder="Cari uraian, akun, sub kegiatan..."
                    className="max-w-sm"
                    aria-label="Cari item penunjang"
                />
                <Select
                    value={idSubBl === null ? 'semua' : String(idSubBl)}
                    onValueChange={(v) => setIdSubBl(v === 'semua' ? null : Number(v))}
                >
                    <SelectTrigger
                        size="sm"
                        aria-label="Filter sub kegiatan"
                        className="w-full max-w-full sm:w-80"
                    >
                        <SelectValue placeholder="Semua sub kegiatan" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="semua">Semua sub kegiatan</SelectItem>
                        {opsiSubKegiatan.map(([id, label]) => (
                            <SelectItem key={id} value={String(id)}>
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select
                    value={status}
                    onValueChange={(v) => setStatus(v as StatusRealisasi | 'semua')}
                >
                    <SelectTrigger size="sm" aria-label="Filter status realisasi" className="w-auto">
                        <SelectValue placeholder="Semua status" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="semua">Semua status</SelectItem>
                        <SelectItem value="belum">Belum terealisasi</SelectItem>
                        <SelectItem value="sebagian">Sebagian</SelectItem>
                        <SelectItem value="tuntas">Tuntas</SelectItem>
                    </SelectContent>
                </Select>
                <Select value={urut} onValueChange={(v) => setUrut(v as UrutPenunjang)}>
                    <SelectTrigger size="sm" aria-label="Urutkan item penunjang" className="w-auto">
                        <SelectValue placeholder="Pagu terbesar" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="pagu-desc">Pagu terbesar</SelectItem>
                        <SelectItem value="sisa-desc">Sisa terbesar</SelectItem>
                        <SelectItem value="persen-asc">Persentase terkecil</SelectItem>
                        <SelectItem value="persen-desc">Persentase terbesar</SelectItem>
                        <SelectItem value="uraian">Uraian (A-Z)</SelectItem>
                    </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">
                    {terfilter.length} dari {daftar.length} item ditampilkan
                </span>
            </div>

            {terfilter.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                    {memuat
                        ? 'Memuat item penunjang...'
                        : daftar.length === 0
                          ? 'Belum ada baris rincian Penunjang pada sub kegiatan yang sudah masuk Program Kegiatan.'
                          : 'Tidak ada item yang cocok dengan pencarian/filter.'}
                </p>
            ) : (
                <>
                    <div className="hidden overflow-x-auto rounded-lg border md:block">
                        <table className="w-full min-w-[980px] text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="px-3 py-2 font-medium">Uraian</th>
                                    <th className="px-3 py-2 font-medium">Akun</th>
                                    <th className="px-3 py-2 font-medium">Sub Kegiatan</th>
                                    <th className="px-3 py-2 text-right font-medium">Pagu</th>
                                    <th className="px-3 py-2 text-right font-medium">Realisasi</th>
                                    <th className="px-3 py-2 text-right font-medium">Sisa</th>
                                    <th className="px-3 py-2 font-medium">Status</th>
                                    <th className="px-3 py-2 font-medium">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tampil.map((item) => (
                                    <tr
                                        key={`${item.idSubBl}:${item.idRinciSubBl}`}
                                        className="border-b align-top last:border-0"
                                    >
                                        <td className="max-w-[260px] px-3 py-2">
                                            <p className="break-words">{item.row.subs_bl_teks || '-'}</p>
                                            {item.row.ket_bl_teks ? (
                                                <p className="break-words text-xs text-muted-foreground">
                                                    {item.row.ket_bl_teks}
                                                </p>
                                            ) : null}
                                        </td>
                                        <td className="max-w-[200px] px-3 py-2">
                                            <p className="break-words">{item.row.nama_akun || '-'}</p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {item.row.kode_akun || ''}
                                            </p>
                                        </td>
                                        <td className="max-w-[220px] px-3 py-2">
                                            <p className="break-words">{item.namaSubGiat || '-'}</p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {item.kodeSubGiat || ''}
                                            </p>
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">
                                            {formatCurrency(item.pagu)}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            <AngkaRealisasi item={item} />
                                            {item.jumlahEntri > 0 ? (
                                                <p className="text-xs text-muted-foreground">
                                                    {item.jumlahEntri} entri
                                                </p>
                                            ) : null}
                                        </td>
                                        <td
                                            className={cn(
                                                'px-3 py-2 text-right tabular-nums',
                                                item.sisa < 0 && 'font-semibold text-destructive',
                                            )}
                                        >
                                            {formatCurrency(item.sisa)}
                                        </td>
                                        <td className="px-3 py-2">
                                            <StatusBadge item={item} />
                                        </td>
                                        <td className="px-3 py-2">{aksi(item)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="space-y-3 md:hidden">
                        {tampil.map((item) => (
                            <article
                                key={`${item.idSubBl}:${item.idRinciSubBl}`}
                                className="space-y-2 rounded-lg border p-3 text-sm"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <p className="min-w-0 flex-1 break-words font-medium">
                                        {item.row.subs_bl_teks || '-'}
                                    </p>
                                    <StatusBadge item={item} />
                                </div>
                                {item.row.ket_bl_teks ? (
                                    <p className="break-words text-xs text-muted-foreground">
                                        {item.row.ket_bl_teks}
                                    </p>
                                ) : null}
                                <p className="break-words text-xs text-muted-foreground">
                                    {item.row.nama_akun || '-'}
                                    {item.row.kode_akun ? ` · ${item.row.kode_akun}` : ''}
                                    <br />
                                    {item.namaSubGiat || '-'}
                                    {item.kodeSubGiat ? ` · ${item.kodeSubGiat}` : ''}
                                </p>
                                <dl className="grid grid-cols-3 gap-2 text-xs">
                                    <div>
                                        <dt className="text-muted-foreground">Pagu</dt>
                                        <dd className="font-semibold tabular-nums break-words">
                                            {formatCurrency(item.pagu)}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Realisasi</dt>
                                        <dd className="font-semibold">
                                            <AngkaRealisasi item={item} />
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Sisa</dt>
                                        <dd
                                            className={cn(
                                                'font-semibold tabular-nums break-words',
                                                item.sisa < 0 && 'text-destructive',
                                            )}
                                        >
                                            {formatCurrency(item.sisa)}
                                        </dd>
                                    </div>
                                </dl>
                                {aksi(item)}
                            </article>
                        ))}
                    </div>

                    {terfilter.length > tampil.length ? (
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <span>
                                Menampilkan {tampil.length} dari {terfilter.length} item hasil filter.
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setBatasTampil((b) => b + BATAS_TAMPIL_AWAL)}
                            >
                                Tampilkan {Math.min(BATAS_TAMPIL_AWAL, terfilter.length - tampil.length)} lagi
                            </Button>
                        </div>
                    ) : null}
                </>
            )}
        </div>
    )
}
