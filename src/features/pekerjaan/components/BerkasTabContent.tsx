import { useEffect, useMemo, useState } from 'react';
import type { Berkas, BerkasResponse } from '@/features/berkas/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Pencil, Trash2, Loader2, Download, FileText, Eye, FileDown, ChevronDown, FileType, Search, FileArchive } from 'lucide-react';
import { toast } from 'sonner';
import EmbeddedBerkasForm from './EmbeddedBerkasForm';
import { DocumentPreviewModal } from '@/components/shared/DocumentPreviewModal';
import { namaUnduhBerkas, resolveBerkasFileName } from '@/features/documents/lib/resolve-berkas-file-name';
import { useBerkasList, useDeleteBerkas, useKompresBerkas } from '@/features/berkas/hooks/useBerkas';
import {
    bisaKompresBerkas,
    formatHasilKompres,
    formatUkuranBerkas,
    pesanErrorKompres,
} from '@/features/berkas/lib/kompres-berkas';
import {
    bolehKelolaBerkas,
    isBerkasMirror,
    KETERANGAN_BERKAS_MIRROR,
    LABEL_BERKAS_DARI_KONTRAK,
} from '@/features/berkas/lib/berkas-mirror';
import { Link } from '@tanstack/react-router';
import { ListPagination } from '@/components/shared/ListPagination';
import { downloadBffApiFile, safeDownloadFilename } from '@/lib/download-file';
import { normalizeStorageUrl } from '@/features/foto/lib/foto-url';
import { unduhXlsxSebagaiPdf } from '../lib/export-xlsx-pdf';
import {
    getPengawasVisibleBerkasJuduls,
    matchesPengawasSharedBerkasJudul,
    useAppSettings,
} from '@/features/settings/api';
import { useAuthStore } from '@/stores/auth-stores';

interface BerkasTabContentProps {
    pekerjaanId: number;
    namaPaket?: string;
}

const FIELD_ROLES = new Set(['pengawas', 'konsultan_pengawas']);
const PRIVILEGED_ROLES = new Set(['admin', 'manager', 'super-admin', 'operator']);

function isFieldPengawasOnly(roles: string[] | undefined): boolean {
    if (!roles?.length) return false;
    const hasField = roles.some((r) => FIELD_ROLES.has(r));
    const hasPrivileged = roles.some((r) => PRIVILEGED_ROLES.has(r));
    return hasField && !hasPrivileged;
}

