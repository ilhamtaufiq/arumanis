import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, Link, useNavigate } from '@tanstack/react-router';
import { getKontrakById, exportKontrakDoc, exportKontrakRingkasan, generateKontrakCover, previewKontrakRingkasan } from '../api/kontrak';
import { fetchSpseStatus, pushSpseKontrak } from '@/features/procurement-sync/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
    Calendar, 
    FileText, 
    User, 
    MapPin, 
    Briefcase, 
    Building2, 
    Clock, 
    ArrowLeft, 
    Pencil,
    Download,
    Eye,
    CheckCircle2,
    AlertCircle,
    Info,
    History,
    Loader2,
    UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { formatCurrency } from '@/lib/format';
import { KontrakAddendumPanel } from './KontrakAddendumPanel';
import { KontrakBerkasCard } from './KontrakBerkasCard';
import { BmdSuratPernyataanModal } from './BmdSuratPernyataanModal';
import { SuketDesaModal } from './SuketDesaModal';
import {
    RingkasanExportModal,
    buildRingkasanExportPayload,
    createDefaultRingkasanForm,
    type RingkasanFormState,
} from './RingkasanExportModal';
import { useAuthStore } from '@/stores/auth-stores';
import { pilihanNphd } from '../lib/nphd-pilihan';
import { pesanCoverKontrak } from '../lib/cover-kontrak';
import {
    downloadKontrakBlob,
    getKontrakApiErrorMessage,
    sanitizeKontrakFileName,
} from '../lib/kontrak-list-utils';
import { berkasKeys } from '@/features/berkas/hooks/useBerkas';
import type { Kegiatan } from '@/features/kegiatan/types';
import type { Pekerjaan } from '@/features/pekerjaan/types';
import type { Kontrak } from '../types';

import { formatPekerjaanLokasi as formatPekerjaanLokasiShared } from '@/lib/wilayah-fields';

function formatPekerjaanLokasi(pekerjaan?: Pekerjaan): string {
    return formatPekerjaanLokasiShared(pekerjaan, {
        kecamatanPrefix: 'Kec. ',
        empty: '-',
    });
}

function resolveKegiatan(kontrak: Kontrak): Kegiatan | undefined {
    return kontrak.pekerjaans?.[0]?.kegiatan ?? kontrak.kegiatan;
}

const DetailItem = ({ icon: Icon, label, value, className = "" }: { icon: any, label: string, value: string | React.ReactNode, className?: string }) => (
    <div className={`flex items-start gap-3 py-3 border-b border-border/50 last:border-0 ${className}`}>
        <div className="mt-1 bg-primary/10 p-2 rounded-lg">
            <Icon className="w-4 h-4 text-primary" />
        </div>
        <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
            <span className="text-sm font-semibold text-foreground leading-relaxed">{value || '-'}</span>
        </div>
    </div>
);

