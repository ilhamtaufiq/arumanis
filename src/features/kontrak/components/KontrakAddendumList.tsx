import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ArrowUpDown, FileDown, FileText, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { exportKontrakAddendumsCsv, exportKontrakAddendumsJson, getAllKontrakAddendums, getKontrakAddendumRegisterGaps } from '../api/kontrak';
import { getApiErrorMessage } from '@/lib/api-error-message';
import {
    deltaNilaiAddendum,
    formatDeltaNilai,
    formatRupiahAddendum,
    formatTanggalAddendum,
    KELAS_STATUS_ADDENDUM,
    labelJenisAddendum,
    labelStatusAddendum,
    petakanBarisExportAddendum,
} from '../lib/addendum-utils';
import type { KontrakAddendum, KontrakAddendumRegisterGap } from '../types';
import { useAuthStore } from '@/stores/auth-stores';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { SearchInput } from '@/components/shared/SearchInput';
import { TableSkeleton } from '@/components/shared/TableSkeleton';
import { orEmpty } from '@/lib/utils';
import { cetakRekapAddendum, exportRekapAddendum } from '../lib/addendum-export';

export type AddendumListSearch = {
    q?: string;
    status?: string;
    page?: number;
    sort?: string;
    direction?: 'asc' | 'desc';
    tahun?: string;
};

type Props = {
    search: AddendumListSearch;
    onSearchChange: (patch: Partial<AddendumListSearch>) => void;
};

const STATUS_FILTER = ['draft', 'diajukan', 'diproses', 'disetujui', 'ditolak'] as const;

function pekerjaansDari(kontrak?: KontrakAddendum['kontrak']) {
    return kontrak?.pekerjaans?.length
        ? kontrak.pekerjaans
        : (kontrak?.pekerjaan ? [kontrak.pekerjaan] : []);
}

/**
 * Filter register-gap di klien mengikuti pencarian dan tahun backend pada
 * counts daftar: nomor register, nama paket (termasuk pivot), penyedia, dan
 * tahun tanggal register. Endpoint register-gaps sendiri tanpa parameter.
 */
function filterGapItems(gaps: KontrakAddendumRegisterGap[], search: string, tahun?: string) {
    return gaps.filter((gap) => {
        if (tahun && !gap.tanggal_register?.startsWith(tahun)) return false;
        if (!search) return true;
        const query = search.toLowerCase();
        const pekerjaans = gap.pekerjaans?.length ? gap.pekerjaans : (gap.pekerjaan ? [gap.pekerjaan] : []);
        return [
            gap.nomor_register,
            gap.penyedia?.nama,
            ...pekerjaans.map((p) => p.nama_paket),
        ].some((value) => value?.toLowerCase().includes(query));
    });
}

function SelPekerjaan({ pekerjaans }: { pekerjaans: Array<{ id: number; nama_paket: string; kode_rekening?: string | null }> }) {
    if (pekerjaans.length === 0) return <>—</>;
    return (
        <>
            {pekerjaans.length > 1 && (
                <Badge variant="outline" className="mb-1 bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20">
                    Konsolidasi ({pekerjaans.length} paket)
                </Badge>
            )}
            <div className="space-y-1">
                {pekerjaans.map((p, idx) => (
                    <div key={`${p.id}-${idx}`}>
                        <div className="font-medium break-words">{p.nama_paket}</div>
                        <div className="text-xs text-muted-foreground break-all">{p.kode_rekening || '—'}</div>
                    </div>
                ))}
            </div>
        </>
    );
}

