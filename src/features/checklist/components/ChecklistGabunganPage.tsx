import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import {
    Check,
    Download,
    FileSpreadsheet,
    FileText,
    History,
    RefreshCw,
    Search,
    Settings2,
    SlidersHorizontal,
    X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from '@/components/ui/pagination';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import PageContainer from '@/components/layout/page-container';
import { useAppSettingsValues } from '@/hooks/use-app-settings';
import { useMenuPermissionStore } from '@/stores/menu-permission-store';
import { useKegiatanList } from '@/features/kegiatan/hooks/useKegiatan';
import { orEmpty } from '@/lib/utils';
import {
    exportChecklistExcel,
    exportChecklistGabunganExcel,
    exportChecklistGabunganPdf,
    exportChecklistPdf,
} from '../api/checklist';
import {
    useChecklistGabungan,
    useChecklistHistory,
    useToggleChecklist,
} from '../hooks/useChecklist';
import {
    grupKolomTampil,
    keteranganKontrak,
    paramsChecklistGabungan,
    punyaIzinChecklist,
    selPostBisaToggle,
    urutKolom,
    type GrupKolomChecklist,
} from '../lib/checklist-gabungan';
import type {
    ChecklistGabunganRow,
    ChecklistItem,
    ChecklistStatus,
} from '../types';
import AddColumnDialog from './AddColumnDialog';
import EditColumnDialog from './EditColumnDialog';
import {
    exportPostPekerjaanExcel,
    exportPostPekerjaanPdf,
} from '@/features/post-pekerjaan/api/post-pekerjaan';

const ITEMS_PER_PAGE = 20;
const HISTORY_PER_PAGE = 15;

/** Tint header per grup supaya kedua fase terbaca sebagai grup berbeda. */
const KELAS_GRUP: Record<GrupKolomChecklist, { grup: string; item: string }> = {
    checklist: {
        grup: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100',
        item: 'bg-sky-50 dark:bg-sky-950/50',
    },
    post: {
        grup: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
        item: 'bg-amber-50 dark:bg-amber-950/50',
    },
};

const LABEL_GRUP: Record<GrupKolomChecklist, string> = {
    checklist: 'Checklist Pekerjaan',
    post: 'Post Pekerjaan',
};

function formatDateTime(value?: string | null) {
    if (!value) return '-';
    try {
        return new Date(value).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return value;
    }
}

function downloadBlob(blob: Blob, filename: string) {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
}

type JenisExport =
    | 'checklist-excel'
    | 'checklist-pdf'
    | 'post-excel'
    | 'post-pdf'
    | 'gabungan-excel'
    | 'gabungan-pdf';

/**
 * Halaman Checklist Pekerjaan satu tabel: satu baris per paket, item
 * checklist pekerjaan dan post pekerjaan menjadi grup kolom dalam baris
 * yang sama. Grup yang tampil mengikuti izin menu lama
 * (`checklist`/`post_pekerjaan`); pengguna hanya-izin-post hanya melihat
 * paket yang sudah berkontrak.
 */
export default function ChecklistGabunganPage() {
    const { tahunAnggaran } = useAppSettingsValues();

    const isLoaded = useMenuPermissionStore((state) => state.isLoaded);
    // Berlangganan daftar izin/role supaya render ulang saat izin selesai
    // dimuat; canAccessMenu sendiri referensinya tetap.
    const allowedMenus = useMenuPermissionStore((state) => state.allowedMenus);
    const userRoles = useMenuPermissionStore((state) => state.userRoles);
    const canAccessMenu = useMenuPermissionStore((state) => state.canAccessMenu);
    void allowedMenus;
    void userRoles;

    const izin = {
        checklist: canAccessMenu('checklist'),
        post: canAccessMenu('post_pekerjaan'),
    };
    const grupTampil = grupKolomTampil(izin);
    const berizin = punyaIzinChecklist(izin);

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [kegiatanId, setKegiatanId] = useState<number | undefined>();
    const [currentPage, setCurrentPage] = useState(1);
    const [historyPage, setHistoryPage] = useState(1);
    const [historySearch, setHistorySearch] = useState('');
    const [debouncedHistorySearch, setDebouncedHistorySearch] = useState('');
    const [hiddenColumnIds, setHiddenColumnIds] = useState<Set<number>>(new Set());
    const [exporting, setExporting] = useState<JenisExport | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search), 500);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedHistorySearch(historySearch), 500);
        return () => clearTimeout(timer);
    }, [historySearch]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, kegiatanId, tahunAnggaran]);

    useEffect(() => {
        setHistoryPage(1);
    }, [debouncedHistorySearch, tahunAnggaran]);

    const { data: kegiatanRes } = useKegiatanList({ tahun: tahunAnggaran }, !!tahunAnggaran);
    const kegiatanList: { id: number; nama_sub_kegiatan: string }[] =
        (kegiatanRes as { data?: { id: number; nama_sub_kegiatan: string }[] } | undefined)
            ?.data ?? [];

    const gabunganParams = useMemo(
        () =>
            paramsChecklistGabungan(
                {
                    tahun: tahunAnggaran,
                    kegiatan_id: kegiatanId,
                    search: debouncedSearch || undefined,
                    page: currentPage,
                    per_page: ITEMS_PER_PAGE,
                },
                izin,
            ),
        // izin diturunkan dari store; nilai boolean-nya yang menentukan.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [tahunAnggaran, kegiatanId, debouncedSearch, currentPage, izin.checklist, izin.post],
    );

    const historyParams = useMemo(
        () => ({
            tahun: tahunAnggaran,
            search: debouncedHistorySearch || undefined,
            page: historyPage,
            per_page: HISTORY_PER_PAGE,
        }),
        [tahunAnggaran, debouncedHistorySearch, historyPage],
    );

    const {
        data: gabunganData,
        isLoading,
        isError,
        refetch: refetchGabungan,
    } = useChecklistGabungan(gabunganParams, !!tahunAnggaran && isLoaded && berizin);

    const {
        data: historyData,
        isLoading: historyLoading,
        isError: historyError,
        refetch: refetchHistory,
    } = useChecklistHistory(historyParams, !!tahunAnggaran && isLoaded && berizin);

    const toggleMutation = useToggleChecklist();

    const kolomPerGrup = useMemo<Record<GrupKolomChecklist, ChecklistItem[]>>(
        () => ({
            checklist: urutKolom(orEmpty(gabunganData?.columns_checklist)),
            post: urutKolom(orEmpty(gabunganData?.columns_post)),
        }),
        [gabunganData],
    );
    const kolomTerlihatPerGrup = useMemo<Record<GrupKolomChecklist, ChecklistItem[]>>(
        () => ({
            checklist: kolomPerGrup.checklist.filter((c) => !hiddenColumnIds.has(c.id)),
            post: kolomPerGrup.post.filter((c) => !hiddenColumnIds.has(c.id)),
        }),
        [kolomPerGrup, hiddenColumnIds],
    );

    const data = orEmpty(gabunganData?.data);
    const totalPages = gabunganData?.meta?.last_page ?? 1;
    const totalItems = gabunganData?.meta?.total ?? 0;
    const nomorAwal = gabunganData?.meta?.from ?? (currentPage - 1) * ITEMS_PER_PAGE + 1;

    const historyItems = orEmpty(historyData?.data);
    const historyTotalPages = historyData?.meta?.last_page ?? 1;
    const historyTotal = historyData?.meta?.total ?? 0;

    useEffect(() => {
        if (isError) {
            toast.error('Gagal memuat data checklist');
        }
    }, [isError]);

    useEffect(() => {
        if (historyError) {
            toast.error('Gagal memuat history checklist');
        }
    }, [historyError]);

    const handleRefresh = () => {
        void refetchGabungan();
        void refetchHistory();
    };

    const toggleColumnVisibility = (id: number) => {
        setHiddenColumnIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleToggle = (pekerjaanId: number, checklistItemId: number, currentValue: boolean) => {
        toggleMutation.mutate(
            {
                pekerjaan_id: pekerjaanId,
                checklist_item_id: checklistItemId,
                is_checked: !currentValue,
            },
            {
                onSuccess: () => {
                    toast.success(!currentValue ? 'Ditandai selesai' : 'Tanda dihapus');
                },
                onError: () => {
                    toast.error('Gagal mengubah status checklist');
                },
            },
        );
    };

    /** Baris lengkap: semua item grup yang tampil selesai (post hanya bila berkontrak). */
    const barisLengkap = (row: ChecklistGabunganRow) => {
        let adaItem = false;
        for (const grup of grupTampil) {
            if (grup === 'post' && !row.berkontrak) continue;
            const kolom = kolomPerGrup[grup];
            if (kolom.length === 0) continue;
            adaItem = true;
            const statusGrup = grup === 'checklist' ? row.checklist : row.post;
            if (!kolom.every((col) => statusGrup[col.id]?.is_checked)) return false;
        }
        return adaItem;
    };
    const jumlahLengkap = data.filter(barisLengkap).length;

    // Export checklist/post mengikuti filter halaman, sama seperti export
    // sebelumnya. Export gabungan mengikuti perilaku kartu Laporan: hanya
    // tahun anggaran aktif.
    const filterExport = {
        tahun: tahunAnggaran,
        kegiatan_id: kegiatanId,
        search: debouncedSearch || undefined,
    };
    const tanggal = new Date().toISOString().slice(0, 10);
    const tahunLabel = tahunAnggaran || 'all';

    const jalankanExport = async (
        jenis: JenisExport,
        ambil: () => Promise<Blob>,
        namaFile: string,
    ) => {
        setExporting(jenis);
        try {
            const blob = await ambil();
            downloadBlob(blob, namaFile);
            toast.success('Export berhasil');
        } catch {
            toast.error('Gagal export');
        } finally {
            setExporting(null);
        }
    };

    const renderPagination = (
        page: number,
        pagesTotal: number,
        onChange: (p: number) => void,
    ) => {
        const pages: (number | string)[] = [];
        const maxVisiblePages = 5;

        if (pagesTotal <= maxVisiblePages) {
            for (let i = 1; i <= pagesTotal; i++) {
                pages.push(i);
            }
        } else if (page <= 3) {
            for (let i = 1; i <= 3; i++) pages.push(i);
            pages.push('ellipsis');
            pages.push(pagesTotal);
        } else if (page >= pagesTotal - 2) {
            pages.push(1);
            pages.push('ellipsis');
            for (let i = pagesTotal - 2; i <= pagesTotal; i++) pages.push(i);
        } else {
            pages.push(1);
            pages.push('ellipsis');
            pages.push(page - 1);
            pages.push(page);
            pages.push(page + 1);
            pages.push('ellipsis');
            pages.push(pagesTotal);
        }

        return (
            <Pagination>
                <PaginationContent>
                    <PaginationItem>
                        <PaginationPrevious
                            href="#"
                            onClick={(e) => {
                                e.preventDefault();
                                if (page > 1) onChange(page - 1);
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
                                        onChange(p as number);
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
                                if (page < pagesTotal) onChange(page + 1);
                            }}
                            className={page === pagesTotal ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                        />
                    </PaginationItem>
                </PaginationContent>
            </Pagination>
        );
    };

    const renderSelItem = (
        row: ChecklistGabunganRow,
        grup: GrupKolomChecklist,
        col: ChecklistItem,
        batasGrup: boolean,
    ) => {
        const kelasBatas = batasGrup ? 'border-l-2' : '';

        // Paket belum berkontrak: fase post belum berlaku.
        if (grup === 'post' && !selPostBisaToggle(row.berkontrak)) {
            return (
                <TableCell key={col.id} className={`text-center ${kelasBatas}`}>
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span className="cursor-help text-muted-foreground" aria-label="Belum berkontrak">
                                    —
                                </span>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>Belum berkontrak</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </TableCell>
            );
        }

        const status: ChecklistStatus | undefined =
            (grup === 'checklist' ? row.checklist : row.post)[col.id];
        const isChecked = status?.is_checked || false;
        const updatedAt = status?.updated_at || status?.checked_at;
        const updatedBy = status?.checked_by_name;
        const isToggling =
            toggleMutation.isPending &&
            toggleMutation.variables?.pekerjaan_id === row.id &&
            toggleMutation.variables?.checklist_item_id === col.id;

        return (
            <TableCell key={col.id} className={`text-center ${kelasBatas}`}>
                <div className="flex flex-col items-center justify-center gap-1">
                    {isToggling ? (
                        <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : (
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span className="inline-flex">
                                        <Checkbox
                                            checked={isChecked}
                                            onCheckedChange={() => handleToggle(row.id, col.id, isChecked)}
                                            aria-label={`${LABEL_GRUP[grup]}: ${col.name}`}
                                            className={isChecked ? 'bg-green-500 border-green-500' : ''}
                                        />
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs text-left">
                                    <p className="font-medium">
                                        {isChecked ? 'Sudah dicentang' : 'Belum dicentang'}
                                    </p>
                                    <p className="text-xs opacity-90">
                                        Update: {formatDateTime(updatedAt)}
                                    </p>
                                    <p className="text-xs opacity-90">
                                        Oleh: {updatedBy || '-'}
                                    </p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    )}
                    {updatedAt && (
                        <span className="text-[10px] leading-tight text-muted-foreground whitespace-nowrap">
                            {formatDateTime(updatedAt)}
                        </span>
                    )}
                </div>
            </TableCell>
        );
    };

    const adaKolom = grupTampil.some((grup) => kolomPerGrup[grup].length > 0);

    return (
        <PageContainer>
            <div className="space-y-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Checklist Pekerjaan</h1>
                        <p className="text-muted-foreground">
                            Checklist pekerjaan dan post pekerjaan dalam satu tabel, satu baris
                            per paket. Kolom post hanya berlaku untuk paket yang sudah berkontrak.
                        </p>
                    </div>
                    {isLoaded && berizin && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" disabled={exporting !== null}>
                                    {exporting !== null ? (
                                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <Download className="mr-2 h-4 w-4" />
                                    )}
                                    Export
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {izin.checklist && (
                                    <>
                                        <DropdownMenuLabel>Checklist</DropdownMenuLabel>
                                        <DropdownMenuItem
                                            disabled={exporting !== null}
                                            onClick={() =>
                                                void jalankanExport(
                                                    'checklist-excel',
                                                    () => exportChecklistExcel(filterExport),
                                                    `checklist_pekerjaan_${tahunLabel}_${tanggal}.xlsx`,
                                                )
                                            }
                                        >
                                            <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" />
                                            Export Excel
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            disabled={exporting !== null}
                                            onClick={() =>
                                                void jalankanExport(
                                                    'checklist-pdf',
                                                    () => exportChecklistPdf(filterExport),
                                                    `checklist_pekerjaan_${tahunLabel}_${tanggal}.pdf`,
                                                )
                                            }
                                        >
                                            <FileText className="mr-2 h-4 w-4 text-red-600" />
                                            Export PDF
                                        </DropdownMenuItem>
                                    </>
                                )}
                                {izin.post && (
                                    <>
                                        {izin.checklist && <DropdownMenuSeparator />}
                                        <DropdownMenuLabel>Post Pekerjaan</DropdownMenuLabel>
                                        <DropdownMenuItem
                                            disabled={exporting !== null}
                                            onClick={() =>
                                                void jalankanExport(
                                                    'post-excel',
                                                    () => exportPostPekerjaanExcel(filterExport),
                                                    `post_pekerjaan_${tahunLabel}_${tanggal}.xlsx`,
                                                )
                                            }
                                        >
                                            <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" />
                                            Export Excel
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            disabled={exporting !== null}
                                            onClick={() =>
                                                void jalankanExport(
                                                    'post-pdf',
                                                    () => exportPostPekerjaanPdf(filterExport),
                                                    `post_pekerjaan_${tahunLabel}_${tanggal}.pdf`,
                                                )
                                            }
                                        >
                                            <FileText className="mr-2 h-4 w-4 text-red-600" />
                                            Export PDF
                                        </DropdownMenuItem>
                                    </>
                                )}
                                {izin.checklist && izin.post && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuLabel>Gabungan</DropdownMenuLabel>
                                        <DropdownMenuItem
                                            disabled={exporting !== null}
                                            onClick={() =>
                                                void jalankanExport(
                                                    'gabungan-excel',
                                                    () =>
                                                        exportChecklistGabunganExcel({
                                                            tahun: tahunAnggaran,
                                                        }),
                                                    `checklist_pekerjaan_gabungan_${tahunLabel}_${tanggal}.xlsx`,
                                                )
                                            }
                                        >
                                            <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" />
                                            Export Excel
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            disabled={exporting !== null}
                                            onClick={() =>
                                                void jalankanExport(
                                                    'gabungan-pdf',
                                                    () =>
                                                        exportChecklistGabunganPdf({
                                                            tahun: tahunAnggaran,
                                                        }),
                                                    `checklist_pekerjaan_gabungan_${tahunLabel}_${tanggal}.pdf`,
                                                )
                                            }
                                        >
                                            <FileText className="mr-2 h-4 w-4 text-red-600" />
                                            Export PDF
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>

                {!isLoaded ? (
                    <div className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : !berizin ? (
                    <div className="py-12 text-center text-muted-foreground">
                        <p>Anda tidak memiliki izin menu Checklist Pekerjaan maupun Post Pekerjaan.</p>
                        <p className="text-sm">Hubungi admin untuk meminta akses menu.</p>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            {adaKolom && (
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" size="icon" aria-label="Filter kolom">
                                            <SlidersHorizontal className="h-4 w-4" />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent align="end" className="w-64">
                                        <div className="space-y-3">
                                            {grupTampil.map((grup) => (
                                                <div key={grup} className="space-y-1">
                                                    <p className="text-sm font-medium">{LABEL_GRUP[grup]}</p>
                                                    {kolomPerGrup[grup].length === 0 ? (
                                                        <p className="px-1 text-sm text-muted-foreground">
                                                            Belum ada kolom.
                                                        </p>
                                                    ) : (
                                                        kolomPerGrup[grup].map((col) => {
                                                            const visible = !hiddenColumnIds.has(col.id);
                                                            return (
                                                                <label
                                                                    key={col.id}
                                                                    className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted/60"
                                                                >
                                                                    <Checkbox
                                                                        checked={visible}
                                                                        onCheckedChange={() =>
                                                                            toggleColumnVisibility(col.id)
                                                                        }
                                                                        className="h-3.5 w-3.5"
                                                                    />
                                                                    <span>{col.name}</span>
                                                                </label>
                                                            );
                                                        })
                                                    )}
                                                </div>
                                            ))}
                                            {hiddenColumnIds.size > 0 && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 w-full text-xs"
                                                    onClick={() => setHiddenColumnIds(new Set())}
                                                >
                                                    Tampilkan semua
                                                </Button>
                                            )}
                                        </div>
                                    </PopoverContent>
                                </Popover>
                            )}
                            {izin.checklist && (
                                <AddColumnDialog
                                    context="pekerjaan"
                                    title="Tambah Kolom Checklist"
                                    triggerLabel="Tambah Kolom Checklist"
                                    onSuccess={handleRefresh}
                                />
                            )}
                            {izin.post && (
                                <AddColumnDialog
                                    context="post_pekerjaan"
                                    title="Tambah Kolom Post Pekerjaan"
                                    helperText="Kolom baru hanya berlaku untuk pekerjaan yang sudah memiliki kontrak."
                                    triggerLabel="Tambah Kolom Post"
                                    onSuccess={handleRefresh}
                                />
                            )}
                            <Button variant="outline" size="icon" onClick={handleRefresh} aria-label="Segarkan">
                                <RefreshCw className="h-4 w-4" />
                            </Button>
                        </div>

                        <Card>
                            <CardContent className="pt-4 sm:pt-6">
                                <div className="flex flex-col gap-4 md:flex-row md:items-center">
                                    <div className="flex-1">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                placeholder="Cari nama paket, SPK, atau nomor penawaran..."
                                                value={search}
                                                onChange={(e) => setSearch(e.target.value)}
                                                className="pl-10"
                                            />
                                        </div>
                                    </div>
                                    <Select
                                        value={kegiatanId?.toString() || 'all'}
                                        onValueChange={(val) =>
                                            setKegiatanId(val === 'all' ? undefined : parseInt(val))
                                        }
                                    >
                                        <SelectTrigger className="w-full md:w-[300px]">
                                            <SelectValue placeholder="Semua Kegiatan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Semua Kegiatan</SelectItem>
                                            {kegiatanList.map((k) => (
                                                <SelectItem key={k.id} value={k.id.toString()}>
                                                    {k.nama_sub_kegiatan}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </CardContent>
                        </Card>

                        {!isLoading && data.length > 0 && (
                            <div className="grid grid-cols-3 gap-2 sm:gap-4">
                                <Card>
                                    <CardContent className="pt-4 sm:pt-6">
                                        <div className="flex items-center gap-3">
                                            <div className="hidden p-2 rounded-full sm:block bg-blue-100 dark:bg-blue-900">
                                                <Settings2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                                            </div>
                                            <div>
                                                <p className="text-sm text-muted-foreground">Total Pekerjaan</p>
                                                <p className="text-lg font-bold sm:text-2xl">{totalItems}</p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="pt-4 sm:pt-6">
                                        <div className="flex items-center gap-3">
                                            <div className="hidden p-2 rounded-full sm:block bg-green-100 dark:bg-green-900">
                                                <Check className="h-5 w-5 text-green-600 dark:text-green-400" />
                                            </div>
                                            <div>
                                                <p className="text-sm text-muted-foreground">Semua Selesai</p>
                                                <p className="text-lg font-bold sm:text-2xl">{jumlahLengkap}</p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="pt-4 sm:pt-6">
                                        <div className="flex items-center gap-3">
                                            <div className="hidden p-2 rounded-full sm:block bg-orange-100 dark:bg-orange-900">
                                                <X className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                                            </div>
                                            <div>
                                                <p className="text-sm text-muted-foreground">Belum Lengkap</p>
                                                <p className="text-lg font-bold sm:text-2xl">
                                                    {data.length - jumlahLengkap}
                                                </p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        )}

                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle className="flex items-center gap-2">
                                        <Settings2 className="h-5 w-5" />
                                        Tabel Checklist
                                    </CardTitle>
                                    <p className="text-sm text-muted-foreground">
                                        Total {totalItems} pekerjaan
                                    </p>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {isLoading ? (
                                    <div className="flex items-center justify-center py-12">
                                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                                    </div>
                                ) : data.length === 0 ? (
                                    <div className="text-center py-12 text-muted-foreground">
                                        <p>Tidak ada data pekerjaan.</p>
                                        {!adaKolom && (
                                            <p className="text-sm">
                                                Belum ada kolom. Gunakan tombol tambah kolom untuk membuat
                                                kolom baru.
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <>
                                        <div className="overflow-x-auto">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead
                                                            rowSpan={2}
                                                            className="sticky left-0 z-20 w-12 min-w-[3rem] bg-background text-center align-bottom"
                                                        >
                                                            No
                                                        </TableHead>
                                                        <TableHead
                                                            rowSpan={2}
                                                            className="sticky left-12 z-20 min-w-[220px] bg-background align-bottom sm:min-w-[280px]"
                                                        >
                                                            Nama Paket
                                                        </TableHead>
                                                        <TableHead
                                                            rowSpan={2}
                                                            className="min-w-[180px] align-bottom"
                                                        >
                                                            Sub Kegiatan
                                                        </TableHead>
                                                        {grupTampil.map((grup, indexGrup) => (
                                                            <TableHead
                                                                key={grup}
                                                                colSpan={Math.max(
                                                                    1,
                                                                    kolomTerlihatPerGrup[grup].length,
                                                                )}
                                                                className={`text-center font-semibold ${KELAS_GRUP[grup].grup} ${indexGrup > 0 ? 'border-l-2' : ''}`}
                                                            >
                                                                {LABEL_GRUP[grup]}
                                                            </TableHead>
                                                        ))}
                                                        <TableHead rowSpan={2} className="min-w-[180px] align-bottom">
                                                            Terakhir Diubah
                                                        </TableHead>
                                                    </TableRow>
                                                    <TableRow>
                                                        {grupTampil.flatMap((grup, indexGrup) => {
                                                            const kolom = kolomTerlihatPerGrup[grup];
                                                            if (kolom.length === 0) {
                                                                return [
                                                                    <TableHead
                                                                        key={`${grup}-kosong`}
                                                                        className={`min-w-[120px] text-center ${KELAS_GRUP[grup].item} ${indexGrup > 0 ? 'border-l-2' : ''}`}
                                                                    >
                                                                        <span className="text-muted-foreground">
                                                                            Belum ada kolom
                                                                        </span>
                                                                    </TableHead>,
                                                                ];
                                                            }
                                                            return kolom.map((col, indexKolom) => (
                                                                <TableHead
                                                                    key={col.id}
                                                                    className={`group min-w-[120px] text-center ${KELAS_GRUP[grup].item} ${indexGrup > 0 && indexKolom === 0 ? 'border-l-2' : ''}`}
                                                                >
                                                                    <div className="flex items-center justify-center">
                                                                        <TooltipProvider>
                                                                            <Tooltip>
                                                                                <TooltipTrigger asChild>
                                                                                    <span className="cursor-help">
                                                                                        {col.name}
                                                                                    </span>
                                                                                </TooltipTrigger>
                                                                                {col.description && (
                                                                                    <TooltipContent>
                                                                                        <p>{col.description}</p>
                                                                                    </TooltipContent>
                                                                                )}
                                                                            </Tooltip>
                                                                        </TooltipProvider>
                                                                        <EditColumnDialog
                                                                            column={col}
                                                                            onSuccess={handleRefresh}
                                                                        />
                                                                    </div>
                                                                </TableHead>
                                                            ));
                                                        })}
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {data.map((row, index) => {
                                                        const keterangan = keteranganKontrak(
                                                            row.berkontrak,
                                                            row.kontrak,
                                                        );
                                                        return (
                                                            <TableRow key={row.id}>
                                                                <TableCell className="sticky left-0 z-10 w-12 min-w-[3rem] bg-background text-center text-muted-foreground">
                                                                    {nomorAwal + index}
                                                                </TableCell>
                                                                <TableCell className="sticky left-12 z-10 min-w-[220px] max-w-[220px] break-words bg-background font-medium sm:min-w-[280px] sm:max-w-none">
                                                                    <div>
                                                                        <Link
                                                                            to="/pekerjaan/$id"
                                                                            params={{ id: String(row.id) }}
                                                                            className="hover:text-primary hover:underline"
                                                                        >
                                                                            {row.nama_paket}
                                                                        </Link>
                                                                        {keterangan.length > 0 ? (
                                                                            keterangan.map((baris) => (
                                                                                <p
                                                                                    key={baris}
                                                                                    className="text-xs font-normal text-muted-foreground"
                                                                                >
                                                                                    {baris}
                                                                                </p>
                                                                            ))
                                                                        ) : (
                                                                            <p className="text-xs font-normal italic text-muted-foreground">
                                                                                Belum berkontrak
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="min-w-[180px] text-sm text-muted-foreground">
                                                                    {row.kegiatan?.nama_sub_kegiatan || '-'}
                                                                </TableCell>
                                                                {grupTampil.flatMap((grup, indexGrup) => {
                                                                    const kolom = kolomTerlihatPerGrup[grup];
                                                                    if (kolom.length === 0) {
                                                                        return [
                                                                            <TableCell
                                                                                key={`${grup}-kosong`}
                                                                                className={`text-center text-muted-foreground ${indexGrup > 0 ? 'border-l-2' : ''}`}
                                                                            >
                                                                                —
                                                                            </TableCell>,
                                                                        ];
                                                                    }
                                                                    return kolom.map((col, indexKolom) =>
                                                                        renderSelItem(
                                                                            row,
                                                                            grup,
                                                                            col,
                                                                            indexGrup > 0 && indexKolom === 0,
                                                                        ),
                                                                    );
                                                                })}
                                                                <TableCell>
                                                                    <div className="space-y-0.5">
                                                                        <p className="text-sm">
                                                                            {formatDateTime(row.last_updated_at)}
                                                                        </p>
                                                                        <p className="text-xs text-muted-foreground">
                                                                            {row.last_updated_by_name || '-'}
                                                                        </p>
                                                                    </div>
                                                                </TableCell>
                                                            </TableRow>
                                                        );
                                                    })}
                                                </TableBody>
                                            </Table>
                                        </div>

                                        {totalPages > 1 && (
                                            <div className="mt-4 flex justify-end">
                                                {renderPagination(currentPage, totalPages, setCurrentPage)}
                                            </div>
                                        )}
                                    </>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <CardTitle className="flex items-center gap-2">
                                        <History className="h-5 w-5" />
                                        History Perubahan
                                    </CardTitle>
                                    <p className="text-sm text-muted-foreground">{historyTotal} entri</p>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="relative max-w-md">
                                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        placeholder="Cari paket, kolom, atau nama user..."
                                        value={historySearch}
                                        onChange={(e) => setHistorySearch(e.target.value)}
                                        className="pl-10"
                                    />
                                </div>

                                {historyLoading ? (
                                    <div className="flex items-center justify-center py-10">
                                        <RefreshCw className="h-7 w-7 animate-spin text-muted-foreground" />
                                    </div>
                                ) : historyItems.length === 0 ? (
                                    <div className="text-center py-10 text-muted-foreground">
                                        <p>Belum ada history perubahan checklist.</p>
                                        <p className="text-sm">
                                            Perubahan akan tercatat setiap kali checkbox diubah.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="overflow-x-auto">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead className="min-w-[160px]">Waktu</TableHead>
                                                        <TableHead className="min-w-[220px]">Pekerjaan</TableHead>
                                                        <TableHead className="min-w-[140px]">Kolom Checklist</TableHead>
                                                        <TableHead className="min-w-[100px]">Status</TableHead>
                                                        <TableHead className="min-w-[160px]">Diubah Oleh</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {historyItems.map((item) => (
                                                        <TableRow key={item.id}>
                                                            <TableCell className="whitespace-nowrap text-sm">
                                                                {formatDateTime(item.created_at)}
                                                            </TableCell>
                                                            <TableCell>
                                                                <div>
                                                                    <p className="font-medium text-sm">
                                                                        {item.pekerjaan_nama || '-'}
                                                                    </p>
                                                                    {item.kegiatan && (
                                                                        <p className="text-xs text-muted-foreground">
                                                                            {item.kegiatan}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="text-sm">
                                                                {item.checklist_item_name || '-'}
                                                            </TableCell>
                                                            <TableCell>
                                                                {item.is_checked ? (
                                                                    <Badge className="bg-green-600 hover:bg-green-600">
                                                                        Dicentang
                                                                    </Badge>
                                                                ) : (
                                                                    <Badge variant="secondary">Dibatalkan</Badge>
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <div>
                                                                    <p className="text-sm font-medium">
                                                                        {item.user_name || '-'}
                                                                    </p>
                                                                    {item.user_email && (
                                                                        <p className="text-xs text-muted-foreground">
                                                                            {item.user_email}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>

                                        {historyTotalPages > 1 && (
                                            <div className="flex justify-end">
                                                {renderPagination(historyPage, historyTotalPages, setHistoryPage)}
                                            </div>
                                        )}
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </>
                )}
            </div>
        </PageContainer>
    );
}