export default function BerkasTabContent({ pekerjaanId, namaPaket }: BerkasTabContentProps) {
    const [downloadingZip, setDownloadingZip] = useState(false);
    const [editingFile, setEditingFile] = useState<Berkas | null>(null);
    const [previewingFile, setPreviewingFile] = useState<Berkas | null>(null);
    const [kompresTarget, setKompresTarget] = useState<Berkas | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [searchQuery, setSearchQuery] = useState('');
    const debouncedSearch = useDebounce(searchQuery, 300);

    const userRoles = useAuthStore((s) => s.auth.user?.roles ?? []);
    const fieldOnly = isFieldPengawasOnly(userRoles);
    const { data: settingsData } = useAppSettings({ enabled: true });
    const sharedJuduls = useMemo(
        () => getPengawasVisibleBerkasJuduls(settingsData?.data),
        [settingsData?.data],
    );

    const { data, isLoading, isError, refetch } = useBerkasList({
        pekerjaan_id: pekerjaanId,
        page: currentPage,
        search: debouncedSearch,
    });
    const deleteMutation = useDeleteBerkas();
    const kompresMutation = useKompresBerkas();
    const mengompresId = kompresMutation.isPending ? kompresMutation.variables : null;

    const berkasList = data?.data ?? [];
    const totalUkuran = (data as BerkasResponse | undefined)?.meta?.total_size;
    const totalPages = data?.meta?.last_page ?? 1;
    const meta = data?.meta ? {
        from: data.meta.from,
        to: data.meta.to,
        total: data.meta.total,
        label: 'berkas',
    } : undefined;

    useEffect(() => {
        if (isError) {
            toast.error('Gagal memuat data berkas');
        }
    }, [isError]);

    const handleSearchChange = (value: string) => {
        setSearchQuery(value);
        setCurrentPage(1);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleBerkasSuccess = () => {
        setEditingFile(null);
        refetch();
    };

    const handleDelete = (id: number) => {
        deleteMutation.mutate(id);
    };

    /** Kompres PDF satu berkas; hasil menimpa file asli di server. */
    const handleKompres = (berkas: Berkas) => {
        setKompresTarget(null);
        kompresMutation.mutate(berkas.id, {
            onSuccess: (hasil) => {
                const kompres = hasil.kompres;
                if (kompres.status === 'terkompres') {
                    toast.success(
                        `Berkas terkompres: ${formatHasilKompres(kompres.ukuran_awal, kompres.ukuran_akhir, kompres.hemat_persen)}`,
                    );
                } else {
                    toast.info(kompres.alasan || 'Berkas tidak diganti, file asli tetap.');
                }
                void refetch();
            },
            onError: (error) => {
                toast.error(pesanErrorKompres(error));
            },
        });
    };


    const handleDownload = (berkas: Berkas) => {
        // Nama unduhan memakai nama asli saat upload. Berkas lama tanpa nama asli memakai nama dari URL.
        const link = document.createElement('a');
        link.href = normalizeStorageUrl(berkas.berkas_url);
        link.download = safeDownloadFilename(
            namaUnduhBerkas(berkas),
            `berkas_${berkas.id}`,
        );
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleDownloadAllZip = (format: 'original' | 'pdf' = 'original') => {
        // Browser-native stream to disk — never fetch()+blob() (OOMs on large packages).
        try {
            setDownloadingZip(true);
            const suffix = format === 'pdf' ? '_PDF' : '';
            const zipName = safeDownloadFilename(
                namaPaket
                    ? `${namaPaket}${suffix}.zip`
                    : `berkas_${pekerjaanId}${suffix}.zip`,
                `berkas_${pekerjaanId}.zip`,
            );

            downloadBffApiFile(`/pekerjaan/${pekerjaanId}/download-all-berkas`, {
                params: { format },
                filename: zipName,
            });

            toast.success(
                format === 'pdf'
                    ? 'Unduhan ZIP (Semua PDF) dimulai — file besar di-stream ke disk'
                    : 'Unduhan ZIP (File Asli) dimulai — file besar di-stream ke disk',
            );
        } catch (error) {
            console.error('Failed to download zip:', error);
            toast.error('Gagal memulai unduhan ZIP berkas');
        } finally {
            // Native download continues in the browser; UI unlocks quickly.
            window.setTimeout(() => setDownloadingZip(false), 1200);
        }
    };

    const [exportingPdf, setExportingPdf] = useState<number | null>(null);

    const isBerkasExcel = (berkas: Berkas) =>
        /\.xlsx?$/i.test(namaUnduhBerkas(berkas));

    /** Berkas Excel dicetak di browser: semua sheet, layout A4. */
    const handleExportXlsxPdf = async (berkas: Berkas) => {
        setExportingPdf(berkas.id);
        try {
            await unduhXlsxSebagaiPdf(berkas);
            toast.success('PDF berkas Excel berhasil dibuat');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Gagal membuat PDF dari berkas Excel');
        } finally {
            setExportingPdf(null);
        }
    };

    const handleExportPdf = (id: number, jenisDokumen: string) => {
        try {
            setExportingPdf(id);
            downloadBffApiFile(`/berkas/${id}/export-pdf`, {
                filename: safeDownloadFilename(`${jenisDokumen}.pdf`, `berkas_${id}.pdf`),
            });
            toast.success('Ekspor PDF dimulai');
        } catch (error) {
            console.error('Failed to export PDF:', error);
            toast.error('Gagal mengekspor ke PDF. Pastikan server mendukung fitur ini.');
        } finally {
            window.setTimeout(() => setExportingPdf(null), 1200);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Form Upload/Edit Berkas */}
            <EmbeddedBerkasForm
                pekerjaanId={pekerjaanId}
                onSuccess={handleBerkasSuccess}
                initialData={editingFile}
                onCancel={() => setEditingFile(null)}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-8">
                <div className="space-y-1">
                    <h3 className="text-lg font-semibold">Daftar Berkas</h3>
                    {totalUkuran != null && totalUkuran > 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Total ukuran berkas pekerjaan ini:{' '}
                            <span className="font-medium text-foreground">{formatUkuranBerkas(totalUkuran)}</span>
                        </p>
                    ) : null}
                    {fieldOnly && sharedJuduls.length > 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Termasuk berkas bersama:{' '}
                            <span className="font-medium text-foreground">{sharedJuduls.join(', ')}</span>
                            {' '}(diaktifkan di Pengaturan).
                        </p>
                    ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Cari jenis dokumen..."
                            value={searchQuery}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            className="pl-10"
                        />
                    </div>
                    {berkasList.length > 0 && (
                        <>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        disabled={downloadingZip}
                                        variant="outline"
                                        className="flex items-center gap-2"
                                    >
                                        {downloadingZip ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <Download className="h-4 w-4" />
                                        )}
                                        Download Semua
                                        <ChevronDown className="h-4 w-4 opacity-50" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => handleDownloadAllZip('original')} className="cursor-pointer">
                                        <Download className="h-4 w-4 mr-2" />
                                        Download File Asli (ZIP)
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleDownloadAllZip('pdf')} className="cursor-pointer text-red-600 focus:text-red-600">
                                        <FileType className="h-4 w-4 mr-2" />
                                        Download Format PDF (ZIP)
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </>
                    )}
                </div>
            </div>

            {/* Tabel Berkas */}
            <div className="rounded-md border overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Jenis Dokumen</TableHead>
                            <TableHead>File</TableHead>
                            <TableHead className="text-right">Ukuran</TableHead>
                            <TableHead>Tanggal Upload</TableHead>
                            <TableHead className="text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {berkasList.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                    Tidak ada berkas. Gunakan form di atas untuk upload berkas.
                                </TableCell>
                            </TableRow>
                        ) : (
                            berkasList.map((berkas) => {
                                // Mirror satu sumber: berkas kontrak tampil di semua
                                // pekerjaan terkait; edit/hapus hanya dari halaman
                                // kontrak bila pekerjaan sumbernya bukan pekerjaan ini.
                                const mirror = isBerkasMirror(berkas, pekerjaanId);
                                const bolehKelola = bolehKelolaBerkas(berkas, pekerjaanId);
                                return (
                                <TableRow key={berkas.id}>
                                    <TableCell className="font-medium">
                                        <div className="flex items-center gap-2">
                                            <FileText className="h-4 w-4 text-muted-foreground" />
                                            <div className="flex min-w-0 flex-col">
                                                <span>{berkas.jenis_dokumen}</span>
                                                {berkas.original_name ? (
                                                    <span className="truncate text-xs font-normal text-muted-foreground" title={berkas.original_name}>
                                                        {berkas.original_name}
                                                    </span>
                                                ) : null}
                                                {mirror && !bolehKelola ? (
                                                    berkas.kontrak_id ? (
                                                        <Link
                                                            to="/kontrak/$id"
                                                            params={{ id: String(berkas.kontrak_id) }}
                                                            className="text-xs font-normal text-muted-foreground underline-offset-2 hover:underline"
                                                        >
                                                            {KETERANGAN_BERKAS_MIRROR}
                                                        </Link>
                                                    ) : (
                                                        <span className="text-xs font-normal text-muted-foreground">
                                                            {KETERANGAN_BERKAS_MIRROR}
                                                        </span>
                                                    )
                                                ) : null}
                                            </div>
                                            {matchesPengawasSharedBerkasJudul(berkas.jenis_dokumen, sharedJuduls) ? (
                                                <Badge variant="secondary" className="text-[10px] font-semibold uppercase tracking-wide">
                                                    Bersama
                                                </Badge>
                                            ) : null}
                                            {mirror ? (
                                                <Badge variant="outline" className="text-[10px] font-semibold uppercase tracking-wide">
                                                    {LABEL_BERKAS_DARI_KONTRAK}
                                                </Badge>
                                            ) : null}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Button 
                                            variant="link" 
                                            className="h-auto p-0 text-primary flex items-center gap-1.5"
                                            onClick={() => setPreviewingFile(berkas)}
                                        >
                                            <Eye className="h-4 w-4" />
                                            Pratinjau
                                        </Button>
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                                        {formatUkuranBerkas(berkas.size) || '—'}
                                    </TableCell>
                                    <TableCell>
                                        {new Date(berkas.created_at).toLocaleDateString('id-ID', {
                                            year: 'numeric',
                                            month: 'long',
                                            day: 'numeric',
                                        })}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    isBerkasExcel(berkas)
                                                        ? handleExportXlsxPdf(berkas)
                                                        : handleExportPdf(berkas.id, berkas.jenis_dokumen)
                                                }
                                                disabled={exportingPdf === berkas.id}
                                                title={isBerkasExcel(berkas) ? 'Export ke PDF (semua sheet, A4)' : 'Export ke PDF'}
                                            >
                                                {exportingPdf === berkas.id ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <FileDown className="h-4 w-4 text-red-500" />
                                                )}
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleDownload(berkas)}
                                            >
                                                <Download className="h-4 w-4" />
                                            </Button>
                                            {bisaKompresBerkas(berkas, pekerjaanId) ? (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => setKompresTarget(berkas)}
                                                    disabled={mengompresId != null}
                                                    title="Kompres PDF (timpa file asli)"
                                                >
                                                    {mengompresId === berkas.id ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <FileArchive className="h-4 w-4" />
                                                    )}
                                                </Button>
                                            ) : null}
                                            {bolehKelola ? (
                                                <>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => {
                                                    setEditingFile(berkas);
                                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                                }}
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="icon">
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>Hapus Berkas</AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            Apakah Anda yakin ingin menghapus berkas ini? Tindakan ini tidak dapat dibatalkan.
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Batal</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDelete(berkas.id)}>
                                                            Hapus
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                                </>
                                            ) : null}
                                        </div>
                                    </TableCell>
                                </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            {totalPages > 1 && (
                <ListPagination
                    page={currentPage}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                    meta={meta}
                />
            )}

            <AlertDialog
                open={kompresTarget != null}
                onOpenChange={(open) => {
                    if (!open) setKompresTarget(null);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Kompres Berkas</AlertDialogTitle>
                        <AlertDialogDescription asChild>
                            <div className="space-y-2">
                                <p>
                                    <span className="font-medium text-foreground">
                                        {kompresTarget?.original_name || kompresTarget?.jenis_dokumen}
                                    </span>
                                    {kompresTarget?.size ? (
                                        <> — ukuran sekarang {formatUkuranBerkas(kompresTarget.size)}.</>
                                    ) : null}
                                </p>
                                <p>
                                    Gambar di atas 400 dpi diturunkan ke 200 dpi dan di-encode
                                    ulang JPEG kualitas 75; metadata tidak dibuang. Hasil kompres
                                    menimpa file asli dan tidak bisa dikembalikan. Bila hematnya
                                    di bawah 5%, file asli tidak diganti.
                                </p>
                                {kompresTarget?.kontrak_id ? (
                                    <p>
                                        Berkas ini terikat kontrak, jadi hasil kompres berlaku
                                        untuk semua pekerjaan anggota kontrak.
                                    </p>
                                ) : null}
                            </div>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                if (kompresTarget) handleKompres(kompresTarget);
                            }}
                        >
                            Kompres
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <DocumentPreviewModal
                isOpen={!!previewingFile}
                onClose={() => setPreviewingFile(null)}
                url={previewingFile?.berkas_url ?? ''}
                title={previewingFile?.jenis_dokumen}
                fileName={previewingFile ? resolveBerkasFileName(previewingFile) : undefined}
                mediaId={previewingFile?.media_id ?? undefined}
                onDocumentSaved={() => {
                    void refetch();
                }}
            />
        </div>
    );
}