import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Ban, Hash, Loader2, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { batalkanNomor } from '@/features/kontrak/api/penomoran';
import PengaturanNomorSuratPage from '@/features/pekerjaan/components/PengaturanNomorSuratPage';
import { getRegisterApiErrorMessage } from '@/features/pekerjaan/lib/register-dokumen';
import { ListPagination } from '@/components/shared/ListPagination';
import { SuratFormDialog } from '@/features/surat/components/SuratFormDialog';
import { useAuthStore } from '@/stores/auth-stores';
import { getPenomoran } from '../api';
import {
    LABEL_MODUL,
    LABEL_STATUS,
    MODUL_PENOMORAN,
    STATUS_PENOMORAN,
    TAB_PENOMORAN,
    bolehBatalkanNomor,
    nomorBerikutnya,
    parseModulPenomoran,
    parseTabPenomoran,
    searchTabPenomoran,
    type BarisLedger,
    type TabPenomoran,
} from '../lib/penomoran';

const PER_PAGE = 15;
const SEMUA = 'semua';

function formatTanggal(nilai: string | null, denganJam = false): string {
    if (!nilai) return '-';
    const tanggal = new Date(nilai.replace(' ', 'T'));
    if (Number.isNaN(tanggal.getTime())) return nilai;
    return tanggal.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(denganJam ? { hour: '2-digit', minute: '2-digit' } : {}),
    });
}

function badgeStatus(status: string) {
    const label = LABEL_STATUS[status] ?? status;
    switch (status) {
        case 'aktif':
            return (
                <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600">
                    {label}
                </Badge>
            );
        case 'batal':
            return (
                <Badge variant="outline" className="border-destructive/30 bg-destructive/10 text-destructive">
                    {label}
                </Badge>
            );
        case 'perlu_cek':
            return (
                <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600">
                    {label}
                </Badge>
            );
        default:
            return <Badge variant="secondary">{label}</Badge>;
    }
}

