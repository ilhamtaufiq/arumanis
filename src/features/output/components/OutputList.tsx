import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getPekerjaan, getPekerjaanById } from '@/features/pekerjaan/api/pekerjaan';
import type { Pekerjaan } from '@/features/pekerjaan/types';
import { SelectTambahBaru } from '@/features/pekerjaan/components/SelectTambahBaru';
import { kodeBidangDariKegiatan, outputUntukBidang } from '@/features/pekerjaan/components/output-bidang';
import {
    createOutput,
    deleteOutput,
    getOutput,
    updateOutput,
} from '../api/output';
import { useOutputSummary } from '../hooks/useOutput';
import type { Output } from '../types';
import {
    jumlahOutputPerPekerjaan,
    paketPemilikKomponen,
    paketSudahAdaOutput,
    rekapTerurut,
} from '../lib/ringkasan-output';
import { PeringatanKomponenMirip } from './PeringatanKomponenMirip';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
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
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Header } from '@/components/layout/header';
import { StatGrid } from '@/components/shared/StatGrid';
import { Main } from '@/components/layout/main';
import { useAppSettingsValues } from '@/hooks/use-app-settings';
import { useDebounce } from '@/hooks/use-debounce';
import { ProgressRekapPagination } from '@/features/progress/components/ProgressRekapPagination';
import { cn } from '@/lib/utils';
import { formatLokasiWilayah } from '@/lib/wilayah-fields';
import {
    ArrowRight,
    BarChart3,
    CheckCircle2,
    FileText,
    Layers,
    Loader2,
    PackageCheck,
    PackageX,
    Pencil,
    Plus,
    Save,
    Search,
    Trash2,
    User,
    Users,
    X,
} from 'lucide-react';
import { toast } from 'sonner';

type OutputFormData = {
    pekerjaan_id: number;
    komponen: string;
    satuan: string;
    volume: number;
    penerima_is_optional: boolean;
};

type FilterPaket = 'semua' | 'belum' | 'sudah';

interface PaketTampil {
    id: number;
    nama_paket: string;
    lokasi: string | null;
    sub_bidang: string | null;
}

const PER_HALAMAN = 20;
/** Batas ambil daftar paket setahun untuk filter "belum ada output". */
const MAKS_PAKET_SETAHUN = 2000;

const emptyForm = (pekerjaanId: number): OutputFormData => ({
    pekerjaan_id: pekerjaanId,
    komponen: '',
    satuan: '',
    volume: 0,
    penerima_is_optional: false,
});

function formatLocation(pekerjaan: Pekerjaan) {
    return formatLokasiWilayah(pekerjaan.desa, pekerjaan.kecamatan, { separator: ' / ' })
        || 'Lokasi belum tersedia';
}

function kePaketTampil(pekerjaan: Pekerjaan): PaketTampil {
    return {
        id: pekerjaan.id,
        nama_paket: pekerjaan.nama_paket,
        lokasi: formatLocation(pekerjaan),
        sub_bidang: pekerjaan.kegiatan?.sub_bidang ?? null,
    };
}

const angka = (nilai: number) => nilai.toLocaleString('id-ID');

