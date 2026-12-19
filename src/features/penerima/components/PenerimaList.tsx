import { useState, useEffect } from 'react';
import { Link } from '@tanstack/react-router';
import type { Pekerjaan } from '@/features/pekerjaan/types';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    SearchIcon,
    RefreshCw,
    Users,
    User,
    UserRound,
    HeartHandshake,
    Home,
    MapPin,
    ExternalLink,
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    Lock,
    LockOpen,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { useAppSettingsValues } from '@/hooks/use-app-settings';
import { getDesaName, getKecamatanName } from '@/lib/wilayah-fields';
import { TableSkeleton } from '@/components/shared/TableSkeleton';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
    PaginationEllipsis,
} from '@/components/ui/pagination';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { DashboardStatCard } from '@/features/dashboard/components/DashboardStatCard';
import { usePekerjaanList } from '@/features/pekerjaan/hooks/usePekerjaan';
import { usePenerimaList, usePenerimaSummary } from '../hooks/usePenerima';
import { PinDialog } from './PinDialog';
import { useQueryClient } from '@tanstack/react-query';

function formatNumber(value: number | null | undefined): string {
    return Number(value ?? 0).toLocaleString('id-ID');
}

function isSessionUnlocked(): boolean {
    return typeof sessionStorage !== 'undefined' && !!sessionStorage.getItem('penerima_session_pin');
}

