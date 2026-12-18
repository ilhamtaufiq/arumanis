import {
    Download,
    Eye,
    LayoutGrid,
    MessageSquare,
    PenLine,
    RefreshCw,
    Search,
    TableProperties,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { KanbanBoardStats, KanbanSourceFilter } from '../lib/kanban-board'

export type KanbanViewMode = 'board' | 'table'

type KanbanToolbarProps = {
    stats: KanbanBoardStats
    canManage: boolean
    isRefreshing?: boolean
    search: string
    sourceFilter: KanbanSourceFilter
    hasActiveFilter: boolean
    filteredTotal: number
    viewMode: KanbanViewMode
    onSearchChange: (value: string) => void
    onSourceFilterChange: (value: KanbanSourceFilter) => void
    onViewModeChange: (mode: KanbanViewMode) => void
    onImport: () => void
    onRefresh: () => void
}

const sourceFilters: { value: KanbanSourceFilter; label: string; icon: typeof LayoutGrid }[] = [
    { value: 'all', label: 'Semua', icon: LayoutGrid },
    { value: 'manual', label: 'Manual', icon: PenLine },
    { value: 'tiket', label: 'Dari Tiket', icon: MessageSquare },
]

/**
 * Toolbar kanban satu baris di desktop, membungkus jadi dua baris di ponsel:
 * baris pertama pencarian + toggle tampilan + segarkan + impor, baris kedua
 * filter sumber (bisa digeser) + jumlah kartu. Judul dan statistik per kolom
 * tidak ditampilkan karena sudah ada di breadcrumb dan header tiap kolom.
 */
export function KanbanToolbar({
    stats,
    canManage,
    isRefreshing,
    search,
    sourceFilter,
    hasActiveFilter,
    filteredTotal,
    viewMode,
    onSearchChange,
    onSourceFilterChange,
    onViewModeChange,
    onImport,
    onRefresh,
}: KanbanToolbarProps) {
    return (
        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
            <div className="relative order-1 min-w-[110px] flex-1 lg:min-w-[160px] lg:max-w-xs xl:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Cari kartu, pekerjaan..."
                    aria-label="Cari kartu, pekerjaan"
                    className="bg-background pl-9"
                />
            </div>

            <div className="order-5 flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] lg:order-2 lg:flex-none lg:overflow-visible lg:pb-0 [&::-webkit-scrollbar]:hidden">
                {sourceFilters.map((filter) => {
                    const Icon = filter.icon
                    const active = sourceFilter === filter.value
                    const count =
                        filter.value === 'all'
                            ? stats.total
                            : filter.value === 'manual'
                              ? stats.manual
                              : stats.fromTiket

                    return (
                        <Button
                            key={filter.value}
                            type="button"
                            size="sm"
                            variant={active ? 'default' : 'outline'}
                            className={cn('h-9 shrink-0 px-2.5', !active && 'bg-background/80')}
                            aria-pressed={active}
                            onClick={() => onSourceFilterChange(filter.value)}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            {filter.label}
                            <span className="tabular-nums text-[11px] opacity-80">({count})</span>
                        </Button>
                    )
                })}
            </div>

            <div className="order-6 flex shrink-0 items-center gap-2 lg:order-3 lg:ml-auto">
                <p className="whitespace-nowrap text-xs text-muted-foreground sm:text-sm" aria-live="polite">
                    {hasActiveFilter ? (
                        <>
                            <span className="hidden sm:inline">Menampilkan </span>
                            <span className="font-medium tabular-nums text-foreground">{filteredTotal}</span>
                            {' dari '}
                            <span className="font-medium tabular-nums text-foreground">{stats.total}</span>
                            {' kartu'}
                        </>
                    ) : (
                        <>
                            <span className="font-medium tabular-nums text-foreground">{stats.total}</span>
                            {' kartu'}
                        </>
                    )}
                </p>
                {!canManage && (
                    <Badge variant="secondary" className="gap-1">
                        <Eye className="h-3 w-3" />
                        Mode lihat
                    </Badge>
                )}
            </div>

            <div className="order-2 flex shrink-0 items-center gap-1 rounded-lg border bg-card p-1 lg:order-4">
                <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'board' ? 'default' : 'ghost'}
                    className="h-7 gap-1.5 px-2 text-xs sm:px-2.5"
                    onClick={() => onViewModeChange('board')}
                    aria-pressed={viewMode === 'board'}
                    aria-label="Tampilan board"
                    title="Board"
                >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Board</span>
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'table' ? 'default' : 'ghost'}
                    className="h-7 gap-1.5 px-2 text-xs sm:px-2.5"
                    onClick={() => onViewModeChange('table')}
                    aria-pressed={viewMode === 'table'}
                    aria-label="Tampilan tabel"
                    title="Tabel"
                >
                    <TableProperties className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Tabel</span>
                </Button>
            </div>

            <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="order-3 shrink-0 bg-background/80 lg:order-5"
                aria-label="Segarkan"
                title="Segarkan"
            >
                <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
            </Button>

            {canManage && (
                <Button type="button" onClick={onImport} className="order-4 shrink-0 px-2.5 shadow-sm sm:px-3 lg:order-6">
                    <Download className="h-4 w-4" />
                    <span className="sm:hidden">Impor</span>
                    <span className="hidden sm:inline">Impor Tiket</span>
                </Button>
            )}
        </div>
    )
}