export default function OutputList() {
    const queryClient = useQueryClient();
    const { tahunAnggaran } = useAppSettingsValues();
    const [search, setSearch] = useState('');
    const [masterPage, setMasterPage] = useState(1);
    const [filter, setFilter] = useState<FilterPaket>('semua');
    const [komponenTerpilih, setKomponenTerpilih] = useState<string | null>(null);
    const [selectedPekerjaanId, setSelectedPekerjaanId] = useState<number | null>(null);
    const [editingOutput, setEditingOutput] = useState<Output | null>(null);
    const [formData, setFormData] = useState<OutputFormData>(emptyForm(0));

    const debouncedSearch = useDebounce(search, 400);

    // Ringkasan output tahun terpilih: sumber statistik kepala, badge jumlah
    // output per paket, daftar paket sudah ada output, dan rekap komponen.
    const summaryQuery = useOutputSummary(tahunAnggaran);
    const summary = summaryQuery.data;
    const rekap = useMemo(() => rekapTerurut(summary), [summary]);
    const perPekerjaan = useMemo(() => jumlahOutputPerPekerjaan(summary), [summary]);
    const sudahList = useMemo(() => paketSudahAdaOutput(summary), [summary]);
    // Badge/filter hanya jujur bila ringkasan benar-benar membawa barisnya.
    const ringkasanPunyaBaris = !!summary
        && (summary.total_output === 0 || rekap.some((item) => item.jumlahBaris > 0));
    const komponenAktif = useMemo(
        () => rekap.find((item) => item.kunci === komponenTerpilih) ?? null,
        [rekap, komponenTerpilih],
    );

    // Total paket tahun terpilih (tanpa pencarian) untuk statistik sudah/belum.
    const totalPaketQuery = useQuery({
        queryKey: ['pekerjaan', 'output-total-paket', tahunAnggaran],
        queryFn: () => getPekerjaan({ page: 1, per_page: 1, tahun: tahunAnggaran }),
    });
    const totalPaket = totalPaketQuery.data?.meta?.total ?? null;
    const sudahCount = ringkasanPunyaBaris ? sudahList.length : null;
    const belumCount = ringkasanPunyaBaris && totalPaket !== null
        ? Math.max(totalPaket - sudahList.length, 0)
        : null;
    const komponenTerbanyak = rekap[0] ?? null;

    // Mode "semua": daftar paket server-side (pencarian + paginasi 20/halaman).
    const pekerjaanQuery = useQuery({
        queryKey: ['pekerjaan', 'output-flow', tahunAnggaran, masterPage, debouncedSearch],
        enabled: filter === 'semua',
        queryFn: () => getPekerjaan({
            page: masterPage,
            search: debouncedSearch.trim() || undefined,
            per_page: PER_HALAMAN,
            tahun: tahunAnggaran,
            sort_by: 'nama_paket',
            sort_direction: 'asc',
        }),
    });

    // Mode "belum": ambil daftar paket setahun (per 100, dibatasi) lalu kurangi
    // paket yang ada di ringkasan output. Hanya diminta saat filter ini aktif.
    const semuaPaketQuery = useQuery({
        queryKey: ['pekerjaan', 'output-semua-paket', tahunAnggaran],
        enabled: filter === 'belum',
        queryFn: async () => {
            const terkumpul: Pekerjaan[] = [];
            let page = 1;
            let total = 0;
            for (;;) {
                const response = await getPekerjaan({
                    page,
                    per_page: 100,
                    tahun: tahunAnggaran,
                    sort_by: 'nama_paket',
                    sort_direction: 'asc',
                });
                total = response.meta?.total ?? response.data.length;
                terkumpul.push(...response.data);
                const lastPage = response.meta?.last_page ?? page;
                if (page >= lastPage || terkumpul.length >= MAKS_PAKET_SETAHUN) break;
                page += 1;
            }
            return { data: terkumpul, total, terpotong: terkumpul.length < total };
        },
    });

    // Daftar paket yang tampil sesuai mode filter.
    const { paketTampil, totalHalaman, memuatDaftar } = useMemo(() => {
        const kata = debouncedSearch.trim().toLowerCase();
        const cocokKata = (paket: PaketTampil) => !kata
            || paket.nama_paket.toLowerCase().includes(kata)
            || (paket.lokasi ?? '').toLowerCase().includes(kata);

        if (filter === 'semua') {
            return {
                paketTampil: (pekerjaanQuery.data?.data ?? []).map(kePaketTampil),
                totalHalaman: pekerjaanQuery.data?.meta?.last_page ?? 1,
                memuatDaftar: pekerjaanQuery.isLoading,
            };
        }

        const sumber: PaketTampil[] = filter === 'sudah'
            ? (komponenAktif ? paketPemilikKomponen(komponenAktif) : sudahList)
                .map((paket) => ({ ...paket, lokasi: null }))
            : (semuaPaketQuery.data?.data ?? [])
                .filter((pekerjaan) => !perPekerjaan.has(pekerjaan.id))
                .map(kePaketTampil);
        const tersaring = sumber.filter(cocokKata);
        const halaman = Math.min(masterPage, Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN)));
        return {
            paketTampil: tersaring.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN),
            totalHalaman: Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN)),
            memuatDaftar: filter === 'belum'
                ? semuaPaketQuery.isLoading || summaryQuery.isLoading
                : summaryQuery.isLoading,
        };
    }, [
        filter,
        debouncedSearch,
        pekerjaanQuery.data,
        pekerjaanQuery.isLoading,
        komponenAktif,
        sudahList,
        semuaPaketQuery.data,
        semuaPaketQuery.isLoading,
        perPekerjaan,
        masterPage,
        summaryQuery.isLoading,
    ]);

    useEffect(() => {
        setMasterPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        if (!selectedPekerjaanId && paketTampil.length > 0) {
            setSelectedPekerjaanId(paketTampil[0].id);
        }
    }, [paketTampil, selectedPekerjaanId]);

    // Detail paket terpilih: nama/lokasi resmi + kegiatan untuk kode bidang.
    const detailQuery = useQuery({
        queryKey: ['pekerjaan', 'output-detail', selectedPekerjaanId],
        enabled: !!selectedPekerjaanId,
        queryFn: () => getPekerjaanById(selectedPekerjaanId as number),
    });
    const paketDariDaftar = useMemo<Pekerjaan | null>(() => {
        if (!selectedPekerjaanId) return null;
        return pekerjaanQuery.data?.data.find((p) => p.id === selectedPekerjaanId)
            ?? semuaPaketQuery.data?.data.find((p) => p.id === selectedPekerjaanId)
            ?? null;
    }, [selectedPekerjaanId, pekerjaanQuery.data, semuaPaketQuery.data]);
    const selectedPekerjaan = detailQuery.data?.data ?? paketDariDaftar;
    const namaTerpilih = selectedPekerjaan?.nama_paket
        ?? paketTampil.find((p) => p.id === selectedPekerjaanId)?.nama_paket
        ?? sudahList.find((p) => p.id === selectedPekerjaanId)?.nama_paket
        ?? null;

    const kodeBidang = kodeBidangDariKegiatan(selectedPekerjaan?.kegiatan);
    const outputBidang = outputUntukBidang(kodeBidang);

    useEffect(() => {
        if (!selectedPekerjaanId) return;

        if (editingOutput) {
            setFormData({
                pekerjaan_id: selectedPekerjaanId,
                komponen: editingOutput.komponen,
                satuan: editingOutput.satuan,
                volume: editingOutput.volume,
                penerima_is_optional: editingOutput.penerima_is_optional,
            });
            return;
        }

        setFormData(emptyForm(selectedPekerjaanId));
    }, [editingOutput, selectedPekerjaanId]);

    const outputQuery = useQuery({
        queryKey: ['output', { pekerjaan_id: selectedPekerjaanId }],
        enabled: !!selectedPekerjaanId,
        queryFn: async () => {
            const response = await getOutput({ pekerjaan_id: selectedPekerjaanId ?? undefined });
            return response.data;
        },
    });
    const outputList = outputQuery.data ?? [];

    const segarkanOutput = () => {
        // Satu invalidasi mencakup daftar output paket dan ringkasan tahun.
        queryClient.invalidateQueries({ queryKey: ['output'] });
    };

    const saveMutation = useMutation({
        mutationFn: (data: OutputFormData) => {
            if (editingOutput) {
                return updateOutput(editingOutput.id, data);
            }
            return createOutput(data);
        },
        onSuccess: () => {
            toast.success(editingOutput ? 'Output berhasil diperbarui' : 'Output berhasil ditambahkan');
            segarkanOutput();
            setEditingOutput(null);
            if (selectedPekerjaanId) {
                setFormData(emptyForm(selectedPekerjaanId));
            }
        },
        onError: () => toast.error('Gagal menyimpan output'),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => deleteOutput(id),
        onSuccess: () => {
            toast.success('Output berhasil dihapus');
            segarkanOutput();
            setEditingOutput(null);
        },
        onError: () => toast.error('Gagal menghapus output'),
    });

    const handleSelectPekerjaan = (pekerjaanId: number) => {
        setSelectedPekerjaanId(pekerjaanId);
        setEditingOutput(null);
    };

    const gantiFilter = (baru: FilterPaket) => {
        setFilter(baru);
        if (baru !== 'sudah') setKomponenTerpilih(null);
        setMasterPage(1);
        setSelectedPekerjaanId(null);
        setEditingOutput(null);
    };

    const klikKomponen = (kunci: string) => {
        if (komponenTerpilih === kunci) {
            setKomponenTerpilih(null);
            return;
        }
        setKomponenTerpilih(kunci);
        setFilter('sudah');
        setMasterPage(1);
        setSelectedPekerjaanId(null);
        setEditingOutput(null);
    };

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData((prev) => ({
            ...prev,
            [name]: name === 'volume' ? Number.parseFloat(value) || 0 : value,
        }));
    };

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();

        if (!selectedPekerjaanId) {
            toast.error('Pilih paket pekerjaan terlebih dahulu');
            return;
        }
        if (!formData.komponen.trim()) {
            toast.error('Silakan isi komponen');
            return;
        }
        if (!formData.satuan.trim()) {
            toast.error('Silakan isi satuan');
            return;
        }

        saveMutation.mutate({ ...formData, pekerjaan_id: selectedPekerjaanId });
    };

    const labelTahun = tahunAnggaran ? `tahun ${tahunAnggaran}` : 'tahun anggaran terpilih';
    const maksBarisRekap = Math.max(1, ...rekap.map((item) => item.jumlahBaris));

    const catatanCakupan = filter === 'semua'
        ? `Seluruh paket ${labelTahun}, ${PER_HALAMAN} per halaman dari server.`
        : filter === 'sudah'
            ? komponenAktif
                ? `Paket pemilik komponen ${komponenAktif.komponen} (${komponenAktif.satuan}) ${labelTahun}, dari ringkasan output.`
                : `Paket yang sudah punya output ${labelTahun}, dari ringkasan output.`
            : `Paket ${labelTahun} yang belum punya output: daftar paket setahun dikurangi ringkasan output.`;

    return (
        <>
            <Header />
            <Main>
                <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-bold tracking-tight">Output Pekerjaan</h1>
                        <p className="text-muted-foreground">
                            Isi dan pantau output paket pekerjaan {labelTahun}. Paket yang belum
                            ada output ditandai agar mudah dilengkapi.
                        </p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link to="/pekerjaan">
                            Lihat Pekerjaan
                            <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                    </Button>
                </div>

                <StatGrid className="mb-6">
                    <Card>
                        <CardContent className="flex items-start gap-3 p-4">
                            <Layers className="mt-1 h-5 w-5 shrink-0 text-primary" />
                            <div className="min-w-0">
                                <p className="text-sm text-muted-foreground">Total output {labelTahun}</p>
                                <p className="text-2xl font-bold">
                                    {summary ? angka(summary.total_output) : '—'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {summary
                                        ? `${angka(summary.wajib_count)} individu · ${angka(summary.opsional_count)} komunal`
                                        : 'Memuat ringkasan…'}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="flex items-start gap-3 p-4">
                            <PackageCheck className="mt-1 h-5 w-5 shrink-0 text-emerald-600" />
                            <div className="min-w-0">
                                <p className="text-sm text-muted-foreground">Paket sudah ada output</p>
                                <p className="text-2xl font-bold">
                                    {sudahCount !== null ? angka(sudahCount) : '—'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {totalPaket !== null
                                        ? `dari ${angka(totalPaket)} paket ${labelTahun}`
                                        : `paket ${labelTahun}`}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="flex items-start gap-3 p-4">
                            <PackageX className="mt-1 h-5 w-5 shrink-0 text-amber-600" />
                            <div className="min-w-0">
                                <p className="text-sm text-muted-foreground">Paket belum ada output</p>
                                <p className="text-2xl font-bold">
                                    {belumCount !== null ? angka(belumCount) : '—'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {belumCount !== null
                                        ? 'perlu dilengkapi outputnya'
                                        : 'menunggu ringkasan output'}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="flex items-start gap-3 p-4">
                            <BarChart3 className="mt-1 h-5 w-5 shrink-0 text-sky-600" />
                            <div className="min-w-0">
                                <p className="text-sm text-muted-foreground">Komponen terbanyak</p>
                                <p className="truncate text-lg font-bold leading-8" title={komponenTerbanyak?.komponen}>
                                    {komponenTerbanyak ? komponenTerbanyak.komponen : '—'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {komponenTerbanyak
                                        ? `${angka(komponenTerbanyak.jumlahBaris)} baris output · ${angka(komponenTerbanyak.jumlahPekerjaan)} paket`
                                        : 'belum ada output tercatat'}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </StatGrid>

                {summaryQuery.isError ? (
                    <p className="mb-6 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                        Ringkasan output gagal dimuat, jadi statistik, badge jumlah output, dan rekap
                        komponen tidak ditampilkan. Daftar paket dan form output tetap bisa dipakai.
                    </p>
                ) : null}

                <Card className="mb-6">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5" />
                            Rekap Komponen {labelTahun}
                        </CardTitle>
                        <CardDescription>
                            Urut dari jumlah baris output terbanyak; volume tidak dijumlah lintas
                            satuan. Klik komponen untuk menyaring daftar paket pemiliknya, klik lagi
                            untuk melepas saringan.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {summaryQuery.isLoading ? (
                            <div className="flex items-center justify-center py-8">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : rekap.length === 0 ? (
                            <p className="py-4 text-center text-sm text-muted-foreground">
                                Belum ada output tercatat {labelTahun}.
                            </p>
                        ) : (
                            <div className="grid gap-2 lg:grid-cols-2">
                                {rekap.map((item) => {
                                    const aktif = komponenTerpilih === item.kunci;
                                    return (
                                        <button
                                            key={item.kunci}
                                            type="button"
                                            aria-pressed={aktif}
                                            onClick={() => klikKomponen(item.kunci)}
                                            className={cn(
                                                'rounded-md border p-3 text-left transition-colors hover:bg-muted',
                                                aktif && 'border-primary bg-primary/5',
                                            )}
                                        >
                                            <div className="flex items-baseline justify-between gap-3">
                                                <span className="min-w-0 truncate text-sm font-semibold">
                                                    {item.komponen}
                                                    <span className="ml-2 font-normal text-muted-foreground">
                                                        {item.satuan}
                                                    </span>
                                                </span>
                                                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                                                    {angka(item.jumlahBaris)} baris · {angka(item.jumlahPekerjaan)} paket ·{' '}
                                                    {angka(item.totalVolume)} {item.satuan}
                                                </span>
                                            </div>
                                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className={cn('h-full rounded-full', aktif ? 'bg-primary' : 'bg-primary/60')}
                                                    style={{ width: `${Math.max(2, (item.jumlahBaris / maksBarisRekap) * 100)}%` }}
                                                />
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
                    <Card className="lg:sticky lg:top-20 lg:self-start">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Search className="h-5 w-5" />
                                Pilih Paket
                            </CardTitle>
                            <CardDescription>{catatanCakupan}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div
                                role="group"
                                aria-label="Saring paket menurut output"
                                className="grid grid-cols-3 gap-1 rounded-md border bg-muted/40 p-1"
                            >
                                {([
                                    { nilai: 'semua', label: 'Semua', jumlah: totalPaket },
                                    { nilai: 'belum', label: 'Belum ada', jumlah: belumCount },
                                    { nilai: 'sudah', label: 'Sudah ada', jumlah: sudahCount },
                                ] as { nilai: FilterPaket; label: string; jumlah: number | null }[]).map((opsi) => (
                                    <button
                                        key={opsi.nilai}
                                        type="button"
                                        aria-pressed={filter === opsi.nilai}
                                        onClick={() => gantiFilter(opsi.nilai)}
                                        className={cn(
                                            'rounded px-2 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                                            filter === opsi.nilai
                                                ? 'bg-background text-foreground shadow-sm'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {opsi.label}
                                        {opsi.jumlah !== null ? (
                                            <span className="ml-1 tabular-nums text-muted-foreground">
                                                {angka(opsi.jumlah)}
                                            </span>
                                        ) : null}
                                    </button>
                                ))}
                            </div>

                            {komponenAktif ? (
                                <div className="flex items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">
                                    <span className="min-w-0 truncate">
                                        Komponen: <strong>{komponenAktif.komponen}</strong> ({komponenAktif.satuan})
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 shrink-0 px-2"
                                        onClick={() => setKomponenTerpilih(null)}
                                    >
                                        <X className="mr-1 h-3.5 w-3.5" />
                                        Lepas
                                    </Button>
                                </div>
                            ) : null}

                            <Input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Cari nama paket..."
                                aria-label="Cari nama paket"
                            />

                            {filter === 'belum' && semuaPaketQuery.data?.terpotong ? (
                                <p className="text-xs text-amber-700 dark:text-amber-300">
                                    Daftar dibatasi {angka(MAKS_PAKET_SETAHUN)} paket pertama dari{' '}
                                    {angka(semuaPaketQuery.data.total)} paket; paket di luar batas belum
                                    ikut tersaring.
                                </p>
                            ) : null}

                            <ScrollArea className="h-[480px] pr-3">
                                {memuatDaftar ? (
                                    <div className="flex items-center justify-center py-12">
                                        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
                                    </div>
                                ) : paketTampil.length === 0 ? (
                                    <div className="py-12 text-center text-sm text-muted-foreground">
                                        {filter === 'belum'
                                            ? 'Tidak ada paket yang belum ada output pada saringan ini.'
                                            : filter === 'sudah'
                                                ? 'Tidak ada paket yang sudah ada output pada saringan ini.'
                                                : 'Paket pekerjaan tidak ditemukan.'}
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {paketTampil.map((paket) => {
                                            const jumlah = ringkasanPunyaBaris
                                                ? perPekerjaan.get(paket.id) ?? 0
                                                : null;
                                            return (
                                                <button
                                                    key={paket.id}
                                                    type="button"
                                                    onClick={() => handleSelectPekerjaan(paket.id)}
                                                    className={cn(
                                                        'w-full rounded-md border p-3 text-left transition-colors hover:bg-muted',
                                                        selectedPekerjaanId === paket.id && 'border-primary bg-primary/5',
                                                    )}
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0 space-y-1">
                                                            <p className="line-clamp-2 text-sm font-semibold leading-snug">
                                                                {paket.nama_paket}
                                                            </p>
                                                            <p className="truncate text-xs text-muted-foreground">
                                                                {paket.lokasi ?? paket.sub_bidang ?? 'Lokasi belum tersedia'}
                                                            </p>
                                                        </div>
                                                        {selectedPekerjaanId === paket.id && (
                                                            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                                                        )}
                                                    </div>
                                                    {jumlah !== null ? (
                                                        <div className="mt-2">
                                                            {jumlah > 0 ? (
                                                                <Badge variant="secondary">{angka(jumlah)} output</Badge>
                                                            ) : (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-amber-400 text-amber-700 dark:border-amber-700 dark:text-amber-300"
                                                                >
                                                                    Belum ada output
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    ) : null}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </ScrollArea>
                            {totalHalaman > 1 ? (
                                <div className="flex justify-center pt-2">
                                    <ProgressRekapPagination
                                        currentPage={Math.min(masterPage, totalHalaman)}
                                        totalPages={totalHalaman}
                                        onChange={setMasterPage}
                                    />
                                </div>
                            ) : null}
                        </CardContent>
                    </Card>

                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                                    <div className="min-w-0">
                                        <CardTitle className="leading-snug">
                                            {namaTerpilih ?? 'Paket belum dipilih'}
                                        </CardTitle>
                                        <CardDescription>
                                            {selectedPekerjaan
                                                ? formatLocation(selectedPekerjaan)
                                                : 'Pilih paket di panel kiri untuk mulai mengisi output.'}
                                        </CardDescription>
                                    </div>
                                    {selectedPekerjaanId ? (
                                        <div className="flex shrink-0 flex-wrap gap-2">
                                            <Badge variant="outline">
                                                {kodeBidang ? `Bidang ${kodeBidang}` : 'Bidang belum terpetakan'}
                                            </Badge>
                                            <Badge variant="outline">ID #{selectedPekerjaanId}</Badge>
                                        </div>
                                    ) : null}
                                </div>
                            </CardHeader>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <FileText className="h-5 w-5" />
                                    Data Output Paket
                                </CardTitle>
                                <CardDescription>
                                    {selectedPekerjaanId
                                        ? `${angka(outputList.length)} output tercatat untuk paket ini.`
                                        : 'Daftar output untuk paket pekerjaan yang sedang dipilih.'}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {outputQuery.isLoading ? (
                                    <div className="flex items-center justify-center py-12">
                                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                    </div>
                                ) : outputList.length === 0 ? (
                                    <div className="py-12 text-center text-muted-foreground">
                                        <FileText className="mx-auto mb-3 h-10 w-10 opacity-30" />
                                        <p>Belum ada output untuk paket ini.</p>
                                        <p className="text-sm">Tambahkan lewat form di bawah.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto rounded-md border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Komponen</TableHead>
                                                    <TableHead>Satuan</TableHead>
                                                    <TableHead className="text-right">Volume</TableHead>
                                                    <TableHead>Jenis</TableHead>
                                                    <TableHead className="text-right">Aksi</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {outputList.map((output) => (
                                                    <TableRow
                                                        key={output.id}
                                                        className={editingOutput?.id === output.id ? 'bg-primary/5' : undefined}
                                                    >
                                                        <TableCell className="font-medium">{output.komponen}</TableCell>
                                                        <TableCell>{output.satuan}</TableCell>
                                                        <TableCell className="text-right tabular-nums">
                                                            {Number(output.volume).toLocaleString('id-ID')}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge variant={output.penerima_is_optional ? 'secondary' : 'outline'}>
                                                                {output.penerima_is_optional ? 'Komunal' : 'Individu'}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex justify-end gap-2">
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Edit output ${output.komponen}`}
                                                                    onClick={() => setEditingOutput(output)}
                                                                >
                                                                    <Pencil className="h-4 w-4" />
                                                                </Button>
                                                                <AlertDialog>
                                                                    <AlertDialogTrigger asChild>
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            aria-label={`Hapus output ${output.komponen}`}
                                                                        >
                                                                            <Trash2 className="h-4 w-4" />
                                                                        </Button>
                                                                    </AlertDialogTrigger>
                                                                    <AlertDialogContent>
                                                                        <AlertDialogHeader>
                                                                            <AlertDialogTitle>Hapus Output</AlertDialogTitle>
                                                                            <AlertDialogDescription>
                                                                                Apakah Anda yakin ingin menghapus output{' '}
                                                                                {output.komponen} ini? Tindakan ini tidak dapat dibatalkan.
                                                                            </AlertDialogDescription>
                                                                        </AlertDialogHeader>
                                                                        <AlertDialogFooter>
                                                                            <AlertDialogCancel>Batal</AlertDialogCancel>
                                                                            <AlertDialogAction onClick={() => deleteMutation.mutate(output.id)}>
                                                                                Hapus
                                                                            </AlertDialogAction>
                                                                        </AlertDialogFooter>
                                                                    </AlertDialogContent>
                                                                </AlertDialog>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card className={editingOutput ? 'border-primary' : ''}>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    {editingOutput ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                                    {editingOutput ? 'Edit Output Paket' : 'Tambah Output Paket'}
                                </CardTitle>
                                <CardDescription>
                                    {outputBidang.penjelasan}
                                    {!kodeBidang && selectedPekerjaanId
                                        ? ' Bidang paket belum terpetakan, jadi daftar komponen AMS yang ditampilkan.'
                                        : ''}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="komponen">Komponen *</Label>
                                        <SelectTambahBaru
                                            id="komponen"
                                            value={formData.komponen}
                                            onChange={(value) => setFormData((prev) => ({ ...prev, komponen: value }))}
                                            bawaan={outputBidang.komponen}
                                            placeholder="Pilih komponen"
                                            labelTambah="+ Tambah komponen"
                                            placeholderTambah="Nama komponen baru"
                                            disabled={!selectedPekerjaanId || saveMutation.isPending}
                                        />
                                        <PeringatanKomponenMirip
                                            nilai={formData.komponen}
                                            daftarBaku={outputBidang.komponen}
                                            onPakaiBaku={(namaBaku) =>
                                                setFormData((prev) => ({ ...prev, komponen: namaBaku }))}
                                        />
                                    </div>

                                    <div className="grid gap-4 md:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="satuan">Satuan *</Label>
                                            <SelectTambahBaru
                                                id="satuan"
                                                value={formData.satuan}
                                                onChange={(value) => setFormData((prev) => ({ ...prev, satuan: value }))}
                                                bawaan={outputBidang.satuan}
                                                placeholder="Pilih satuan"
                                                labelTambah="+ Tambah satuan"
                                                placeholderTambah="Nama satuan baru"
                                                disabled={!selectedPekerjaanId || saveMutation.isPending}
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="volume">Volume *</Label>
                                            <Input
                                                id="volume"
                                                name="volume"
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={formData.volume}
                                                onChange={handleChange}
                                                required
                                                disabled={!selectedPekerjaanId || saveMutation.isPending}
                                                placeholder="0"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label>Jenis komponen *</Label>
                                        <div
                                            role="group"
                                            aria-label="Jenis komponen"
                                            className="grid grid-cols-2 gap-1 rounded-md border bg-muted/40 p-1"
                                        >
                                            <button
                                                type="button"
                                                aria-pressed={!formData.penerima_is_optional}
                                                disabled={!selectedPekerjaanId || saveMutation.isPending}
                                                onClick={() => setFormData((prev) => ({ ...prev, penerima_is_optional: false }))}
                                                className={cn(
                                                    'flex items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50',
                                                    !formData.penerima_is_optional
                                                        ? 'bg-background text-foreground shadow-sm'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <User className="h-4 w-4" />
                                                Individu
                                            </button>
                                            <button
                                                type="button"
                                                aria-pressed={formData.penerima_is_optional}
                                                disabled={!selectedPekerjaanId || saveMutation.isPending}
                                                onClick={() => setFormData((prev) => ({ ...prev, penerima_is_optional: true }))}
                                                className={cn(
                                                    'flex items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50',
                                                    formData.penerima_is_optional
                                                        ? 'bg-background text-foreground shadow-sm'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <Users className="h-4 w-4" />
                                                Komunal
                                            </button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {formData.penerima_is_optional
                                                ? 'Komunal: foto didokumentasikan per komponen, tanpa penerima per orang.'
                                                : 'Individu: foto didokumentasikan per penerima, jadi penerima wajib diisi.'}
                                        </p>
                                    </div>

                                    <div className="flex justify-end gap-2 pt-2">
                                        {editingOutput && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setEditingOutput(null)}
                                                disabled={saveMutation.isPending}
                                            >
                                                <X className="mr-2 h-4 w-4" />
                                                Batal
                                            </Button>
                                        )}
                                        <Button type="submit" disabled={!selectedPekerjaanId || saveMutation.isPending}>
                                            {saveMutation.isPending ? (
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            ) : (
                                                <Save className="mr-2 h-4 w-4" />
                                            )}
                                            {saveMutation.isPending ? 'Menyimpan...' : editingOutput ? 'Update Output' : 'Simpan Output'}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </Main>
        </>
    );
}
