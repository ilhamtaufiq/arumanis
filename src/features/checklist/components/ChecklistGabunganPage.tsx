import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Download, FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import PageContainer from '@/components/layout/page-container';
import { useAppSettingsValues } from '@/hooks/use-app-settings';
import { useMenuPermissionStore } from '@/stores/menu-permission-store';
import {
    exportChecklistExcel,
    exportChecklistGabunganExcel,
    exportChecklistGabunganPdf,
    exportChecklistPdf,
} from '../api/checklist';
import {
    searchTabChecklist,
    tabChecklistAktif,
    tabChecklistTersedia,
    type TabChecklist,
} from '../lib/checklist-tab';
import ChecklistPage from './ChecklistPage';
import PostPekerjaanPage from '@/features/post-pekerjaan/components/PostPekerjaanPage';
import {
    exportPostPekerjaanExcel,
    exportPostPekerjaanPdf,
} from '@/features/post-pekerjaan/api/post-pekerjaan';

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
 * Halaman Checklist Pekerjaan gabungan: tab Checklist (semua paket) dan
 * tab Post Pekerjaan (hanya yang sudah berkontrak). Kedua tabel tetap
 * terpisah; yang digabung hanya menu, header, filter, dan export.
 * Tab yang tampil mengikuti izin menu lama (`checklist`/`post_pekerjaan`).
 */
export default function ChecklistGabunganPage({ tab }: { tab: TabChecklist }) {
    const navigate = useNavigate();
    const { tahunAnggaran } = useAppSettingsValues();

    const isLoaded = useMenuPermissionStore((state) => state.isLoaded);
    // Berlangganan daftar izin/role supaya render ulang saat izin selesai
    // dimuat; canAccessMenu sendiri referensinya tetap.
    const allowedMenus = useMenuPermissionStore((state) => state.allowedMenus);
    const userRoles = useMenuPermissionStore((state) => state.userRoles);
    const canAccessMenu = useMenuPermissionStore((state) => state.canAccessMenu);
    void allowedMenus;
    void userRoles;

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [kegiatanId, setKegiatanId] = useState<number | undefined>();
    const [exporting, setExporting] = useState<JenisExport | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search), 500);
        return () => clearTimeout(timer);
    }, [search]);

    const izin = {
        checklist: canAccessMenu('checklist'),
        post: canAccessMenu('post_pekerjaan'),
    };
    const tabsTersedia = tabChecklistTersedia(izin);
    const tabAktif = isLoaded ? tabChecklistAktif(tab, izin) : null;

    // URL meminta tab yang tidak diizinkan (atau bawaan checklist untuk
    // pengguna hanya-izin-post): samakan URL dengan tab yang benar-benar
    // tampil, tanpa menambah riwayat browser.
    useEffect(() => {
        if (!isLoaded || !tabAktif || tabAktif === tab) return;
        void navigate({
            to: '/checklist',
            search: searchTabChecklist(tabAktif),
            replace: true,
        });
    }, [isLoaded, tabAktif, tab, navigate]);

    const pindahTab = (value: string) => {
        const berikut = value === 'post' ? 'post' : 'checklist';
        if (berikut === tabAktif) return;
        void navigate({ to: '/checklist', search: searchTabChecklist(berikut) });
    };

    // Export checklist/post mengikuti filter tab yang sedang dipakai,
    // sama seperti export checklist sebelumnya. Export gabungan mengikuti
    // perilaku kartu Laporan: hanya tahun anggaran aktif.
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

    const filterBersama = {
        search,
        onSearchChange: setSearch,
        debouncedSearch,
        kegiatanId,
        onKegiatanChange: setKegiatanId,
    };

    return (
        <PageContainer>
            <div className="space-y-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Checklist Pekerjaan</h1>
                        <p className="text-muted-foreground">
                            Lacak kelengkapan checklist semua paket dan penyelesaian post
                            pekerjaan yang sudah berkontrak
                        </p>
                    </div>
                    {tabAktif && (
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
                ) : !tabAktif ? (
                    <div className="py-12 text-center text-muted-foreground">
                        <p>Anda tidak memiliki izin menu Checklist Pekerjaan maupun Post Pekerjaan.</p>
                        <p className="text-sm">Hubungi admin untuk meminta akses menu.</p>
                    </div>
                ) : (
                    <>
                        <Tabs value={tabAktif} onValueChange={pindahTab}>
                            <TabsList>
                                {tabsTersedia.includes('checklist') && (
                                    <TabsTrigger value="checklist">Checklist</TabsTrigger>
                                )}
                                {tabsTersedia.includes('post') && (
                                    <TabsTrigger value="post">Post Pekerjaan</TabsTrigger>
                                )}
                            </TabsList>
                        </Tabs>

                        {tabAktif === 'checklist' ? (
                            <ChecklistPage {...filterBersama} />
                        ) : (
                            <PostPekerjaanPage {...filterBersama} />
                        )}
                    </>
                )}
            </div>
        </PageContainer>
    );
}