export default function PenomoranPage() {
    const search = useSearch({ strict: false }) as { tab?: string; modul?: string };
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.auth.user);

    const tab = parseTabPenomoran(search.tab);
    const modulDariUrl = parseModulPenomoran(search.modul);

    const [page, setPage] = useState(1);
    // null = belum dipilih pengguna, ikuti tahun anggaran aktif dari ringkasan.
    const [tahunDipilih, setTahunDipilih] = useState<number | typeof SEMUA | null>(null);
    const [modul, setModul] = useState<string>(modulDariUrl ?? SEMUA);
    const [status, setStatus] = useState<string>(SEMUA);
    const [cari, setCari] = useState('');
    const [cariTerap, setCariTerap] = useState('');
    const [barisBatal, setBarisBatal] = useState<BarisLedger | null>(null);
    const [alasanBatal, setAlasanBatal] = useState('');
    const [formSuratOpen, setFormSuratOpen] = useState(false);

    useEffect(() => {
        if (modulDariUrl) {
            setModul(modulDariUrl);
            setPage(1);
        }
    }, [modulDariUrl]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setCariTerap(cari.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(timer);
    }, [cari]);

    // Query pertama tanpa filter tahun untuk membaca TA aktif + ringkasan;
    // sesudah TA aktif diketahui, filter tahun bawaan mengikutinya.
    const ringkasanQuery = useQuery({
        queryKey: ['penomoran', 'ringkasan'],
        queryFn: () => getPenomoran({ page: 1, per_page: 1 }),
        staleTime: 60_000,
    });
    const tahunAktif = ringkasanQuery.data?.tahun_anggaran_aktif ?? null;
    const tahunFilter =
        tahunDipilih === SEMUA ? undefined : (tahunDipilih ?? tahunAktif ?? undefined);

    const filter = useMemo(
        () => ({
            tahun_anggaran: tahunFilter,
            modul: modul === SEMUA ? undefined : modul,
            status: status === SEMUA ? undefined : status,
            search: cariTerap || undefined,
            page,
            per_page: PER_PAGE,
        }),
        [tahunFilter, modul, status, cariTerap, page],
    );

    const ledgerQuery = useQuery({
        queryKey: ['penomoran', 'daftar', filter],
        queryFn: () => getPenomoran(filter),
        placeholderData: keepPreviousData,
        enabled: tab !== 'jenis',
    });

    const data = ledgerQuery.data ?? ringkasanQuery.data;
    const baris = ledgerQuery.data?.data ?? [];
    const meta = ledgerQuery.data?.meta;
    const ringkasan = useMemo(() => data?.ringkasan ?? [], [data]);
    const riwayat = data?.riwayat_tahun_anggaran ?? [];
    const tahunTersedia = useMemo(() => {
        const tahun = new Set(ringkasan.map((r) => r.tahun_anggaran));
        if (tahunAktif) tahun.add(tahunAktif);
        return [...tahun].sort((a, b) => b - a);
    }, [ringkasan, tahunAktif]);

    const batalMutation = useMutation({
        mutationFn: ({ id, alasan }: { id: number; alasan: string }) => batalkanNomor(id, alasan),
        onSuccess: () => {
            toast.success('Nomor ditandai batal. Nomor batal tidak dipakai ulang.');
            setBarisBatal(null);
            setAlasanBatal('');
            void queryClient.invalidateQueries({ queryKey: ['penomoran'] });
        },
        onError: (error) =>
            toast.error(getRegisterApiErrorMessage(error, 'Gagal menandai nomor batal')),
    });

    const pindahTab = (nilai: string) => {
        const tujuan = parseTabPenomoran(nilai) as TabPenomoran;
        void navigate({
            to: '/penomoran',
            search: searchTabPenomoran(tujuan, modul === SEMUA ? undefined : modul),
        });
    };

    const gantiFilter = (aksi: () => void) => {
        aksi();
        setPage(1);
    };

    const sedangMemuat = ledgerQuery.isLoading || (tahunDipilih === null && ringkasanQuery.isLoading);
    const gagal = ledgerQuery.isError || ringkasanQuery.isError;

    return (
        <>
            <Header />
            <Main>
                <div className="mb-6 space-y-1">
                    <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                        <Hash className="h-6 w-6 text-primary" />
                        Penomoran
                    </h1>
                    <p className="text-muted-foreground">
                        Satu pintu penomoran dokumen: daftar nomor semua modul, jenis dokumen, dan
                        pengaturan tahun anggaran serta counter.
                    </p>
                </div>

                <Tabs value={tab} onValueChange={pindahTab}>
                    <TabsList className="mb-4">
                        {TAB_PENOMORAN.map((item) => (
                            <TabsTrigger key={item.value} value={item.value}>
                                {item.label}
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    <TabsContent value="daftar">
                        <Card>
                            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                                <div className="space-y-1.5">
                                    <CardTitle>Daftar Nomor</CardTitle>
                                    <CardDescription>
                                        Ledger nomor terbit dari semua modul. Nomor batal tetap
                                        tercatat dan tidak dipakai ulang; baris legacy dan perlu cek
                                        adalah data lama yang tampil apa adanya.
                                    </CardDescription>
                                </div>
                                <Button size="sm" onClick={() => setFormSuratOpen(true)}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Surat baru
                                </Button>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="flex flex-col gap-3 lg:flex-row">
                                    <div className="relative flex-1">
                                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            placeholder="Cari nomor atau perihal"
                                            className="pl-9"
                                            value={cari}
                                            onChange={(e) => setCari(e.target.value)}
                                        />
                                    </div>
                                    <Select
                                        value={
                                            tahunDipilih === SEMUA
                                                ? SEMUA
                                                : tahunFilter
                                                  ? String(tahunFilter)
                                                  : undefined
                                        }
                                        onValueChange={(v) =>
                                            gantiFilter(() =>
                                                setTahunDipilih(v === SEMUA ? SEMUA : Number(v)),
                                            )
                                        }
                                    >
                                        <SelectTrigger className="w-full lg:w-52">
                                            <SelectValue placeholder="Tahun anggaran" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={SEMUA}>Semua tahun anggaran</SelectItem>
                                            {tahunTersedia.map((tahun) => (
                                                <SelectItem key={tahun} value={String(tahun)}>
                                                    Tahun anggaran {tahun}
                                                    {tahun === tahunAktif ? ' (aktif)' : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select
                                        value={modul}
                                        onValueChange={(v) => gantiFilter(() => setModul(v))}
                                    >
                                        <SelectTrigger className="w-full lg:w-44">
                                            <SelectValue placeholder="Semua modul" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={SEMUA}>Semua modul</SelectItem>
                                            {MODUL_PENOMORAN.map((item) => (
                                                <SelectItem key={item} value={item}>
                                                    {LABEL_MODUL[item]}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select
                                        value={status}
                                        onValueChange={(v) => gantiFilter(() => setStatus(v))}
                                    >
                                        <SelectTrigger className="w-full lg:w-44">
                                            <SelectValue placeholder="Semua status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={SEMUA}>Semua status</SelectItem>
                                            {STATUS_PENOMORAN.map((item) => (
                                                <SelectItem key={item} value={item}>
                                                    {LABEL_STATUS[item]}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {gagal ? (
                                    <div className="space-y-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm">
                                        <p className="font-medium text-destructive">
                                            Daftar nomor gagal dimuat.
                                        </p>
                                        <p className="text-muted-foreground">
                                            {getRegisterApiErrorMessage(
                                                ledgerQuery.error ?? ringkasanQuery.error,
                                                'Periksa koneksi lalu coba lagi.',
                                            )}
                                        </p>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                void ringkasanQuery.refetch();
                                                void ledgerQuery.refetch();
                                            }}
                                        >
                                            Coba lagi
                                        </Button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="overflow-x-auto rounded-md border">
                                            <Table>
                                                <TableHeader className="bg-muted/50">
                                                    <TableRow>
                                                        <TableHead className="w-[70px]">Urutan</TableHead>
                                                        <TableHead className="min-w-[200px]">Nomor</TableHead>
                                                        <TableHead className="hidden min-w-[140px] lg:table-cell">Jenis</TableHead>
                                                        <TableHead className="hidden w-[100px] lg:table-cell">Modul</TableHead>
                                                        <TableHead className="min-w-[180px]">Perihal</TableHead>
                                                        <TableHead className="hidden min-w-[130px] lg:table-cell">Pekerjaan / Kontrak</TableHead>
                                                        <TableHead className="hidden min-w-[110px] lg:table-cell">Tanggal Dokumen</TableHead>
                                                        <TableHead className="w-[110px]">Status</TableHead>
                                                        <TableHead className="hidden min-w-[150px] lg:table-cell">Dibuat Oleh / Pada</TableHead>
                                                        <TableHead className="sticky right-0 bg-background shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.15)] w-[110px] text-right">Aksi</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {sedangMemuat ? (
                                                        Array.from({ length: 5 }).map((_, i) => (
                                                            <TableRow key={i}>
                                                                <TableCell colSpan={10}>
                                                                    <Skeleton className="h-4 w-full" />
                                                                </TableCell>
                                                            </TableRow>
                                                        ))
                                                    ) : baris.length === 0 ? (
                                                        <TableRow>
                                                            <TableCell
                                                                colSpan={10}
                                                                className="h-20 text-center text-sm italic text-muted-foreground"
                                                            >
                                                                Tidak ada nomor yang cocok dengan filter ini.
                                                            </TableCell>
                                                        </TableRow>
                                                    ) : (
                                                        baris.map((row) => (
                                                            <TableRow key={row.id}>
                                                                <TableCell className="font-mono text-sm">
                                                                    {row.sequence_number ?? '-'}
                                                                </TableCell>
                                                                <TableCell>
                                                                    <p className="break-all font-mono text-sm font-medium">
                                                                        {row.nomor}
                                                                    </p>
                                                                    <p className="text-xs text-muted-foreground">
                                                                        Tahun anggaran {row.tahun_anggaran}
                                                                    </p>
                                                                    {row.status === 'batal' && row.alasan_batal && (
                                                                        <p className="text-xs text-destructive">
                                                                            Alasan batal: {row.alasan_batal}
                                                                        </p>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="hidden lg:table-cell">
                                                                    {row.type_name ?? row.type_code ?? '-'}
                                                                    {row.type_code && row.type_name && (
                                                                        <span className="block text-xs text-muted-foreground">
                                                                            {row.type_code}
                                                                        </span>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="hidden lg:table-cell">{LABEL_MODUL[row.modul] ?? row.modul}</TableCell>
                                                                <TableCell className="text-sm">
                                                                    {row.perihal ?? '-'}
                                                                </TableCell>
                                                                <TableCell className="hidden text-sm lg:table-cell">
                                                                    {row.pekerjaan_id && (
                                                                        <span className="block">
                                                                            Pekerjaan #{row.pekerjaan_id}
                                                                        </span>
                                                                    )}
                                                                    {row.kontrak_id && (
                                                                        <span className="block">
                                                                            Kontrak #{row.kontrak_id}
                                                                        </span>
                                                                    )}
                                                                    {!row.pekerjaan_id && !row.kontrak_id && '-'}
                                                                </TableCell>
                                                                <TableCell className="hidden text-sm lg:table-cell">
                                                                    {formatTanggal(row.tanggal_dokumen)}
                                                                </TableCell>
                                                                <TableCell>{badgeStatus(row.status)}</TableCell>
                                                                <TableCell className="hidden text-sm lg:table-cell">
                                                                    <span className="block">
                                                                        {row.created_by
                                                                            ? row.created_by === user?.id
                                                                                ? (user?.name ?? `Pengguna #${row.created_by}`)
                                                                                : `Pengguna #${row.created_by}`
                                                                            : '-'}
                                                                    </span>
                                                                    <span className="block text-xs text-muted-foreground">
                                                                        {formatTanggal(row.created_at, true)}
                                                                    </span>
                                                                </TableCell>
                                                                <TableCell className="sticky right-0 bg-background shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.15)] text-right">
                                                                    {bolehBatalkanNomor(row, user) && (
                                                                        <Button
                                                                            variant="outline"
                                                                            size="sm"
                                                                            className="gap-1.5 text-destructive"
                                                                            onClick={() => {
                                                                                setBarisBatal(row);
                                                                                setAlasanBatal('');
                                                                            }}
                                                                        >
                                                                            <Ban size={14} />
                                                                            Tandai batal
                                                                        </Button>
                                                                    )}
                                                                </TableCell>
                                                            </TableRow>
                                                        ))
                                                    )}
                                                </TableBody>
                                            </Table>
                                        </div>

                                        <div className="flex flex-col items-start justify-between gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center">
                                            <p>
                                                {meta
                                                    ? `Menampilkan ${baris.length} dari ${meta.total} nomor, halaman ${meta.page} dari ${meta.last_page}.`
                                                    : 'Memuat daftar nomor...'}
                                                {ledgerQuery.isFetching && !sedangMemuat && (
                                                    <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin" />
                                                )}
                                            </p>
                                            <ListPagination
                                                page={page}
                                                totalPages={meta?.last_page ?? 1}
                                                onPageChange={setPage}
                                                disabled={ledgerQuery.isFetching}
                                            />
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="jenis">
                        <PengaturanNomorSuratPage embedded />
                    </TabsContent>

                    <TabsContent value="pengaturan">
                        <div className="space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Tahun Anggaran Aktif</CardTitle>
                                    <CardDescription>
                                        Deret nomor mengikuti tahun anggaran aktif. Mengganti tahun
                                        anggaran membuat deret mulai lagi dari 1 dan tahun lama
                                        terkunci untuk nomor baru.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {gagal ? (
                                        <p className="text-sm text-destructive">
                                            Ringkasan penomoran gagal dimuat. Coba muat ulang halaman.
                                        </p>
                                    ) : sedangMemuat && !data ? (
                                        <Skeleton className="h-10 w-40" />
                                    ) : (
                                        <p className="text-3xl font-bold tracking-tight">
                                            {tahunAktif ?? '-'}
                                        </p>
                                    )}
                                    <div className="space-y-2 text-sm text-muted-foreground">
                                        <p>
                                            Ganti tahun anggaran dilakukan di pengaturan aplikasi yang
                                            sudah ada, bukan dari halaman ini. Sesudah diganti, nomor
                                            otomatis berikutnya mulai dari urutan 1 pada tahun baru dan
                                            tahun lama tidak bisa lagi dipakai untuk nomor baru.
                                        </p>
                                        <Button asChild variant="outline" size="sm">
                                            <Link to="/settings">Buka Pengaturan Aplikasi</Link>
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle>Counter per Tahun Anggaran</CardTitle>
                                    <CardDescription>
                                        Posisi deret bersama semua jenis dokumen. Counter hanya
                                        ditampilkan di sini dan tidak dapat diubah dari halaman ini.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-muted/50">
                                                <TableRow>
                                                    <TableHead>Tahun Anggaran</TableHead>
                                                    <TableHead>Counter Terakhir</TableHead>
                                                    <TableHead>Nomor Berikutnya</TableHead>
                                                    <TableHead>Total</TableHead>
                                                    <TableHead>Aktif</TableHead>
                                                    <TableHead>Batal</TableHead>
                                                    <TableHead>Legacy</TableHead>
                                                    <TableHead>Perlu Cek</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {ringkasan.length === 0 ? (
                                                    <TableRow>
                                                        <TableCell
                                                            colSpan={8}
                                                            className="h-16 text-center text-sm italic text-muted-foreground"
                                                        >
                                                            {sedangMemuat
                                                                ? 'Memuat ringkasan...'
                                                                : 'Belum ada ringkasan counter.'}
                                                        </TableCell>
                                                    </TableRow>
                                                ) : (
                                                    ringkasan.map((row) => (
                                                        <TableRow key={row.tahun_anggaran}>
                                                            <TableCell className="font-medium">
                                                                {row.tahun_anggaran}
                                                                {row.tahun_anggaran === tahunAktif && (
                                                                    <Badge variant="secondary" className="ml-2">
                                                                        Aktif
                                                                    </Badge>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="font-mono">
                                                                {row.counter ?? '-'}
                                                            </TableCell>
                                                            <TableCell className="font-mono">
                                                                {nomorBerikutnya(row.counter)}
                                                            </TableCell>
                                                            <TableCell>{row.total}</TableCell>
                                                            <TableCell>{row.aktif}</TableCell>
                                                            <TableCell>{row.batal}</TableCell>
                                                            <TableCell>{row.legacy}</TableCell>
                                                            <TableCell>{row.perlu_cek}</TableCell>
                                                        </TableRow>
                                                    ))
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle>Riwayat Ganti Tahun Anggaran</CardTitle>
                                    <CardDescription>
                                        Catatan perubahan pengaturan tahun anggaran dari audit
                                        aplikasi.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-muted/50">
                                                <TableRow>
                                                    <TableHead>Waktu</TableHead>
                                                    <TableHead>Dari</TableHead>
                                                    <TableHead>Ke</TableHead>
                                                    <TableHead>Diubah Oleh</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {riwayat.length === 0 ? (
                                                    <TableRow>
                                                        <TableCell
                                                            colSpan={4}
                                                            className="h-16 text-center text-sm italic text-muted-foreground"
                                                        >
                                                            {sedangMemuat
                                                                ? 'Memuat riwayat...'
                                                                : 'Belum ada riwayat ganti tahun anggaran.'}
                                                        </TableCell>
                                                    </TableRow>
                                                ) : (
                                                    riwayat.map((row, index) => (
                                                        <TableRow key={`${row.created_at ?? ''}-${index}`}>
                                                            <TableCell>
                                                                {formatTanggal(row.created_at, true)}
                                                            </TableCell>
                                                            <TableCell>{row.dari ?? '-'}</TableCell>
                                                            <TableCell>{row.ke ?? '-'}</TableCell>
                                                            <TableCell>
                                                                {row.user_name ??
                                                                    (row.user_id
                                                                        ? `Pengguna #${row.user_id}`
                                                                        : '-')}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>
                </Tabs>
            </Main>

            <SuratFormDialog
                open={formSuratOpen}
                onOpenChange={(open) => {
                    setFormSuratOpen(open);
                    if (!open) void queryClient.invalidateQueries({ queryKey: ['penomoran'] });
                }}
                surat={null}
                defaultTahun={tahunAktif ?? new Date().getFullYear()}
            />

            <Dialog
                open={barisBatal !== null}
                onOpenChange={(open) => {
                    if (!open) setBarisBatal(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Tandai nomor batal?</DialogTitle>
                        <DialogDescription>
                            Nomor{' '}
                            <span className="font-mono font-medium text-foreground">
                                {barisBatal?.nomor}
                            </span>{' '}
                            akan ditandai batal, tetap tercatat di ledger, dan tidak dipakai ulang.
                            Dokumen asal tidak dihapus.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="alasan-batal">Alasan batal</Label>
                        <Textarea
                            id="alasan-batal"
                            placeholder="Contoh: nomor diambil tetapi dokumen tidak jadi diterbitkan"
                            value={alasanBatal}
                            onChange={(e) => setAlasanBatal(e.target.value)}
                            maxLength={500}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setBarisBatal(null)}>
                            Kembali
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={!alasanBatal.trim() || batalMutation.isPending}
                            onClick={() => {
                                if (barisBatal) {
                                    batalMutation.mutate({
                                        id: barisBatal.id,
                                        alasan: alasanBatal.trim(),
                                    });
                                }
                            }}
                        >
                            {batalMutation.isPending && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            Tandai batal
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