export default function PenerimaList() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [sortBy, setSortBy] = useState<string>('created_at');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
    const [selectedPekerjaan, setSelectedPekerjaan] = useState<Pekerjaan | null>(null);
    const [showAllYears, setShowAllYears] = useState(false);
    const [showPinDialog, setShowPinDialog] = useState(false);
    const [isUnlocked, setIsUnlocked] = useState(isSessionUnlocked);

    const { tahunAnggaran } = useAppSettingsValues();
    const summaryTahun = showAllYears ? undefined : tahunAnggaran;

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const { data: pekerjaanData, isLoading } = usePekerjaanList({
        page,
        search: debouncedSearch,
        tahun: showAllYears ? undefined : tahunAnggaran,
        per_page: 20,
        sort_by: sortBy,
        sort_direction: sortDirection,
    });

    const { data: summary, isLoading: isLoadingSummary } = usePenerimaSummary(summaryTahun);

    const { data: penerimaRes, isLoading: isLoadingPenerima } = usePenerimaList(
        {
            pekerjaan_id: selectedPekerjaan?.id,
            per_page: -1,
        },
        !!selectedPekerjaan,
    );
    const penerimaList = penerimaRes?.data || [];

    const handleSort = (column: string) => {
        if (sortBy === column) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(column);
            setSortDirection('asc');
        }
        setPage(1);
    };

    const getSortIcon = (column: string) => {
        if (sortBy !== column) return <ArrowUpDown className="ml-2 h-4 w-4" />;
        return sortDirection === 'asc' ? <ArrowUp className="ml-2 h-4 w-4 text-primary" /> : <ArrowDown className="ml-2 h-4 w-4 text-primary" />;
    };

    const handleUnlock = () => {
        setIsUnlocked(true);
        // Invalidate penerima queries to refetch with X-PIN header
        queryClient.invalidateQueries({ queryKey: ['penerima'] });
    };

    const handleLock = () => {
        sessionStorage.removeItem('penerima_session_pin');
        setIsUnlocked(false);
        queryClient.invalidateQueries({ queryKey: ['penerima'] });
    };

    const renderPagination = () => {
        if (!pekerjaanData) return null;
        const totalPages = pekerjaanData.meta.last_page;
        const pages: (number | string)[] = [];
        const maxVisiblePages = 5;

        if (totalPages <= maxVisiblePages) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            if (page <= 3) {
                for (let i = 1; i <= 3; i++) pages.push(i);
                pages.push('ellipsis');
                pages.push(totalPages);
            } else if (page >= totalPages - 2) {
                pages.push(1);
                pages.push('ellipsis');
                for (let i = totalPages - 2; i <= totalPages; i++) pages.push(i);
            } else {
                pages.push(1);
                pages.push('ellipsis');
                pages.push(page - 1);
                pages.push(page);
                pages.push(page + 1);
                pages.push('ellipsis');
                pages.push(totalPages);
            }
        }

        return (
            <Pagination>
                <PaginationContent>
                    <PaginationItem>
                        <PaginationPrevious
                            href="#"
                            onClick={(e) => {
                                e.preventDefault();
                                if (page > 1) setPage(page - 1);
                            }}
                            className={page === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                        />
                    </PaginationItem>

                    {pages.map((p, index) => (
                        <PaginationItem key={index}>
                            {p === 'ellipsis' ? (
                                <PaginationEllipsis />
                            ) : (
                                <PaginationLink
                                    href="#"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        setPage(p as number);
                                    }}
                                    isActive={page === p}
                                >
                                    {p}
                                </PaginationLink>
                            )}
                        </PaginationItem>
                    ))}

                    <PaginationItem>
                        <PaginationNext
                            href="#"
                            onClick={(e) => {
                                e.preventDefault();
                                if (page < totalPages) setPage(page + 1);
                            }}
                            className={page === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                        />
                    </PaginationItem>
                </PaginationContent>
            </Pagination>
        );
    };

    return (
        <>
            <Header />

            <Main>
                <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Daftar Penerima Manfaat</h1>
                        <p className="text-muted-foreground">
                            Data penerima manfaat berdasarkan paket pekerjaan
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                            {isUnlocked ? (
                                <LockOpen className="h-4 w-4 text-green-600" />
                            ) : (
                                <Lock className="h-4 w-4 text-muted-foreground" />
                            )}
                            <Switch
                                id="penerima-pin-toggle"
                                checked={isUnlocked}
                                onCheckedChange={(checked) => {
                                    if (checked) setShowPinDialog(true);
                                    else handleLock();
                                }}
                            />
                            <span className="text-sm text-muted-foreground">
                                {isUnlocked ? 'NIK Terbuka' : 'NIK Disembunyikan'}
                            </span>
                        </div>
                        <Button asChild variant="outline">
                            <Link to="/penerima/new">
                                <Users className="mr-2 h-4 w-4" />
                                Input Penerima Baru
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <DashboardStatCard
                        title="Total Penerima"
                        value={formatNumber(summary?.total_penerima)}
                        icon={Users}
                        description={
                            showAllYears
                                ? 'Semua tahun anggaran'
                                : `Tahun ${tahunAnggaran || 'aktif'}`
                        }
                        isLoading={isLoadingSummary}
                        variant="primary"
                    />
                    <DashboardStatCard
                        title="Total Jiwa"
                        value={formatNumber(summary?.total_jiwa)}
                        icon={HeartHandshake}
                        description="Jumlah jiwa dari seluruh penerima"
                        isLoading={isLoadingSummary}
                        variant="success"
                    />
                    <DashboardStatCard
                        title="Individu"
                        value={formatNumber(summary?.individu_count)}
                        icon={User}
                        description="Sambungan / penerima individu"
                        isLoading={isLoadingSummary}
                        variant="info"
                    />
                    <DashboardStatCard
                        title="Komunal"
                        value={formatNumber(summary?.komunal_count)}
                        icon={UserRound}
                        description="Penerima tipe komunal"
                        isLoading={isLoadingSummary}
                        variant="warning"
                    />
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 max-w-sm">
                            <SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari paket pekerjaan..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-8"
                            />
                        </div>
                        {tahunAnggaran && !showAllYears && (
                            <Badge variant="secondary" className="h-10 px-4 flex items-center gap-2 text-sm font-normal">
                                Tahun: {tahunAnggaran}
                            </Badge>
                        )}
                        {showAllYears && (
                            <Badge variant="outline" className="h-10 px-4 flex items-center gap-2 text-sm font-normal">
                                Semua tahun
                                <button
                                    type="button"
                                    className="ml-1 text-xs underline"
                                    onClick={() => {
                                        setShowAllYears(false);
                                        setPage(1);
                                        setSearch('');
                                    }}
                                >
                                    Reset
                                </button>
                            </Badge>
                        )}
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2">
                                <Home className="h-5 w-5" />
                                Paket Pekerjaan &amp; Penerima
                            </CardTitle>
                            <p className="text-sm text-muted-foreground">
                                Total {pekerjaanData?.meta?.total || 0} paket
                            </p>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <TableSkeleton columns={4} rows={10} />
                        ) : pekerjaanData?.data.length === 0 ? (
                            <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                                <Home className="h-12 w-12 mx-auto opacity-20 mb-2" />
                                <p>Tidak ada data pekerjaan untuk tahun {tahunAnggaran}.</p>
                                <p className="text-sm">Mungkin data ada di tahun anggaran lain (2024/2025).</p>
                                <div className="mt-4 flex justify-center gap-2">
                                    <Button
                                        variant="outline"
                                        onClick={() => {
                                            setShowAllYears(true);
                                            setPage(1);
                                            setSearch('');
                                        }}
                                    >
                                        <RefreshCw className="mr-2 h-4 w-4" />
                                        Lihat Semua Tahun
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead
                                                className="min-w-[300px] cursor-pointer hover:bg-muted/50 transition-colors"
                                                onClick={() => handleSort('nama_paket')}
                                            >
                                                <div className="flex items-center">
                                                    Paket Pekerjaan
                                                    {getSortIcon('nama_paket')}
                                                </div>
                                            </TableHead>
                                            <TableHead className="min-w-[150px]">Lokasi</TableHead>
                                            <TableHead
                                                className="min-w-[120px] text-center cursor-pointer hover:bg-muted/50 transition-colors"
                                                onClick={() => handleSort('penerima_count')}
                                            >
                                                <div className="flex items-center justify-center">
                                                    Total Penerima
                                                    {getSortIcon('penerima_count')}
                                                </div>
                                            </TableHead>
                                            <TableHead className="text-right sticky right-0 bg-background shadow-[-10px_0_10px_-5px_rgba(0,0,0,0.1)] z-10">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {pekerjaanData?.data.map((pekerjaan) => (
                                            <TableRow key={pekerjaan.id} className="hover:bg-muted/50 transition-colors">
                                                <TableCell>
                                                    <div className="flex flex-col gap-1">
                                                        <span className="font-semibold text-foreground">{pekerjaan.nama_paket}</span>
                                                        <span className="text-xs text-muted-foreground">{pekerjaan.kode_rekening}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col gap-0.5 text-xs">
                                                        <div className="flex items-center gap-1">
                                                            <MapPin className="h-3 w-3" />
                                                            <span>{getKecamatanName(pekerjaan.kecamatan)}</span>
                                                        </div>
                                                        <span className="ml-4 text-muted-foreground">{getDesaName(pekerjaan.desa)}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <Button
                                                        variant="ghost"
                                                        className="hover:bg-primary/10 hover:text-primary gap-2"
                                                        onClick={() => setSelectedPekerjaan(pekerjaan)}
                                                    >
                                                        <Users className="h-4 w-4" />
                                                        <span className="font-bold">{pekerjaan.penerima_count || 0}</span>
                                                        <span className="text-xs">Jiwa/KK</span>
                                                    </Button>
                                                </TableCell>
                                                <TableCell className="text-right sticky right-0 bg-background shadow-[-10px_0_10px_-5px_rgba(0,0,0,0.1)]">
                                                    <Button variant="outline" size="sm" asChild>
                                                        <Link to="/pekerjaan/$id" params={{ id: pekerjaan.id.toString() }}>
                                                            <ExternalLink className="h-4 w-4 mr-1" />
                                                            Detail
                                                        </Link>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {pekerjaanData && pekerjaanData.meta.last_page > 1 && (
                    <div className="flex justify-end py-4">
                        {renderPagination()}
                    </div>
                )}

                <Dialog open={!!selectedPekerjaan} onOpenChange={(open) => !open && setSelectedPekerjaan(null)}>
                    <DialogContent className="sm:max-w-3xl max-h-[80vh] flex flex-col">
                        <DialogHeader>
                            <div className="flex items-center justify-between w-full pr-6">
                                <DialogTitle className="flex items-center gap-2">
                                    <Users className="h-5 w-5 text-primary" />
                                    Daftar Penerima Manfaat
                                </DialogTitle>
                                <div className="flex items-center gap-2">
                                    {isUnlocked ? (
                                        <LockOpen className="h-4 w-4 text-green-600" />
                                    ) : (
                                        <Lock className="h-4 w-4 text-muted-foreground" />
                                    )}
                                    <Switch
                                        id="penerima-pin-toggle-dialog"
                                        checked={isUnlocked}
                                        onCheckedChange={(checked) => {
                                            if (checked) setShowPinDialog(true);
                                            else handleLock();
                                        }}
                                    />
                                </div>
                            </div>
                            <div className="text-sm text-muted-foreground mt-1">
                                <p className="font-semibold text-foreground">{selectedPekerjaan?.nama_paket}</p>
                                <p>
                                    {getKecamatanName(selectedPekerjaan?.kecamatan)}
                                    {selectedPekerjaan ? ', ' : ''}
                                    {getDesaName(selectedPekerjaan?.desa)}
                                </p>
                            </div>
                        </DialogHeader>

                        <div className="flex-1 overflow-y-auto mt-4">
                            {isLoadingPenerima ? (
                                <div className="space-y-4">
                                    {[1, 2, 3, 4, 5].map((i) => (
                                        <Skeleton key={i} className="h-12 w-full" />
                                    ))}
                                </div>
                            ) : penerimaList.length === 0 ? (
                                <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                                    <Users className="h-12 w-12 mx-auto opacity-20 mb-2" />
                                    <p>Belum ada data penerima untuk paket ini.</p>
                                    <Button asChild variant="link" className="mt-2">
                                        <Link to="/penerima/new">Input Data Sekarang</Link>
                                    </Button>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Penerima</TableHead>
                                            <TableHead>NIK</TableHead>
                                            <TableHead>Alamat</TableHead>
                                            <TableHead className="text-center">Jml Jiwa</TableHead>
                                            <TableHead>Tipe</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {penerimaList.map((p) => (
                                            <TableRow key={p.id}>
                                                <TableCell className="font-medium">{p.nama}</TableCell>
                                                <TableCell className="text-xs font-mono">
                                                    {isUnlocked ? (p.nik || '-') : '••••••••••••••••'}
                                                </TableCell>
                                                <TableCell className="text-xs">
                                                    {isUnlocked ? (p.alamat || '-') : '••••••••'}
                                                </TableCell>
                                                <TableCell className="text-center font-bold">{p.jumlah_jiwa}</TableCell>
                                                <TableCell>
                                                    {p.is_komunal ? (
                                                        <Badge variant="secondary">Komunal</Badge>
                                                    ) : (
                                                        <Badge variant="outline">Individu</Badge>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </div>
                    </DialogContent>
                </Dialog>

                <PinDialog
                    open={showPinDialog}
                    onOpenChange={setShowPinDialog}
                    onSuccess={handleUnlock}
                />
            </Main>
        </>
    );
}
