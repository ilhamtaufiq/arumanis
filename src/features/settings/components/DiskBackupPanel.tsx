import { useCallback, useEffect, useState } from 'react';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Download,
    Folder,
    File as FileIcon,
    HardDrive,
    RefreshCw,
    Search,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { ApiError } from '@/lib/api-client';
import { isAdminUser } from '@/lib/auth-utils';
import { useAuthStore } from '@/stores/auth-stores';
import {
    getBackupDiskDownloadUrl,
    getBackupDiskEntries,
    getBackupDisks,
    type BackupDiskEntriesResponse,
    type BackupDiskEntry,
    type BackupDiskInfo,
} from '../api';

type SortField = 'name' | 'size' | 'modified';

function formatBytes(bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined || isNaN(bytes)) return '—';
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function errorMessage(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        const data = error.data as { message?: string; error?: string } | undefined;
        return data?.message || data?.error || error.message || fallback;
    }
    if (error instanceof Error && error.message) return error.message;
    return fallback;
}

const EMPTY_PAGINATION = { page: 1, per_page: 100, total: 0, total_pages: 1 };

export default function DiskBackupPanel() {
    const roles = useAuthStore((state) => state.auth?.user?.roles);
    const admin = isAdminUser(roles);

    const [disks, setDisks] = useState<BackupDiskInfo[]>([]);
    const [disksLoading, setDisksLoading] = useState(false);
    const [diskId, setDiskId] = useState('backup1');
    const [path, setPath] = useState('');
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [sort, setSort] = useState<SortField>('name');
    const [order, setOrder] = useState<'asc' | 'desc'>('asc');
    const [page, setPage] = useState(1);
    const [refreshKey, setRefreshKey] = useState(0);
    const [data, setData] = useState<BackupDiskEntriesResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchDisks = useCallback(async () => {
        if (!admin) return;
        setDisksLoading(true);
        try {
            const res = await getBackupDisks();
            setDisks(res.data);
        } catch (err) {
            setError(errorMessage(err, 'Gagal mengambil status disk backup'));
        } finally {
            setDisksLoading(false);
        }
    }, [admin]);

    useEffect(() => {
        void fetchDisks();
    }, [fetchDisks]);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
        return () => window.clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        if (!admin) return;
        let cancelled = false;
        setLoading(true);
        setError(null);
        getBackupDiskEntries(diskId, {
            path: path || undefined,
            q: debouncedSearch || undefined,
            sort,
            order,
            page,
            per_page: 100,
        })
            .then((res) => {
                if (cancelled) return;
                setData(res);
            })
            .catch((err) => {
                if (cancelled) return;
                setData(null);
                setError(errorMessage(err, 'Gagal membuka disk backup'));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [admin, diskId, path, debouncedSearch, sort, order, page, refreshKey]);

    if (!admin) return null;

    const entries: BackupDiskEntry[] = data?.entries ?? [];
    const pagination = data?.pagination ?? EMPTY_PAGINATION;
    const online = data?.online ?? true;
    const activeDisk = disks.find((d) => d.id === diskId);

    const pilihDisk = (id: string) => {
        if (id === diskId) return;
        setDiskId(id);
        setPath('');
        setSearch('');
        setPage(1);
        setData(null);
    };

    const bukaFolder = (nextPath: string) => {
        setPath(nextPath);
        setSearch('');
        setPage(1);
    };

    const ubahSort = (field: SortField) => {
        if (sort === field) {
            setOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSort(field);
            setOrder('asc');
        }
        setPage(1);
    };

    const iconSort = (field: SortField) => {
        if (sort !== field) return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />;
        return order === 'asc'
            ? <ArrowUp className="h-3.5 w-3.5" />
            : <ArrowDown className="h-3.5 w-3.5" />;
    };

    const segmen = path ? path.split('/') : [];
    const muatUlang = () => {
        void fetchDisks();
        setRefreshKey((k) => k + 1);
    };

    return (
        <div className="mt-6 rounded-lg border p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                    <HardDrive className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold">Disk Backup</h3>
                    <span className="text-xs text-muted-foreground">
                        read-only · hanya admin
                    </span>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2"
                    onClick={muatUlang}
                    disabled={loading || disksLoading}
                >
                    <RefreshCw className={`h-4 w-4 ${loading || disksLoading ? 'animate-spin' : ''}`} />
                    Muat ulang
                </Button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {['backup1', 'backup2'].map((id) => {
                    const info = disks.find((d) => d.id === id);
                    const aktif = diskId === id;
                    const isOnline = info?.online === true;
                    return (
                        <button
                            key={id}
                            type="button"
                            onClick={() => pilihDisk(id)}
                            className={`rounded-lg border p-3 text-left transition-colors ${
                                aktif
                                    ? 'border-primary bg-primary/5'
                                    : 'border-border bg-muted/20 hover:bg-muted/40'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-medium">{id}</span>
                                <Badge variant={isOnline ? 'default' : 'secondary'}
                                    className={isOnline ? 'bg-emerald-600 hover:bg-emerald-600' : undefined}>
                                    {info ? (isOnline ? 'online' : 'offline') : 'memuat…'}
                                </Badge>
                            </div>
                            {isOnline ? (
                                <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                                    <div>
                                        <div>Total</div>
                                        <div className="font-medium text-foreground">{formatBytes(info?.total_bytes)}</div>
                                    </div>
                                    <div>
                                        <div>Terpakai</div>
                                        <div className="font-medium text-foreground">{formatBytes(info?.used_bytes)}</div>
                                    </div>
                                    <div>
                                        <div>Bebas</div>
                                        <div className="font-medium text-foreground">{formatBytes(info?.free_bytes)}</div>
                                    </div>
                                </div>
                            ) : (
                                <div className="mt-2 text-xs text-muted-foreground">
                                    {info ? 'Disk tidak ter-mount atau tidak tersedia.' : 'Mengambil status…'}
                                </div>
                            )}
                        </button>
                    );
                })}
            </div>

            {error && (
                <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                    {error}
                </div>
            )}

            {!online ? (
                <div className="mt-4 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Disk {diskId} sedang offline. Pastikan disk terpasang di server lalu muat ulang.
                </div>
            ) : (
                <>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="breadcrumb">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2"
                                onClick={() => bukaFolder('')}
                                disabled={path === ''}
                            >
                                <HardDrive className="h-3.5 w-3.5" />
                                {diskId}
                            </Button>
                            {segmen.map((seg, idx) => {
                                const target = segmen.slice(0, idx + 1).join('/');
                                return (
                                    <span key={target} className="flex items-center gap-1">
                                        <span className="text-muted-foreground">/</span>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 px-2"
                                            onClick={() => bukaFolder(target)}
                                            disabled={target === path}
                                        >
                                            {seg}
                                        </Button>
                                    </span>
                                );
                            })}
                        </nav>
                        <div className="relative w-full sm:w-64">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder="Cari nama di folder ini"
                                className="pl-8"
                                aria-label="Cari nama di folder ini"
                            />
                        </div>
                    </div>

                    <div className="mt-3 rounded-lg border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>
                                        <button type="button" className="inline-flex items-center gap-1" onClick={() => ubahSort('name')}>
                                            Nama {iconSort('name')}
                                        </button>
                                    </TableHead>
                                    <TableHead className="w-36">
                                        <button type="button" className="inline-flex items-center gap-1" onClick={() => ubahSort('size')}>
                                            Ukuran {iconSort('size')}
                                        </button>
                                    </TableHead>
                                    <TableHead className="w-48">
                                        <button type="button" className="inline-flex items-center gap-1" onClick={() => ubahSort('modified')}>
                                            Diubah {iconSort('modified')}
                                        </button>
                                    </TableHead>
                                    <TableHead className="w-24 text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading && entries.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                            Memuat isi folder…
                                        </TableCell>
                                    </TableRow>
                                ) : entries.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                            {debouncedSearch ? 'Tidak ada nama yang cocok.' : 'Folder kosong.'}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    entries.map((entry) => {
                                        const rel = path ? `${path}/${entry.name}` : entry.name;
                                        return (
                                            <TableRow
                                                key={entry.name}
                                                className={entry.kind === 'folder' ? 'cursor-pointer' : undefined}
                                                onClick={
                                                    entry.kind === 'folder'
                                                        ? () => bukaFolder(rel)
                                                        : undefined
                                                }
                                            >
                                                <TableCell className="max-w-[420px]">
                                                    <div className="flex items-center gap-2">
                                                        {entry.kind === 'folder' ? (
                                                            <Folder className="h-4 w-4 shrink-0 text-primary" />
                                                        ) : (
                                                            <FileIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                        )}
                                                        <span className="truncate" title={entry.name}>
                                                            {entry.name}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="whitespace-nowrap text-muted-foreground">
                                                    {entry.kind === 'folder' ? '—' : formatBytes(entry.size)}
                                                </TableCell>
                                                <TableCell className="whitespace-nowrap text-muted-foreground">
                                                    {entry.modified_at
                                                        ? new Date(entry.modified_at).toLocaleString('id-ID')
                                                        : '—'}
                                                </TableCell>
                                                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                                    {entry.kind === 'file' ? (
                                                        <Button variant="outline" size="sm" asChild className="gap-1.5">
                                                            <a
                                                                href={getBackupDiskDownloadUrl(diskId, rel)}
                                                                download={entry.name}
                                                                rel="noopener"
                                                            >
                                                                <Download className="h-4 w-4" />
                                                                Unduh
                                                            </a>
                                                        </Button>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">—</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                            {pagination.total} item
                            {activeDisk?.online ? ` · ${formatBytes(activeDisk.free_bytes)} bebas` : ''}
                        </span>
                        {pagination.total_pages > 1 && (
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={pagination.page <= 1 || loading}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                >
                                    Sebelumnya
                                </Button>
                                <span>
                                    Halaman {pagination.page} / {pagination.total_pages}
                                </span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={pagination.page >= pagination.total_pages || loading}
                                    onClick={() => setPage((p) => p + 1)}
                                >
                                    Berikutnya
                                </Button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