export default function KontrakDetail() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { id } = useParams({ strict: false });
    const [pushingSpse, setPushingSpse] = useState(false);
    const [isRingkasanModalOpen, setIsRingkasanModalOpen] = useState(false);
    const [ringkasanForm, setRingkasanForm] = useState<RingkasanFormState>(createDefaultRingkasanForm);
    const [isRingkasanBusy, setIsRingkasanBusy] = useState(false);
    const [isBmdModalOpen, setIsBmdModalOpen] = useState(false);
    const [isSuketModalOpen, setIsSuketModalOpen] = useState(false);
    const [isCoverBusy, setIsCoverBusy] = useState(false);
    
    const { data: response, isLoading, error } = useQuery({
        queryKey: ['kontrak', id],
        queryFn: () => getKontrakById(Number(id)),
    });

    const { data: spseStatus } = useQuery({
        queryKey: ['spse', 'status'],
        queryFn: fetchSpseStatus,
    });

    const kontrak = response?.data;
    const kegiatan = kontrak ? resolveKegiatan(kontrak) : undefined;
    const user = useAuthStore((state) => state.auth.user);
    const isAdmin = Boolean(user?.roles?.includes('admin'));
    // NPHD dibuat per pekerjaan: konsolidasi menampilkan pilihan per paket,
    // bukan diam-diam memakai pekerjaan pertama.
    const nphdPilihan = pilihanNphd(kontrak?.pekerjaans, isAdmin);
    const spseConnected = spseStatus?.connected && spseStatus?.is_active;
    const canPushSpse = Boolean(
        spseConnected
        && kontrak?.kode_paket
        && kontrak?.id_penyedia
        && (kontrak?.spk || kontrak?.sppbj)
        && !kontrak?.spse_pushed_at,
    );

    const openRingkasanModal = () => {
        if (!kontrak) {
            toast.error('Data kontrak belum siap');
            return;
        }
        setRingkasanForm(createDefaultRingkasanForm());
        setIsRingkasanModalOpen(true);
    };

    const handleExport = async (type: 'spk' | 'ringkasan') => {
        if (!kontrak) {
            toast.error("Data kontrak belum siap");
            return;
        }

        if (type === 'ringkasan') {
            openRingkasanModal();
            return;
        }

        const toastId = toast.loading(`Generating ${type.toUpperCase()}...`);
        try {
            const blob = await exportKontrakDoc(kontrak.id);
            
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `SPK_${kontrak.pekerjaans?.[0]?.nama_paket?.replace(/\s+/g, '_') || 'Kontrak'}.docx`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            toast.success(`${type.toUpperCase()} berhasil digenerate`, { id: toastId });
        } catch (err) {
            toast.error(`Gagal generate ${type.toUpperCase()}`, { id: toastId });
        }
    };

    const handleGenerateCover = async () => {
        if (!kontrak || isCoverBusy) return;

        setIsCoverBusy(true);
        const toastId = toast.loading('Membuat cover kontrak...');
        try {
            const hasil = await generateKontrakCover(kontrak.id);
            downloadKontrakBlob(
                hasil.blob,
                `Cover_Kontrak_${sanitizeKontrakFileName(kontrak.pekerjaans?.[0]?.nama_paket)}.docx`,
            );
            // Cover terbaru (menimpa yang lama) langsung tampil di kartu Berkas halaman ini.
            await queryClient.invalidateQueries({ queryKey: berkasKeys.all });
            const toastCover = pesanCoverKontrak(hasil, kontrak.pekerjaans?.length ?? 0);
            if (toastCover.jenis === 'peringatan') {
                toast.warning(toastCover.pesan, { id: toastId });
            } else {
                toast.success(toastCover.pesan, { id: toastId });
            }
        } catch (err) {
            toast.error(getKontrakApiErrorMessage(err, 'Gagal membuat cover kontrak'), { id: toastId });
        } finally {
            setIsCoverBusy(false);
        }
    };

    const handlePushSpse = async () => {
        if (!kontrak) return;

        setPushingSpse(true);
        const toastId = toast.loading('Mengirim kontrak ke SPSE...');
        try {
            const res = await pushSpseKontrak(kontrak.id);
            toast.success(res.message, { id: toastId });
            await queryClient.invalidateQueries({ queryKey: ['kontrak', id] });
        } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Push ke SPSE gagal', { id: toastId });
        } finally {
            setPushingSpse(false);
        }
    };

    const handlePreviewRingkasan = async () => {
        openRingkasanModal();
    };

    const processRingkasanExport = async () => {
        if (!kontrak) return;
        const payload = buildRingkasanExportPayload(ringkasanForm);
        setIsRingkasanBusy(true);
        const toastId = toast.loading('Generating RINGKASAN...');
        try {
            const blob = await exportKontrakRingkasan(kontrak.id, payload);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `RINGKASAN_${kontrak.pekerjaans?.[0]?.nama_paket?.replace(/\s+/g, '_') || 'Kontrak'}.xlsx`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            toast.success('RINGKASAN berhasil digenerate', { id: toastId });
            setIsRingkasanModalOpen(false);
        } catch {
            toast.error('Gagal generate RINGKASAN', { id: toastId });
        } finally {
            setIsRingkasanBusy(false);
        }
    };

    const processRingkasanPreview = async () => {
        if (!kontrak) return;
        const payload = buildRingkasanExportPayload(ringkasanForm);
        setIsRingkasanBusy(true);
        const toastId = toast.loading('Menyiapkan pratinjau ringkasan...');
        try {
            const preview = await previewKontrakRingkasan(kontrak.id, payload);
            toast.dismiss(toastId);
            setIsRingkasanModalOpen(false);
            void navigate({
                to: '/documents/onlyoffice/$mediaId',
                params: { mediaId: String(preview.media_id) },
                search: preview.title ? { title: preview.title } : {},
            });
        } catch {
            toast.error('Gagal menyiapkan pratinjau ringkasan', { id: toastId });
        } finally {
            setIsRingkasanBusy(false);
        }
    };

    const formatDate = (dateString: string | null | undefined) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    };

    if (isLoading) return (
        <>
            <Header />
            <Main>
                <div className="space-y-6">
                    <Skeleton className="h-8 w-64" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <Skeleton className="h-[400px] col-span-2" />
                        <Skeleton className="h-[400px]" />
                    </div>
                </div>
            </Main>
        </>
    );

    if (error || !kontrak) return (
        <>
            <Header />
            <Main>
                <div className="flex flex-col items-center justify-center py-20 text-center">
                    <AlertCircle className="w-12 h-12 text-destructive mb-4" />
                    <h2 className="text-xl font-bold">Kontrak Tidak Ditemukan</h2>
                    <p className="text-muted-foreground mb-6">Data kontrak mungkin sudah dihapus atau ID tidak valid.</p>
                    <Button asChild variant="outline">
                        <Link to="/kontrak">
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Kembali ke Daftar
                        </Link>
                    </Button>
                </div>
            </Main>
        </>
    );

    return (
        <>
            <Header />
            <Main>
                {/* Header Actions */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                            <Button asChild variant="ghost" size="sm" className="-ml-2 h-8">
                                <Link to="/kontrak">
                                    <ArrowLeft className="w-4 h-4 mr-1" />
                                    Kembali
                                </Link>
                            </Button>
                            <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                                {kontrak.pekerjaans?.[0]?.kegiatan?.tahun_anggaran}
                            </Badge>
                        </div>
                        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                            Detail Kontrak
                        </h1>
                        <div className="flex flex-col gap-1 mt-2">
                            {kontrak.pekerjaans?.map((p: any) => (
                                <Link 
                                    key={p.id}
                                    to="/pekerjaan/$id" 
                                    params={{ id: p.id.toString() }}
                                    className="text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5 text-sm"
                                >
                                    <Briefcase className="w-4 h-4" />
                                    {p.nama_paket}
                                </Link>
                            ))}
                        </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={!canPushSpse || pushingSpse}
                            onClick={() => void handlePushSpse()}
                            title={
                                !spseConnected
                                    ? 'Hubungkan session SPSE di menu Sync SPSE'
                                    : kontrak?.spse_pushed_at
                                      ? 'Kontrak sudah pernah di-push ke SPSE'
                                      : !kontrak?.kode_paket
                                        ? 'Isi kode paket LPSE terlebih dahulu'
                                        : undefined
                            }
                        >
                            {pushingSpse ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            ) : (
                                <UploadCloud className="w-4 h-4 mr-2" />
                            )}
                            Push ke SPSE
                        </Button>
                        <Button asChild variant="outline" size="sm">
                            <Link to="/kontrak/$id/edit" params={{ id: id?.toString() || "" }}>
                                <Pencil className="w-4 h-4 mr-2" />
                                Edit Data
                            </Link>
                        </Button>
                        <Button onClick={() => handleExport('spk')} size="sm">
                            <Download className="w-4 h-4 mr-2" />
                            Cetak SPK
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Main Content */}
                    <div className="lg:col-span-2 space-y-8">
                        {/* Info Utama */}
                        <Card className="border-border/40 shadow-sm overflow-hidden bg-card/50 backdrop-blur-sm">
                            <CardHeader className="bg-muted/30 border-b border-border/40 py-4">
                                <div className="flex items-center gap-2 text-primary font-semibold">
                                    <Info className="w-5 h-5" />
                                    <span>Informasi Pekerjaan & Anggaran</span>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="grid grid-cols-1 md:grid-cols-2">
                                    <div className="p-6 border-r border-border/40 space-y-1">
                                        <DetailItem icon={Briefcase} label="Nama Paket Pekerjaan" value={
                                            <div className="flex flex-col gap-1">
                                                {kontrak.pekerjaans?.map((p: any) => (
                                                    <span key={p.id} className="block leading-tight text-sm">• {p.nama_paket}</span>
                                                ))}
                                            </div>
                                        } />
                                        {kontrak.spse_nama_paket ? (
                                            <DetailItem
                                                icon={UploadCloud}
                                                label="Nama Paket SPSE"
                                                value={
                                                    <span className="text-amber-700 dark:text-amber-400">
                                                        {kontrak.spse_nama_paket}
                                                    </span>
                                                }
                                            />
                                        ) : null}
                                        <DetailItem icon={FileText} label="Kode Rekening" value={kontrak.pekerjaans?.[0]?.kode_rekening} />
                                        <DetailItem
                                            icon={MapPin}
                                            label="Lokasi"
                                            value={formatPekerjaanLokasi(kontrak.pekerjaans?.[0])}
                                        />
                                    </div>
                                    <div className="p-6 space-y-1">
                                        <DetailItem icon={Building2} label="Kegiatan" value={kegiatan?.nama_kegiatan} />
                                        <DetailItem icon={History} label="Tahun Anggaran" value={kegiatan?.tahun_anggaran?.toString()} />
                                        <DetailItem 
                                            icon={Clock} 
                                            label="Status Checklist" 
                                            value={
                                                <div className="flex items-center gap-2">
                                                    {kontrak.is_checklist_complete ? (
                                                        <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20">
                                                            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                                                            Lengkap (100%)
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20">
                                                            <AlertCircle className="w-3.5 h-3.5 mr-1.5" />
                                                            Belum Lengkap
                                                        </Badge>
                                                    )}
                                                </div>
                                            } 
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Detail Kontrak */}
                        <Card className="border-border/40 shadow-sm overflow-hidden bg-card/50 backdrop-blur-sm">
                            <CardHeader className="bg-muted/30 border-b border-border/40 py-4">
                                <div className="flex items-center gap-2 text-primary font-semibold">
                                    <FileText className="w-5 h-5" />
                                    <span>Detail Kontrak & SPK</span>
                                </div>
                            </CardHeader>
                            <CardContent className="p-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
                                    <DetailItem icon={FileText} label="Kode Paket LPSE" value={kontrak.kode_paket} />
                                    <DetailItem icon={FileText} label="Nomor SPPBJ" value={kontrak.sppbj} />
                                    <DetailItem icon={Calendar} label="Tanggal SPPBJ" value={formatDate(kontrak.tgl_sppbj)} />
                                    <DetailItem icon={FileText} label="Nomor SPK" value={kontrak.spk} />
                                    <DetailItem icon={Calendar} label="Tanggal SPK" value={formatDate(kontrak.tgl_spk)} />
                                    <DetailItem icon={FileText} label="Nomor SPMK" value={kontrak.spmk} />
                                    <DetailItem icon={Calendar} label="Tanggal SPMK" value={formatDate(kontrak.tgl_spmk)} />
                                    <DetailItem icon={Calendar} label="Tanggal Selesai" value={formatDate(kontrak.tgl_selesai)} />
                                    <DetailItem 
                                        icon={Clock} 
                                        label="Durasi Pelaksanaan" 
                                        value={(() => {
                                            if (!kontrak.tgl_spmk || !kontrak.tgl_selesai) return '-';
                                            const start = new Date(kontrak.tgl_spmk);
                                            const end = new Date(kontrak.tgl_selesai);
                                            const diff = Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                                            return `${diff} Hari Kalender`;
                                        })()} 
                                    />
                                    <DetailItem
                                        icon={UploadCloud}
                                        label="Status SPSE"
                                        value={
                                            kontrak.spse_pushed_at ? (
                                                <div className="flex flex-col gap-1">
                                                    <Badge className="w-fit bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20">
                                                        <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                                                        Sudah di-push {formatDate(kontrak.spse_pushed_at)}
                                                    </Badge>
                                                    {(kontrak.spse_sppbj_id || kontrak.spse_spk_id) && (
                                                        <span className="text-xs text-muted-foreground font-normal">
                                                            {[
                                                                kontrak.spse_sppbj_id && `SPPBJ ID: ${kontrak.spse_sppbj_id}`,
                                                                kontrak.spse_spk_id && `SPK ID: ${kontrak.spse_spk_id}`,
                                                            ].filter(Boolean).join(' · ')}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <Badge variant="outline" className="w-fit bg-muted/50 text-muted-foreground">
                                                    Belum di-push ke SPSE
                                                </Badge>
                                            )
                                        }
                                    />
                                    <div className="md:col-span-2 pt-4 mt-4 border-t border-border/40">
                                        <div className="bg-primary/5 rounded-2xl p-6 flex items-center justify-between">
                                            <div className="space-y-1">
                                                <span className="text-xs font-bold text-primary uppercase tracking-widest">Nilai Kontrak</span>
                                                <h2 className="text-2xl md:text-3xl font-black text-primary">
                                                    {formatCurrency(kontrak.nilai_kontrak || 0)}
                                                </h2>
                                            </div>
                                            <div className="hidden md:block">
                                                <Badge className="bg-primary text-primary-foreground px-4 py-1.5 rounded-full text-xs font-bold">
                                                    Penyedia Terpilih
                                                </Badge>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <KontrakAddendumPanel kontrak={kontrak} />

                        <KontrakBerkasCard kontrakId={kontrak.id} />
                    </div>

                    {/* Sidebar */}
                    <div className="space-y-8">
                        {/* Info Penyedia */}
                        <Card className="border-primary/20 shadow-lg shadow-primary/5 overflow-hidden">
                            <CardHeader className="bg-primary/5 border-b border-primary/10">
                                <CardTitle className="text-base flex items-center gap-2 text-primary">
                                    <User className="w-5 h-5" />
                                    Penyedia Jasa
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6 space-y-1">
                                <div className="mb-4 pb-4 border-b border-border/50">
                                    <h3 className="text-lg font-bold text-foreground leading-snug">
                                        {kontrak.penyedia?.nama}
                                    </h3>
                                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                        {kontrak.penyedia?.alamat}
                                    </p>
                                </div>
                                <DetailItem icon={User} label="Direktur" value={kontrak.penyedia?.direktur} />
                                <DetailItem icon={FileText} label="Nomor Akta" value={kontrak.penyedia?.no_akta} />
                                <DetailItem icon={Building2} label="Bank" value={`${kontrak.penyedia?.bank} - ${kontrak.penyedia?.norek}`} />
                                
                                <div className="mt-6 pt-6">
                                    <Button asChild variant="outline" className="w-full justify-start text-xs h-9">
                                        <Link to="/penyedia">
                                            <Info className="w-3.5 h-3.5 mr-2" />
                                            Daftar Penyedia
                                        </Link>
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Aksi Cepat */}
                        <Card className="border-border/40 shadow-sm overflow-hidden">
                            <CardHeader className="py-4">
                                <CardTitle className="text-sm">Dokumen Tersedia</CardTitle>
                            </CardHeader>
                            <CardContent className="p-4 pt-0 space-y-2">
                                <Button 
                                    variant="secondary" 
                                    className="w-full justify-between h-11 text-sm font-medium"
                                    onClick={() => handleExport('spk')}
                                >
                                    <div className="flex items-center">
                                        <FileText className="w-4 h-4 mr-2 text-blue-600" />
                                        Surat Perjanjian (SPK)
                                    </div>
                                    <Download className="w-4 h-4 opacity-50" />
                                </Button>
                                <Button
                                    variant="outline"
                                    className="w-full justify-between h-11 text-sm font-medium"
                                    onClick={handlePreviewRingkasan}
                                >
                                    <div className="flex items-center">
                                        <Eye className="w-4 h-4 mr-2 text-green-600" />
                                        Pratinjau Ringkasan (Excel)
                                    </div>
                                </Button>
                                <Button 
                                    variant="secondary" 
                                    className="w-full justify-between h-11 text-sm font-medium"
                                    onClick={() => handleExport('ringkasan')}
                                >
                                    <div className="flex items-center">
                                        <ClipboardList className="w-4 h-4 mr-2 text-green-600" />
                                        Unduh Ringkasan (Excel)
                                    </div>
                                    <Download className="w-4 h-4 opacity-50" />
                                </Button>
                                {(kontrak.pekerjaans?.length ?? 0) > 0 && (
                                    <Button
                                        variant="outline"
                                        className="w-full justify-between h-11 text-sm font-medium"
                                        onClick={() => setIsBmdModalOpen(true)}
                                    >
                                        <div className="flex items-center">
                                            <FileText className="w-4 h-4 mr-2 text-slate-600" />
                                            Surat Pernyataan BMD (Word)
                                        </div>
                                    </Button>
                                )}
                                {(kontrak.pekerjaans?.length ?? 0) > 0 && (
                                    <Button
                                        variant="outline"
                                        className="w-full justify-between h-11 text-sm font-medium"
                                        onClick={() => setIsSuketModalOpen(true)}
                                    >
                                        <div className="flex items-center">
                                            <FileText className="w-4 h-4 mr-2 text-slate-600" />
                                            Surat Keterangan Desa (Word)
                                        </div>
                                    </Button>
                                )}
                                {(kontrak.pekerjaans?.length ?? 0) > 0 && (
                                    <>
                                        <Button
                                            variant="outline"
                                            className="w-full justify-between h-11 text-sm font-medium"
                                            onClick={() => void handleGenerateCover()}
                                            disabled={isCoverBusy}
                                        >
                                            <div className="flex items-center">
                                                {isCoverBusy ? (
                                                    <Loader2 className="w-4 h-4 mr-2 animate-spin text-amber-600" />
                                                ) : (
                                                    <FileText className="w-4 h-4 mr-2 text-amber-600" />
                                                )}
                                                Generate Cover Kontrak
                                            </div>
                                            <Download className="w-4 h-4 opacity-50" />
                                        </Button>
                                        <p className="px-1 text-xs text-muted-foreground">
                                            Cover disimpan sebagai satu file bersama kontrak, tampil di berkas tiap pekerjaan anggota, dan menimpa cover sebelumnya. Kontrak konsolidasi menyebut semua paket anggotanya.
                                        </p>
                                    </>
                                )}
                                {nphdPilihan.map((pilihan) => (
                                    <Button
                                        key={pilihan.pekerjaanId}
                                        variant="outline"
                                        className="w-full justify-between h-auto min-h-11 py-2 text-sm font-medium"
                                        asChild
                                    >
                                        <Link
                                            to="/pekerjaan/$id/nphd"
                                            params={{ id: pilihan.pekerjaanId.toString() }}
                                            title={pilihan.label}
                                        >
                                            <div className="flex items-center min-w-0">
                                                <FileText className="w-4 h-4 mr-2 shrink-0 text-rose-600" />
                                                <span className="text-left leading-snug line-clamp-2">
                                                    {pilihan.label}
                                                </span>
                                            </div>
                                        </Link>
                                    </Button>
                                ))}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </Main>

            <BmdSuratPernyataanModal
                open={isBmdModalOpen}
                onOpenChange={setIsBmdModalOpen}
                kontrak={kontrak ?? null}
            />

            <SuketDesaModal
                open={isSuketModalOpen}
                onOpenChange={setIsSuketModalOpen}
                kontrak={kontrak ?? null}
            />

            <RingkasanExportModal
                open={isRingkasanModalOpen}
                onOpenChange={setIsRingkasanModalOpen}
                kontrak={kontrak ?? null}
                form={ringkasanForm}
                onFormChange={setRingkasanForm}
                onPreview={processRingkasanPreview}
                onExport={processRingkasanExport}
                isBusy={isRingkasanBusy}
            />
        </>
    );
}

// Reuse some icons we need
const ClipboardList = ({ className }: { className?: string }) => (
    <svg 
        xmlns="http://www.w3.org/2000/svg" 
        width="24" 
        height="24" 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="2" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        className={className}
    >
        <rect width="8" height="4" x="8" y="2" rx="1" ry="1"/>
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
        <path d="M12 11h4"/>
        <path d="M12 16h4"/>
        <path d="M8 11h.01"/>
        <path d="M8 16h.01"/>
    </svg>
);
