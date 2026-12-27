import { useMemo, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { getTags } from '@/features/pekerjaan/api/tags'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { cn } from '@/lib/utils'
import { Inbox, Tag as TagIcon } from 'lucide-react'
import { getDashboardStats } from '../api/dashboard'
import { useV2Stats } from '../hooks/use-v2-stats'
import { formatNumber } from '../lib/format'
import {
    badgeSelisih,
    chipSubKegiatan,
    formatPersenId,
    formatRupiahRingkas,
    hitungSerapan,
    ringkasanRealisasi,
    selisihFisikSerapan,
    urutkanRealisasi,
    type UrutanRealisasi,
} from '../lib/sub-kegiatan-realisasi'
import type { SubKegiatanStat } from '../types'

/** Panel ini memakai font bawaan sistem, bukan font khusus aplikasi. */
const PANEL_FONT_STYLE: CSSProperties = {
    fontFamily:
        'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
}

const URUTAN_OPTIONS: { value: UrutanRealisasi; label: string }[] = [
    { value: 'perhatian', label: 'Perhatian' },
    { value: 'serapan', label: 'Serapan' },
    { value: 'basis', label: 'Nilai kontrak' },
]

const BADGE_TONES = {
    red: 'bg-red-500/10 text-red-600 dark:text-red-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
} as const

function clampPersen(value: number): number {
    return Math.min(100, Math.max(0, value))
}

function BarisBar({
    label,
    percentLabel,
    percent,
    indicatorClassName,
    ariaLabel,
    percentClassName,
}: {
    label: string
    percentLabel: string
    percent: number | null
    indicatorClassName: string
    ariaLabel: string
    percentClassName?: string
}) {
    return (
        <div>
            <div className='mb-1 flex items-center justify-between gap-2 text-[11px]'>
                <span className='leading-none text-muted-foreground'>{label}</span>
                <span className={cn('leading-none font-medium tabular-nums', percentClassName)}>{percentLabel}</span>
            </div>
            {percent !== null ? (
                <Progress
                    value={clampPersen(percent)}
                    className={cn('h-2', indicatorClassName)}
                    aria-label={ariaLabel}
                />
            ) : (
                <div className='h-2 rounded-full bg-muted' aria-hidden />
            )}
        </div>
    )
}

function KartuSubKegiatan({ item }: { item: SubKegiatanStat }) {
    const serapan = hitungSerapan(item)
    const melebihi = serapan.percent !== null && serapan.percent > 100
    const gap = selisihFisikSerapan(item, serapan)
    const badge = badgeSelisih(item, serapan)
    const chip = chipSubKegiatan(item.name)
    const basisLabel = serapan.basis === 'pagu' ? 'pagu' : 'kontrak'
    const sisa = serapan.basisValue - item.sp2dTotal

    return (
        <section
            className={cn(
                'flex h-full min-w-0 flex-col rounded-xl border bg-card p-4',
                gap !== null && gap >= 10 && 'border-amber-500/70',
            )}
        >
            <div className='mb-2 flex items-center justify-between gap-2'>
                {chip ? (
                    <span className='rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-orange-600 dark:text-orange-400'>
                        {chip}
                    </span>
                ) : (
                    <span aria-hidden />
                )}
                <p className='shrink-0 text-[11px] text-muted-foreground tabular-nums'>
                    {formatNumber(item.count)} paket berkontrak
                    {item.batal > 0 && (
                        <>
                            {' · '}
                            <span className='font-semibold text-red-600 dark:text-red-400'>
                                {formatNumber(item.batal)} batal
                            </span>
                        </>
                    )}
                </p>
            </div>

            <h3 className='line-clamp-2 min-h-10 text-sm leading-snug font-semibold' title={item.name}>
                {item.name}
            </h3>

            <div className='mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5'>
                <span className='text-2xl leading-none font-bold tracking-tight tabular-nums'>
                    {formatRupiahRingkas(item.sp2dTotal)}
                </span>
                <span className='text-[11px] text-muted-foreground tabular-nums'>
                    {serapan.basis !== null
                        ? `SP2D dari ${basisLabel} ${formatRupiahRingkas(serapan.basisValue)}`
                        : 'SP2D · belum ada kontrak/pagu'}
                </span>
            </div>
            <p
                className={cn(
                    'mt-1 mb-3 text-[11px] tabular-nums',
                    melebihi ? 'font-medium text-amber-600 dark:text-amber-400' : 'text-muted-foreground',
                )}
            >
                {serapan.basis === null
                    ? 'Basis serapan belum tersedia'
                    : sisa >= 0
                      ? `Sisa belum terserap ${formatRupiahRingkas(sisa)}`
                      : `Melebihi ${basisLabel} ${formatRupiahRingkas(Math.abs(sisa))}`}
            </p>

            <div className='flex flex-col gap-3'>
                <BarisBar
                    label={serapan.basis === 'pagu' ? 'Serapan terhadap pagu' : 'Serapan SP2D'}
                    percentLabel={serapan.percent === null ? 'Belum ada basis' : formatPersenId(serapan.percent)}
                    percent={serapan.percent}
                    indicatorClassName='[&_[data-slot=progress-indicator]]:bg-blue-500'
                    ariaLabel={`Serapan ${item.name}`}
                    percentClassName={melebihi ? 'text-amber-600 dark:text-amber-400' : undefined}
                />
                {item.hasProgress ? (
                    <BarisBar
                        label='Progres fisik (estimasi)'
                        percentLabel={formatPersenId(item.progress)}
                        percent={item.progress}
                        indicatorClassName='[&_[data-slot=progress-indicator]]:bg-emerald-500'
                        ariaLabel={`Progres fisik ${item.name}`}
                    />
                ) : null}
            </div>

            <div className='mt-auto flex flex-wrap items-center gap-1.5 pt-4'>
                {badge ? (
                    <span
                        className={cn(
                            'inline-flex rounded-full px-2 py-1 text-[11px] leading-none font-semibold',
                            BADGE_TONES[badge.tone],
                        )}
                    >
                        {badge.label}
                    </span>
                ) : (
                    <span className='text-[11px] text-muted-foreground'>
                        {item.hasProgress ? 'Selisih fisik belum dapat dihitung' : 'Progres fisik belum tersedia'}
                    </span>
                )}
                {item.belumBerkontrak > 0 && (
                    <Badge variant='outline' className='px-1.5 py-0 text-[10px] tabular-nums'>
                        {formatNumber(item.belumBerkontrak)} belum berkontrak
                    </Badge>
                )}
            </div>
        </section>
    )
}

/**
 * Realisasi per sub kegiatan — ringkasan + kartu SP2D vs basis (kontrak/pagu)
 * + progres fisik estimasi dan selisihnya bila tersedia.
 *
 * Tanpa filter: memakai `items` dari dashboard utama. Dengan filter tag: mengambil
 * ulang `/dashboard/stats?tag_id=…` sehingga angkanya memakai logika backend yang sama.
 * Ringkasan dan urutan dihitung dari item yang sedang tampil (sesudah filter).
 */
export function SubKegiatanRealisasi({
    items,
    isLoading,
    totalBatal,
}: {
    items: SubKegiatanStat[]
    isLoading: boolean
    /** Total paket batal dari respons stats, agar batal di luar kartu tampil tetap terhitung. */
    totalBatal?: number
}) {
    const { tahunAnggaran } = useAppSettingsValues()
    const { canViewStats } = useV2Stats()
    const [tagFilter, setTagFilter] = useState<string>('all')
    const [urutan, setUrutan] = useState<UrutanRealisasi>('perhatian')
    const tagId = tagFilter === 'all' ? null : Number(tagFilter)

    const { data: tagsResponse } = useQuery({
        queryKey: ['tags-options'],
        queryFn: () => getTags(),
        staleTime: 5 * 60_000,
    })
    const tags = tagsResponse?.data ?? []
    const selectedTagName = tags.find((t) => t.id === tagId)?.name

    const {
        data: taggedStats,
        isLoading: isTaggedLoading,
        isError: isTaggedError,
    } = useQuery({
        queryKey: ['dashboard-stats', tahunAnggaran, 'tag', tagId],
        queryFn: () => getDashboardStats(tahunAnggaran, tagId ?? undefined),
        enabled: tagId !== null && canViewStats,
        staleTime: 60_000,
    })

    const rows = useMemo(
        () => (tagId === null ? items : (taggedStats?.subKegiatanStats ?? [])),
        [tagId, items, taggedStats],
    )
    const loadingState = tagId === null ? isLoading : isTaggedLoading
    const ringkasan = useMemo(
        () => ringkasanRealisasi(rows, tagId === null ? totalBatal : taggedStats?.pekerjaanBatal),
        [rows, tagId, totalBatal, taggedStats],
    )
    const sortedRows = useMemo(() => urutkanRealisasi(rows, urutan), [rows, urutan])

    const renderHeader = () => (
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <div className='min-w-0'>
                <CardTitle className='font-normal'>Realisasi per Sub Kegiatan</CardTitle>
                <CardDescription>
                    Realisasi SP2D dan serapan terhadap kontrak (atau pagu bila belum berkontrak). Diurutkan dari
                    selisih fisik terhadap SP2D terbesar.
                </CardDescription>
            </div>
            <div className='flex shrink-0 items-center gap-2'>
                <TagIcon className='h-4 w-4 text-muted-foreground' aria-hidden />
                <Select value={tagFilter} onValueChange={setTagFilter}>
                    <SelectTrigger className='h-8 w-[150px] text-xs' aria-label='Filter tag'>
                        <SelectValue placeholder='Filter Tag' />
                    </SelectTrigger>
                    <SelectContent align='end'>
                        <SelectItem value='all'>Semua</SelectItem>
                        {tags.map((tag) => (
                            <SelectItem key={tag.id} value={String(tag.id)}>
                                {tag.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </CardHeader>
    )

    if (loadingState) {
        return (
            <Card style={PANEL_FONT_STYLE}>
                {renderHeader()}
                <CardContent className='grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3'>
                    {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className='flex flex-col gap-2'>
                            <Skeleton className='h-4 w-40' />
                            <Skeleton className='h-6 w-28' />
                            <Skeleton className='h-2 w-full' />
                        </div>
                    ))}
                </CardContent>
            </Card>
        )
    }

    if (tagId !== null && isTaggedError) {
        return (
            <Card style={PANEL_FONT_STYLE}>
                {renderHeader()}
                <CardContent className='pt-6'>
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant='icon'>
                                <Inbox />
                            </EmptyMedia>
                            <EmptyTitle>Gagal memuat data tag</EmptyTitle>
                            <EmptyDescription>Coba pilih ulang tag atau muat ulang halaman.</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                </CardContent>
            </Card>
        )
    }

    if (rows.length === 0) {
        return (
            <Card style={PANEL_FONT_STYLE}>
                {renderHeader()}
                <CardContent className='pt-6'>
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant='icon'>
                                <Inbox />
                            </EmptyMedia>
                            <EmptyTitle>Belum ada data sub kegiatan</EmptyTitle>
                            <EmptyDescription>
                                {selectedTagName
                                    ? `Belum ada paket pekerjaan dengan tag "${selectedTagName}" pada tahun anggaran ini.`
                                    : 'Belum ada paket aktif pada tahun anggaran ini.'}
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                </CardContent>
            </Card>
        )
    }

    const stats = [
        {
            label: 'Total SP2D',
            value: formatRupiahRingkas(ringkasan.totalSp2d),
            sub:
                ringkasan.basisLabel !== null
                    ? `dari ${ringkasan.basisLabel} ${formatRupiahRingkas(ringkasan.totalBasis)}`
                    : 'belum ada kontrak/pagu',
        },
        {
            label: 'Serapan keseluruhan',
            value: ringkasan.serapanPercent === null ? '—' : formatPersenId(ringkasan.serapanPercent),
            sub:
                ringkasan.basisLabel === null
                    ? 'basis belum tersedia'
                    : ringkasan.sisa >= 0
                      ? `sisa ${formatRupiahRingkas(ringkasan.sisa)}`
                      : `melebihi basis ${formatRupiahRingkas(Math.abs(ringkasan.sisa))}`,
        },
        {
            label: 'Paket berkontrak',
            value: formatNumber(ringkasan.totalPaket),
            sub: `${formatNumber(ringkasan.jumlahSubKegiatan)} sub kegiatan`,
        },
        {
            label: 'Paket batal',
            value: formatNumber(ringkasan.totalBatal),
            sub: `di luar ${formatNumber(ringkasan.totalPaket)} paket aktif berkontrak`,
        },
    ]

    return (
        <Card style={PANEL_FONT_STYLE}>
            {renderHeader()}

            <CardContent className='flex flex-col gap-4'>
                <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
                    {stats.map((stat) => (
                        <div key={stat.label} className='min-w-0 rounded-xl border bg-card px-3 py-2.5'>
                            <p className='text-[10px] font-semibold tracking-wider text-muted-foreground uppercase'>
                                {stat.label}
                            </p>
                            <p className='mt-0.5 truncate text-lg leading-tight font-bold tracking-tight tabular-nums'>
                                {stat.value}
                            </p>
                            <p className='truncate text-[11px] text-muted-foreground tabular-nums'>{stat.sub}</p>
                        </div>
                    ))}
                </div>

                <div className='flex flex-wrap items-center justify-between gap-2'>
                    <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground'>
                        <span className='inline-flex items-center gap-1.5'>
                            <span className='h-2.5 w-2.5 rounded-[3px] bg-blue-500' aria-hidden />
                            Serapan SP2D
                        </span>
                        <span className='inline-flex items-center gap-1.5'>
                            <span className='h-2.5 w-2.5 rounded-[3px] bg-emerald-500' aria-hidden />
                            Progres fisik (estimasi)
                        </span>
                    </div>
                    <div
                        className='inline-flex rounded-lg border bg-muted/50 p-0.5'
                        role='group'
                        aria-label='Urutkan sub kegiatan'
                    >
                        {URUTAN_OPTIONS.map((option) => (
                            <button
                                key={option.value}
                                type='button'
                                aria-pressed={urutan === option.value}
                                onClick={() => setUrutan(option.value)}
                                className={cn(
                                    'rounded-md px-2.5 py-1.5 text-[11px] leading-none font-semibold whitespace-nowrap transition-colors',
                                    urutan === option.value
                                        ? 'bg-background text-foreground shadow-sm'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className='grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3'>
                    {sortedRows.map((item) => (
                        <KartuSubKegiatan key={item.name} item={item} />
                    ))}
                </div>
            </CardContent>
        </Card>
    )
}