function SelNilai({ sebelum, sesudah }: { sebelum?: number | null; sesudah?: number | null }) {
    const delta = deltaNilaiAddendum(sebelum, sesudah);
    return (
        <div className="space-y-0.5 text-right">
            <div className="whitespace-nowrap">
                {formatRupiahAddendum(sebelum)} → {formatRupiahAddendum(sesudah)}
            </div>
            <div className={`text-xs whitespace-nowrap ${delta.tidakBerubah ? 'text-muted-foreground' : delta.selisih !== null && delta.selisih > 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                {formatDeltaNilai(delta)}
            </div>
        </div>
    );
}

export default function KontrakAddendumList({ search, onSearchChange }: Props) {
    const user = useAuthStore((state) => state.auth.user);
    const isAdmin = Boolean(user?.roles?.includes('admin'));
    const currentPage = search.page ?? 1;
    const query = search.q ?? '';
    const status = search.status ?? 'all';
    const sort = search.sort ?? 'tanggal_addendum';
    const direction = search.direction ?? 'desc';
    const tahun = search.tahun;

    const params = useMemo(() => ({
        page: currentPage,
        search: query || undefined,
        status,
        sort,
        direction,
        tahun,
    }), [currentPage, query, status, sort, direction, tahun]);

    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['kontrak-addendums', params],
        queryFn: () => getAllKontrakAddendums(params),
    });

    const { data: registerGaps, error: gapError, refetch: refetchGaps } = useQuery({
        queryKey: ['kontrak-addendums', 'register-gaps'],
        queryFn: getKontrakAddendumRegisterGaps,
        enabled: isAdmin,
    });

    const addendums = data?.data ?? [];
    const gapItems = orEmpty(registerGaps?.items);
    const totalPages = data?.meta?.last_page ?? 1;
    const totalHasil = data?.meta?.total ?? addendums.length;
    // counts backend per status, menghormati search dan tahun.
    const counts = data?.counts;

    const showGapRows = isAdmin && currentPage === 1 && (status === 'all' || status === 'perlu_dilengkapi');
    const visibleGapItems = useMemo(
        () => (showGapRows ? filterGapItems(gapItems, query, tahun) : []),
        [showGapRows, gapItems, query, tahun],
    );
    const showRegularRows = status !== 'perlu_dilengkapi';
    // Pencarian server apa adanya (nomor, alasan, nama paket termasuk pivot
    // konsolidasi, penyedia); jangan disaring lagi di klien agar baris yang
    // cocok lewat alasan tidak hilang.
    const regularRows = showRegularRows ? addendums : [];
    const hasRows = visibleGapItems.length > 0 || regularRows.length > 0;
    const adaFilter = Boolean(query) || status !== 'all' || Boolean(tahun);
    const resetFilter = () => onSearchChange({ q: undefined, status: undefined, tahun: undefined, page: undefined });
    const tahunPilihan = useMemo(() => {
        const sekarang = new Date().getFullYear();
        return Array.from({ length: 8 }, (_, i) => String(sekarang + 1 - i));
    }, []);

    const toggleSort = (kolom: string) => {
        if (sort === kolom) {
            onSearchChange({ direction: direction === 'asc' ? 'desc' : 'asc', page: undefined });
        } else {
            onSearchChange({ sort: kolom, direction: 'desc', page: undefined });
        }
    };

    const ikonSort = (kolom: string) => {
        if (sort !== kolom) return <ArrowUpDown className="ml-1 inline h-3.5 w-3.5" aria-hidden />;
        return direction === 'asc'
            ? <ArrowUp className="ml-1 inline h-3.5 w-3.5" aria-hidden />
            : <ArrowDown className="ml-1 inline h-3.5 w-3.5" aria-hidden />;
    };

    const [menyiapkanRekap, setMenyiapkanRekap] = useState(false);

    // Rekap mengikuti pencarian, filter status, dan tahun yang aktif, diambil
    // dari endpoint export backend tanpa pagination (maks 10000 baris), bukan
    // daftar per_page yang dibatasi 100 baris. CSV langsung dari backend;
    // Excel dan cetak disiapkan di klien dari format JSON endpoint yang sama.
    const siapkanRekap = async (mode: 'csv' | 'excel' | 'cetak') => {
        setMenyiapkanRekap(true);
        try {
            const filter = { status, tahun, search: query || undefined };
            const labelStatus = status === 'all' ? 'semua-status' : status;
            if (mode === 'csv') {
                const { blob, truncated } = await exportKontrakAddendumsCsv(filter);
                const url = URL.createObjectURL(blob);
                const tautan = document.createElement('a');
                tautan.href = url;
                tautan.download = `rekap-addendum-${labelStatus}.csv`;
                tautan.click();
                URL.revokeObjectURL(url);
                if (truncated) {
                    toast.warning('Rekap melebihi 10000 baris dan terpotong di batas server. Persempit filter untuk export lengkap.');
                } else {
                    toast.success('Rekap addendum diexport ke CSV.');
                }
                return;
            }
            const hasil = await exportKontrakAddendumsJson(filter);
            const { addendums: rows, gaps } = petakanBarisExportAddendum(hasil.data ?? []);
            if (hasil.truncated) {
                toast.warning('Rekap melebihi 10000 baris dan terpotong di batas server. Persempit filter untuk export lengkap.');
            }
            if (mode === 'excel') {
                await exportRekapAddendum(rows, gaps, `rekap-addendum-${labelStatus}.xlsx`);
                toast.success(`Rekap addendum diexport: ${rows.length} addendum${gaps.length ? ` dan ${gaps.length} perlu dilengkapi` : ''}.`);
            } else if (!cetakRekapAddendum(rows, gaps, `Rekap Addendum Kontrak (${status === 'all' ? 'Semua Status' : labelStatusAddendum(status)})`)) {
                toast.error('Jendela cetak diblokir peramban. Izinkan pop-up untuk mencetak rekap.');
            }
        } catch (err) {
            toast.error(getApiErrorMessage(err, 'Gagal menyiapkan rekap addendum'));
        } finally {
            setMenyiapkanRekap(false);
        }
    };

    const hitunganStatus = (nilai: string): number | null => {
        if (counts && typeof counts[nilai] === 'number') return counts[nilai] as number;
        if (nilai === 'perlu_dilengkapi') return filterGapItems(gapItems, query, tahun).length;
        return null;
    };

    return (
        <>
            <Header />
            <Main>
                <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Addendum Kontrak</h1>
                        <p className="text-muted-foreground">
                            Pantau seluruh versi addendum dari kontrak pekerjaan.
                            Alur: Draft → Diajukan → Diproses → Disetujui atau Ditolak.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Select
                            value={tahun ?? 'all'}
                            onValueChange={(value) => onSearchChange({
                                tahun: value === 'all' ? undefined : value,
                                page: undefined,
                            })}
                        >
                            <SelectTrigger className="w-[160px]" aria-label="Filter tahun addendum">
                                <SelectValue placeholder="Semua Tahun" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Tahun</SelectItem>
                                {tahunPilihan.map((nilai) => (
                                    <SelectItem key={nilai} value={nilai}>{nilai}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select
                            value={status}
                            onValueChange={(value) => onSearchChange({
                                status: value === 'all' ? undefined : value,
                                page: undefined,
                            })}
                        >
                            <SelectTrigger className="w-[200px]" aria-label="Filter status addendum">
                                <SelectValue placeholder="Semua Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Status</SelectItem>
                                {isAdmin && (
                                    <SelectItem value="perlu_dilengkapi">
                                        {labelStatusAddendum('perlu_dilengkapi')}
                                        {hitunganStatus('perlu_dilengkapi') !== null ? ` (${hitunganStatus('perlu_dilengkapi')})` : ''}
                                    </SelectItem>
                                )}
                                {STATUS_FILTER.map((nilai) => (
                                    <SelectItem key={nilai} value={nilai}>
                                        {labelStatusAddendum(nilai)}
                                        {hitunganStatus(nilai) !== null ? ` (${hitunganStatus(nilai)})` : ''}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <Card>
                    <CardHeader className="space-y-4">
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            Daftar Addendum
                        </CardTitle>
                        <SearchInput
                            defaultValue={query}
                            onSearch={(value) => onSearchChange({ q: value || undefined, page: undefined })}
                        />
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
                            <span>
                                {status === 'perlu_dilengkapi'
                                    ? `${visibleGapItems.length} addendum perlu dilengkapi`
                                    : `${totalHasil} hasil${visibleGapItems.length > 0 ? ` dan ${visibleGapItems.length} perlu dilengkapi` : ''}`}
                            </span>
                            {counts && STATUS_FILTER.map((nilai) => (
                                typeof counts[nilai] === 'number' ? (
                                    <Badge key={nilai} variant="outline" className={KELAS_STATUS_ADDENDUM[nilai]}>
                                        {labelStatusAddendum(nilai)}: {counts[nilai]}
                                    </Badge>
                                ) : null
                            ))}
                            {isAdmin && (hitunganStatus('perlu_dilengkapi') ?? 0) > 0 && (
                                <Badge variant="outline" className={KELAS_STATUS_ADDENDUM.perlu_dilengkapi}>
                                    {labelStatusAddendum('perlu_dilengkapi')}: {hitunganStatus('perlu_dilengkapi')}
                                </Badge>
                            )}
                            {adaFilter && (
                                <Button variant="outline" size="sm" onClick={resetFilter}>
                                    Reset pencarian dan filter
                                </Button>
                            )}
                            <span className="ml-auto flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={menyiapkanRekap || !hasRows}
                                    onClick={() => void siapkanRekap('csv')}
                                >
                                    <FileDown className="mr-1.5 h-3.5 w-3.5" />
                                    {menyiapkanRekap ? 'Menyiapkan…' : 'Export CSV'}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={menyiapkanRekap || !hasRows}
                                    onClick={() => void siapkanRekap('excel')}
                                >
                                    <FileDown className="mr-1.5 h-3.5 w-3.5" />
                                    {menyiapkanRekap ? 'Menyiapkan…' : 'Export Excel'}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={menyiapkanRekap || !hasRows}
                                    onClick={() => void siapkanRekap('cetak')}
                                >
                                    <Printer className="mr-1.5 h-3.5 w-3.5" />
                                    Cetak Rekap
                                </Button>
                            </span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <TableSkeleton columns={7} rows={10} />
                        ) : error ? (
                            <div className="py-12 text-center">
                                <p className="font-medium text-destructive">
                                    {getApiErrorMessage(error, 'Daftar addendum gagal dimuat.')}
                                </p>
                                <Button variant="outline" className="mt-4" onClick={() => void refetch()}>
                                    Coba lagi
                                </Button>
                            </div>
                        ) : !hasRows ? (
                            <div className="py-12 text-center text-muted-foreground">
                                {gapError && status === 'perlu_dilengkapi' ? (
                                    <>
                                        <p className="font-medium text-destructive">
                                            {getApiErrorMessage(gapError, 'Data perlu dilengkapi gagal dimuat.')}
                                        </p>
                                        <Button variant="outline" className="mt-4" onClick={() => void refetchGaps()}>
                                            Coba lagi
                                        </Button>
                                    </>
                                ) : adaFilter ? (
                                    <>
                                        <p>Tidak ada addendum yang cocok dengan pencarian atau filter ini.</p>
                                        <Button variant="outline" className="mt-4" onClick={resetFilter}>
                                            Reset pencarian dan filter
                                        </Button>
                                    </>
                                ) : (
                                    <p>Belum ada addendum kontrak.</p>
                                )}
                            </div>
                        ) : (
                            <>
                                {/* Kartu untuk layar kecil */}
                                <div className="space-y-3 md:hidden">
                                    {visibleGapItems.map((gap) => (
                                        <div key={`gap-${gap.register_id}`} className="rounded-lg border border-amber-500/30 bg-amber-50/70 p-4 dark:bg-amber-950/35">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="font-medium">Register sudah ada</div>
                                                <Badge variant="outline" className={KELAS_STATUS_ADDENDUM.perlu_dilengkapi}>
                                                    {labelStatusAddendum('perlu_dilengkapi')}
                                                </Badge>
                                            </div>
                                            <div className="mt-1 text-xs font-mono text-muted-foreground break-all">{gap.nomor_register}</div>
                                            <div className="mt-2 text-sm">
                                                <SelPekerjaan pekerjaans={gap.pekerjaans?.length ? gap.pekerjaans : (gap.pekerjaan ? [gap.pekerjaan] : [])} />
                                            </div>
                                            <div className="mt-2 text-sm text-muted-foreground">
                                                {gap.penyedia?.nama || '—'} · {formatTanggalAddendum(gap.tanggal_register)}
                                            </div>
                                            <Button variant="outline" size="sm" className="mt-3" asChild>
                                                <Link to="/kontrak-addendums/gap/$registerId" params={{ registerId: String(gap.register_id) }}>
                                                    Detail
                                                </Link>
                                            </Button>
                                        </div>
                                    ))}
                                    {regularRows.map((addendum) => (
                                        <div key={addendum.id} className="rounded-lg border p-4">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <div className="font-medium">Addendum ke-{addendum.addendum_ke}</div>
                                                    <div className="text-xs text-muted-foreground break-all">{addendum.nomor_addendum || 'Nomor belum ditetapkan'}</div>
                                                </div>
                                                <Badge variant="outline" className={KELAS_STATUS_ADDENDUM[addendum.status] || KELAS_STATUS_ADDENDUM.draft}>
                                                    {labelStatusAddendum(addendum.status)}
                                                </Badge>
                                            </div>
                                            <div className="mt-2 text-sm">
                                                <SelPekerjaan pekerjaans={pekerjaansDari(addendum.kontrak)} />
                                            </div>
                                            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                                                <div>
                                                    <div className="text-xs text-muted-foreground">Jenis</div>
                                                    {labelJenisAddendum(addendum.jenis_addendum)}
                                                </div>
                                                <div>
                                                    <div className="text-xs text-muted-foreground">Tanggal</div>
                                                    {formatTanggalAddendum(addendum.tanggal_addendum)}
                                                </div>
                                                <div className="col-span-2">
                                                    <div className="text-xs text-muted-foreground">Nilai sebelum → sesudah</div>
                                                    <div className="[&_div]:text-left">
                                                        <SelNilai sebelum={addendum.nilai_kontrak_sebelum} sesudah={addendum.nilai_kontrak_sesudah} />
                                                    </div>
                                                </div>
                                            </div>
                                            <Button variant="outline" size="sm" className="mt-3" asChild>
                                                <Link to="/kontrak-addendums/$id" params={{ id: String(addendum.id) }}>
                                                    Detail
                                                </Link>
                                            </Button>
                                        </div>
                                    ))}
                                </div>

                                {/* Tabel desktop: nilai gabungan, status dan aksi beku di kanan */}
                                <div className="hidden overflow-x-auto md:block">
                                    <Table className="min-w-[900px]">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Addendum</TableHead>
                                                <TableHead>Pekerjaan</TableHead>
                                                <TableHead>Penyedia</TableHead>
                                                <TableHead>Jenis</TableHead>
                                                <TableHead>
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center font-medium hover:underline"
                                                        aria-label="Urutkan berdasarkan tanggal addendum"
                                                        onClick={() => toggleSort('tanggal_addendum')}
                                                    >
                                                        Tanggal{ikonSort('tanggal_addendum')}
                                                    </button>
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center font-medium hover:underline"
                                                        aria-label="Urutkan berdasarkan nilai sesudah"
                                                        onClick={() => toggleSort('nilai_kontrak_sesudah')}
                                                    >
                                                        Nilai Sebelum → Sesudah{ikonSort('nilai_kontrak_sesudah')}
                                                    </button>
                                                </TableHead>
                                                <TableHead className="sticky right-[92px] z-10 bg-background shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)]">Status</TableHead>
                                                <TableHead className="sticky right-0 z-10 w-[92px] bg-background text-right">Aksi</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {visibleGapItems.map((gap) => (
                                                <TableRow
                                                    key={`gap-${gap.register_id}`}
                                                    className="bg-amber-50/70 hover:bg-amber-50 dark:bg-amber-950/35 dark:hover:bg-amber-950/50"
                                                >
                                                    <TableCell className="min-w-[180px]">
                                                        <div className="font-medium text-amber-900 dark:text-amber-200">
                                                            Register sudah ada
                                                        </div>
                                                        <div className="text-xs font-mono text-muted-foreground break-all">{gap.nomor_register}</div>
                                                        <div className="text-xs text-amber-700/90 dark:text-amber-400/90 mt-1">
                                                            Detail addendum belum ada
                                                        </div>
                                                        {gap.type_name && (
                                                            <div className="text-xs text-muted-foreground mt-0.5">
                                                                Tipe register: {gap.type_name}
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="min-w-[220px]">
                                                        <SelPekerjaan pekerjaans={gap.pekerjaans?.length ? gap.pekerjaans : (gap.pekerjaan ? [gap.pekerjaan] : [])} />
                                                    </TableCell>
                                                    <TableCell className="min-w-[140px]">{gap.penyedia?.nama || '—'}</TableCell>
                                                    <TableCell>—</TableCell>
                                                    <TableCell className="whitespace-nowrap">{formatTanggalAddendum(gap.tanggal_register)}</TableCell>
                                                    <TableCell className="text-right text-muted-foreground">—</TableCell>
                                                    <TableCell className="sticky right-[92px] z-10 bg-amber-50 dark:bg-amber-950 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)]">
                                                        <Badge variant="outline" className={KELAS_STATUS_ADDENDUM.perlu_dilengkapi}>
                                                            {labelStatusAddendum('perlu_dilengkapi')}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="sticky right-0 z-10 w-[92px] bg-amber-50 text-right dark:bg-amber-950">
                                                        <Link
                                                            to="/kontrak-addendums/gap/$registerId"
                                                            params={{ registerId: String(gap.register_id) }}
                                                            className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-medium text-primary hover:underline"
                                                            aria-label={`Detail addendum perlu dilengkapi ${gap.nomor_register}`}
                                                        >
                                                            Detail
                                                        </Link>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {regularRows.map((addendum) => (
                                                <TableRow key={addendum.id}>
                                                    <TableCell className="min-w-[180px]">
                                                        <div className="font-medium">Addendum ke-{addendum.addendum_ke}</div>
                                                        <div className="text-xs text-muted-foreground break-all">{addendum.nomor_addendum || 'Nomor belum ditetapkan'}</div>
                                                    </TableCell>
                                                    <TableCell className="min-w-[220px]">
                                                        <SelPekerjaan pekerjaans={pekerjaansDari(addendum.kontrak)} />
                                                    </TableCell>
                                                    <TableCell className="min-w-[140px]">{addendum.kontrak?.penyedia?.nama || '—'}</TableCell>
                                                    <TableCell className="whitespace-nowrap">{labelJenisAddendum(addendum.jenis_addendum)}</TableCell>
                                                    <TableCell className="whitespace-nowrap">{formatTanggalAddendum(addendum.tanggal_addendum)}</TableCell>
                                                    <TableCell>
                                                        <SelNilai sebelum={addendum.nilai_kontrak_sebelum} sesudah={addendum.nilai_kontrak_sesudah} />
                                                    </TableCell>
                                                    <TableCell className="sticky right-[92px] z-10 bg-background shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)]">
                                                        <Badge variant="outline" className={KELAS_STATUS_ADDENDUM[addendum.status] || KELAS_STATUS_ADDENDUM.draft}>
                                                            {labelStatusAddendum(addendum.status)}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="sticky right-0 z-10 w-[92px] bg-background text-right">
                                                        <Link
                                                            to="/kontrak-addendums/$id"
                                                            params={{ id: String(addendum.id) }}
                                                            className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-medium text-primary hover:underline"
                                                            aria-label={`Detail Addendum ke-${addendum.addendum_ke}`}
                                                        >
                                                            Detail
                                                        </Link>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </>
                        )}

                        {showRegularRows && totalPages > 1 && (
                            <div className="mt-6 flex items-center justify-between gap-4">
                                <p className="text-sm text-muted-foreground">
                                    Halaman {currentPage} dari {totalPages} · {totalHasil} hasil
                                </p>
                                <Pagination className="mx-0 w-auto justify-end">
                                    <PaginationContent>
                                        <PaginationItem>
                                            <PaginationPrevious
                                                href="#"
                                                aria-label="Halaman sebelumnya"
                                                onClick={(event) => {
                                                    event.preventDefault();
                                                    onSearchChange({ page: Math.max(1, currentPage - 1) });
                                                }}
                                                className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                                            />
                                        </PaginationItem>
                                        <PaginationItem>
                                            <PaginationLink href="#" isActive aria-label={`Halaman ${currentPage}`}>
                                                {currentPage}
                                            </PaginationLink>
                                        </PaginationItem>
                                        <PaginationItem>
                                            <PaginationNext
                                                href="#"
                                                aria-label="Halaman berikutnya"
                                                onClick={(event) => {
                                                    event.preventDefault();
                                                    onSearchChange({ page: Math.min(totalPages, currentPage + 1) });
                                                }}
                                                className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                                            />
                                        </PaginationItem>
                                    </PaginationContent>
                                </Pagination>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </Main>
        </>
    );
}
