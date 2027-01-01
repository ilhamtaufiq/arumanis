import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    Briefcase,
    Building2,
    Calendar,
    Check,
    Clock,
    FileSpreadsheet,
    FileText,
    PlayCircle,
    Plus,
    Send,
    ShieldCheck,
    Trash2,
    User,
    X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
    approveKontrakAddendum,
    deleteKontrakAddendum,
    getKontrakAddendumById,
    processKontrakAddendum,
    rejectKontrakAddendum,
    submitKontrakAddendum,
    updateAddendumAttachmentNumbers,
    updateKontrakAddendum,
    overrideKontrakAddendumKelengkapan,
    uploadKontrakAddendum,
} from '../api/kontrak';
import { getApiErrorMessage } from '@/lib/api-error-message';
import {
    aksiAddendum,
    bangunTimelineAddendum,
    adaKesalahanForm,
    deltaHariAddendum,
    deltaNilaiAddendum,
    formatDeltaHari,
    formatDeltaNilai,
    formatRupiahAddendum,
    formatTanggalAddendum,
    formatTanggalPanjangAddendum,
    formatWaktuAddendum,
    KELAS_STATUS_ADDENDUM,
    labelJenisAddendum,
    labelStatusAddendum,
    payloadNomorLampiran,
    TEKS_BANTUAN_OVERRIDE,
    TEKS_SYARAT_AJUKAN,
    toastOverride,
    validasiFormAddendum,
    type KesalahanFormAddendum,
} from '../lib/addendum-utils';
import type { AddendumAttachmentType } from '../lib/addendum-constants';
import { getDocumentTypes, getDocumentRegisters, createDocumentRegister, deleteDocumentRegister } from '@/features/pekerjaan/api/pekerjaan';
import type { DocumentType } from '@/features/pekerjaan/types';
import type { KontrakAddendum, KontrakAddendumPayload } from '../types';
import { AddendumDocumentChecklist } from './AddendumDocumentChecklist';
import { AddendumFormFields } from './AddendumFormFields';
import { ConfirmAddendumDialog, RejectAddendumDialog } from './AddendumWorkflowDialogs';
import { GeneratePaketAddendumDialog } from './GeneratePaketAddendumDialog';
import { invalidateAddendumQueries } from './addendum-cache';
import { useAuthStore } from '@/stores/auth-stores';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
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
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DatePickerField } from '@/components/shared/DatePickerField';

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="grid grid-cols-1 gap-1 border-b border-border/50 py-3 last:border-0 sm:grid-cols-3">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
            <span className="text-sm font-medium sm:col-span-2 break-words">{value ?? '—'}</span>
        </div>
    );
}

type Konfirmasi = {
    judul: string;
    deskripsi: string;
    label: string;
    destructive?: boolean;
    jalankan: () => void;
} | null;

export default function KontrakAddendumDetail() {
    const { id } = useParams({ strict: false });
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.auth.user);
    const roles = user?.roles?.map((role) => role.toLowerCase()) ?? [];
    const isAdmin = roles.includes('admin');
    const isPengawas = roles.includes('pengawas');

    const { data: addendum, isLoading, error, refetch } = useQuery({
        queryKey: ['kontrak-addendum', id],
        queryFn: () => getKontrakAddendumById(Number(id)),
        enabled: Boolean(id),
    });

    const [editOpen, setEditOpen] = useState(false);
    const [editForm, setEditForm] = useState<KontrakAddendumPayload | null>(null);
    const [editErrors, setEditErrors] = useState<KesalahanFormAddendum>({});
    const [rejectOpen, setRejectOpen] = useState(false);
    const [konfirmasi, setKonfirmasi] = useState<Konfirmasi>(null);
    const [uploadingType, setUploadingType] = useState<string | null>(null);
    const [registerOpen, setRegisterOpen] = useState(false);
    const [paketOpen, setPaketOpen] = useState(false);
    const [regForm, setRegForm] = useState({ type_id: '', nomor: '', tanggal: '', description: '' });

    const invalidate = () => invalidateAddendumQueries(queryClient, {
        addendumId: id,
        kontrakId: addendum?.kontrak_id ?? addendum?.kontrak?.id,
    });

    const overrideMutation = useMutation({
        mutationFn: ({ id: addendumId, kelengkapan_override }: { id: number; kelengkapan_override: boolean }) =>
            overrideKontrakAddendumKelengkapan(addendumId, kelengkapan_override),
        onSuccess: (_r, variables) => {
            toast.success(toastOverride(variables.kelengkapan_override));
            invalidate();
        },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal mengubah override kelengkapan')),
    });

    const updateMutation = useMutation({
        mutationFn: (payload: KontrakAddendumPayload) => updateKontrakAddendum(Number(id), payload),
        onSuccess: () => {
            toast.success('Data addendum berhasil diperbarui');
            setEditOpen(false);
            invalidate();
        },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal memperbarui addendum')),
    });

    const submitMutation = useMutation({
        mutationFn: (addendumId: number) => submitKontrakAddendum(addendumId),
        onSuccess: () => { toast.success('Addendum berhasil diajukan'); setKonfirmasi(null); invalidate(); },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal mengajukan addendum')),
    });

    const processMutation = useMutation({
        mutationFn: (target: KontrakAddendum) =>
            processKontrakAddendum(target.id, { nomor_addendum: target.nomor_addendum?.trim() || undefined }),
        onSuccess: () => { toast.success('Addendum diproses'); setKonfirmasi(null); invalidate(); },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal memproses addendum')),
    });

    const approveMutation = useMutation({
        mutationFn: (target: KontrakAddendum) =>
            approveKontrakAddendum(target.id, { nomor_addendum: target.nomor_addendum?.trim() || undefined }),
        onSuccess: () => { toast.success('Addendum disetujui'); setKonfirmasi(null); invalidate(); },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal menyetujui addendum')),
    });

    const rejectMutation = useMutation({
        mutationFn: ({ addendumId, alasan }: { addendumId: number; alasan: string }) =>
            rejectKontrakAddendum(addendumId, alasan),
        onSuccess: () => { toast.success('Addendum ditolak'); setRejectOpen(false); invalidate(); },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal menolak addendum')),
    });

    const deleteMutation = useMutation({
        mutationFn: (addendumId: number) => deleteKontrakAddendum(addendumId),
        onSuccess: () => {
            toast.success('Addendum dihapus');
            setKonfirmasi(null);
            invalidate();
            void navigate({ to: '/kontrak-addendums' });
        },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal menghapus addendum')),
    });

    const uploadMutation = useMutation({
        mutationFn: ({ type, file }: { type: AddendumAttachmentType; file: File }) => {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('type', type);
            return uploadKontrakAddendum(Number(id), formData);
        },
        onMutate: ({ type }) => setUploadingType(type),
        onSuccess: () => { toast.success('Dokumen addendum berhasil diunggah'); invalidate(); },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal mengunggah dokumen addendum')),
        onSettled: () => setUploadingType(null),
    });

    const { data: documentTypes } = useQuery({
        queryKey: ['document-types'],
        queryFn: getDocumentTypes,
        enabled: isAdmin,
    });

    const { data: registersData } = useQuery({
        queryKey: ['kontrak-addendum', id, 'registers'],
        queryFn: () => getDocumentRegisters({ addendum_id: Number(id), per_page: 100 }),
        enabled: Boolean(id),
    });
    const registers = registersData?.data ?? [];

    const createRegisterMutation = useMutation({
        mutationFn: (payload: { type_id: number; nomor: string; tanggal: string; description?: string }) =>
            createDocumentRegister({
                kontrak_id: addendum!.kontrak!.id,
                addendum_id: addendum!.id,
                type_id: payload.type_id,
                nomor: payload.nomor,
                tanggal: payload.tanggal,
                description: payload.description,
            }),
        onSuccess: () => {
            toast.success('Nomor dokumen ditambahkan');
            setRegisterOpen(false);
            setRegForm({ type_id: '', nomor: '', tanggal: '', description: '' });
            void queryClient.invalidateQueries({ queryKey: ['kontrak-addendum', id, 'registers'] });
            invalidate();
        },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal menambahkan nomor dokumen')),
    });

    const updateNumbersMutation = useMutation({
        mutationFn: (numbers: Record<string, { nomor?: string; tanggal?: string }>) =>
            updateAddendumAttachmentNumbers(Number(id), { numbers }),
        onSuccess: () => { toast.success('Nomor dokumen diperbarui'); invalidate(); },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal memperbarui nomor dokumen')),
    });

    const deleteRegisterMutation = useMutation({
        mutationFn: (registerId: number) => deleteDocumentRegister(registerId),
        onSuccess: () => {
            toast.success('Nomor dokumen dihapus');
            void queryClient.invalidateQueries({ queryKey: ['kontrak-addendum', id, 'registers'] });
            invalidate();
        },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal menghapus nomor dokumen')),
    });

    const openEdit = (target: KontrakAddendum) => {
        setEditForm({
            addendum_ke: target.addendum_ke,
            nomor_addendum: target.nomor_addendum || '',
            tanggal_addendum: target.tanggal_addendum?.slice(0, 10) || '',
            jenis_addendum: target.jenis_addendum,
            alasan: target.alasan || '',
            deskripsi_perubahan: target.deskripsi_perubahan || '',
            nilai_kontrak_sebelum: target.nilai_kontrak_sebelum ?? undefined,
            nilai_kontrak_sesudah: target.nilai_kontrak_sesudah ?? undefined,
            tgl_selesai_sebelum: target.tgl_selesai_sebelum?.slice(0, 10) || undefined,
            tgl_selesai_sesudah: target.tgl_selesai_sesudah?.slice(0, 10) || undefined,
            // Nomor lampiran dan item dikirim ulang agar edit tidak
            // menghapusnya, dalam bentuk attachment_nomor/tanggal backend.
            ...payloadNomorLampiran(target.attachment_nomors),
            items: target.items ?? undefined,
        });
        setEditErrors({});
        setEditOpen(true);
    };

    const handleUpdate = () => {
        if (!editForm) return;
        const hasil = validasiFormAddendum(editForm);
        setEditErrors(hasil);
        if (adaKesalahanForm(hasil)) {
            toast.error('Periksa kembali isian form addendum.');
            return;
        }
        updateMutation.mutate(editForm);
    };

    if (isLoading) {
        return (
            <>
                <Header />
                <Main>
                    <Skeleton className="h-10 w-64 mb-6" />
                    <Skeleton className="h-64 w-full" />
                </Main>
            </>
        );
    }

    if (error || !addendum) {
        return (
            <>
                <Header />
                <Main>
                    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
                        <p className="font-medium text-destructive">
                            {error ? getApiErrorMessage(error, 'Addendum gagal dimuat.') : 'Addendum tidak ditemukan.'}
                        </p>
                        <div className="mt-4 flex justify-center gap-2">
                            <Button variant="outline" onClick={() => void refetch()}>Coba lagi</Button>
                            <Button variant="outline" asChild>
                                <Link to="/kontrak-addendums">Kembali ke daftar</Link>
                            </Button>
                        </div>
                    </div>
                </Main>
            </>
        );
    }

    const items = addendum.items ?? [];
    const aksi = aksiAddendum(addendum, { isAdmin, isPengawas });
    const aksiPending = submitMutation.isPending || processMutation.isPending
        || approveMutation.isPending || rejectMutation.isPending || deleteMutation.isPending;
    const deltaNilai = deltaNilaiAddendum(addendum.nilai_kontrak_sebelum, addendum.nilai_kontrak_sesudah);
    const deltaHari = deltaHariAddendum(addendum.tgl_selesai_sebelum, addendum.tgl_selesai_sesudah);
    const adaAksi = aksi.canSubmit || aksi.canEdit || aksi.canProcess || aksi.canApprove || aksi.canReject || aksi.canDelete;

    return (
        <>
            <Header />
            <Main>
                <div className="mb-6 space-y-3">
                    <Button variant="ghost" size="sm" className="-ml-2" asChild>
                        <Link to="/kontrak-addendums">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Kembali ke Daftar Addendum
                        </Link>
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-bold tracking-tight">
                            Addendum ke-{addendum.addendum_ke}
                        </h1>
                        <Badge variant="outline" className={KELAS_STATUS_ADDENDUM[addendum.status] || KELAS_STATUS_ADDENDUM.draft}>
                            {labelStatusAddendum(addendum.status)}
                        </Badge>
                        {addendum.kelengkapan_override && (
                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                                Override kelengkapan aktif
                            </Badge>
                        )}
                        <Button variant="outline" size="sm" className="ml-auto" onClick={() => setPaketOpen(true)}>
                            <FileSpreadsheet className="mr-2 h-4 w-4" />
                            Generate Paket Addendum
                        </Button>
                    </div>
                    <p className="text-muted-foreground">
                        {addendum.nomor_addendum || 'Nomor addendum belum ditetapkan'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        Alur addendum: Draft → Diajukan → Diproses → Disetujui. Penolakan dari
                        Diajukan atau Diproses wajib beralasan; mengedit addendum Ditolak
                        mengembalikannya menjadi Draft.
                    </p>
                </div>

                {addendum.status === 'ditolak' && addendum.alasan_penolakan && (
                    <Card className="mb-6 border-destructive/30 bg-destructive/5">
                        <CardContent className="pt-6">
                            <p className="text-sm font-medium text-destructive">Alasan penolakan</p>
                            <p className="mt-1 text-sm">{addendum.alasan_penolakan}</p>
                        </CardContent>
                    </Card>
                )}

                {adaAksi && (
                    <Card className="mb-6 border-primary/30 bg-primary/5">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <ShieldCheck className="h-5 w-5 text-primary" />
                                Aksi Addendum
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {isAdmin && addendum.status !== 'disetujui' && (
                                <div className="flex items-center justify-between gap-4 rounded-lg border bg-background px-4 py-3">
                                    <div>
                                        <p className="text-sm font-medium">Override Kelengkapan Lampiran</p>
                                        <p className="text-xs text-muted-foreground">{TEKS_BANTUAN_OVERRIDE}</p>
                                    </div>
                                    <Switch
                                        aria-label="Override kelengkapan lampiran"
                                        checked={Boolean(addendum.kelengkapan_override)}
                                        onCheckedChange={(checked) =>
                                            overrideMutation.mutate({ id: addendum.id, kelengkapan_override: checked })}
                                        disabled={overrideMutation.isPending}
                                    />
                                </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                                {aksi.canEdit && (
                                    <Button variant="outline" onClick={() => openEdit(addendum)} disabled={updateMutation.isPending}>
                                        <FileText className="mr-2 h-4 w-4" />
                                        Edit Data & Nilai
                                    </Button>
                                )}
                                {aksi.canSubmit && (
                                    <Button
                                        disabled={aksiPending}
                                        onClick={() => setKonfirmasi({
                                            judul: 'Ajukan Addendum',
                                            deskripsi: `Addendum akan diajukan. ${TEKS_SYARAT_AJUKAN}`,
                                            label: 'Ajukan',
                                            jalankan: () => submitMutation.mutate(addendum.id),
                                        })}
                                    >
                                        <Send className="mr-2 h-4 w-4" />
                                        Ajukan
                                    </Button>
                                )}
                                {aksi.canProcess && (
                                    <Button
                                        disabled={aksiPending}
                                        onClick={() => setKonfirmasi({
                                            judul: 'Proses Addendum',
                                            deskripsi: 'Addendum Diajukan akan diproses admin sebelum dapat disetujui.',
                                            label: 'Proses',
                                            jalankan: () => processMutation.mutate(addendum),
                                        })}
                                    >
                                        <PlayCircle className="mr-2 h-4 w-4" />
                                        Proses
                                    </Button>
                                )}
                                {aksi.canApprove && (
                                    <Button
                                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                                        disabled={aksiPending}
                                        onClick={() => setKonfirmasi({
                                            judul: 'Setujui Addendum',
                                            deskripsi: 'Addendum Diproses akan disetujui dan menjadi versi kontrak yang berlaku.',
                                            label: 'Setujui',
                                            jalankan: () => approveMutation.mutate(addendum),
                                        })}
                                    >
                                        <Check className="mr-2 h-4 w-4" />
                                        Setujui
                                    </Button>
                                )}
                                {aksi.canReject && (
                                    <Button
                                        variant="destructive"
                                        className="ml-4"
                                        disabled={aksiPending}
                                        onClick={() => setRejectOpen(true)}
                                    >
                                        <X className="mr-2 h-4 w-4" />
                                        Tolak
                                    </Button>
                                )}
                                {aksi.canDelete && (
                                    <Button
                                        variant="outline"
                                        className="ml-4 border-destructive/40 text-destructive hover:bg-destructive/10"
                                        disabled={aksiPending}
                                        onClick={() => setKonfirmasi({
                                            judul: 'Hapus Addendum',
                                            deskripsi: 'Addendum ini akan dihapus beserta lampirannya. Tindakan ini tidak dapat dibatalkan.',
                                            label: 'Hapus',
                                            destructive: true,
                                            jalankan: () => deleteMutation.mutate(addendum.id),
                                        })}
                                    >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Hapus
                                    </Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <FileText className="h-5 w-5 text-primary" />
                                Informasi Addendum
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <DetailRow label="Addendum Ke" value={addendum.addendum_ke} />
                            <DetailRow label="Nomor Addendum" value={addendum.nomor_addendum || '—'} />
                            <DetailRow label="Tanggal Addendum" value={formatTanggalPanjangAddendum(addendum.tanggal_addendum)} />
                            <DetailRow label="Jenis Addendum" value={labelJenisAddendum(addendum.jenis_addendum)} />
                            <DetailRow label="Nilai Kontrak Sebelum" value={formatRupiahAddendum(addendum.nilai_kontrak_sebelum)} />
                            <DetailRow label="Nilai Kontrak Sesudah" value={formatRupiahAddendum(addendum.nilai_kontrak_sesudah)} />
                            <DetailRow label="Selisih Nilai" value={formatDeltaNilai(deltaNilai)} />
                            <DetailRow label="Tgl. Selesai Sebelum" value={formatTanggalAddendum(addendum.tgl_selesai_sebelum)} />
                            <DetailRow label="Tgl. Selesai Sesudah" value={formatTanggalAddendum(addendum.tgl_selesai_sesudah)} />
                            <DetailRow label="Selisih Waktu" value={formatDeltaHari(deltaHari)} />
                            <DetailRow label="Alasan" value={addendum.alasan || '—'} />
                            <DetailRow label="Deskripsi Perubahan" value={addendum.deskripsi_perubahan || '—'} />
                            {addendum.alasan_penolakan && (
                                <DetailRow label="Alasan Penolakan" value={addendum.alasan_penolakan} />
                            )}
                        </CardContent>
                    </Card>

                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Konteks Pekerjaan</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <div className="flex items-start gap-2">
                                    <Briefcase className="mt-0.5 h-4 w-4 text-muted-foreground" />
                                    <div className="space-y-1.5">
                                        <p className="text-xs uppercase text-muted-foreground">Pekerjaan</p>
                                        {(() => {
                                            const pekerjaans = addendum.kontrak?.pekerjaans?.length
                                                ? addendum.kontrak.pekerjaans
                                                : (addendum.kontrak?.pekerjaan ? [addendum.kontrak.pekerjaan] : []);
                                            return pekerjaans.length > 0 ? pekerjaans.map((p) => (
                                                <div key={p.id}>
                                                    <p className="font-medium">{p.nama_paket}</p>
                                                    <p className="text-xs text-muted-foreground">{p.kode_rekening || '—'}</p>
                                                </div>
                                            )) : <p className="font-medium">—</p>;
                                        })()}
                                    </div>
                                </div>
                                <div className="flex items-start gap-2">
                                    <Building2 className="mt-0.5 h-4 w-4 text-muted-foreground" />
                                    <div>
                                        <p className="text-xs uppercase text-muted-foreground">Penyedia</p>
                                        <p className="font-medium">{addendum.kontrak?.penyedia?.nama || '—'}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-2">
                                    <User className="mt-0.5 h-4 w-4 text-muted-foreground" />
                                    <div>
                                        <p className="text-xs uppercase text-muted-foreground">SPK / Kode Paket</p>
                                        <p className="font-medium">{addendum.kontrak?.spk || addendum.kontrak?.kode_paket || '—'}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-2">
                                    <Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
                                    <div>
                                        <p className="text-xs uppercase text-muted-foreground">Nilai Kontrak Utama</p>
                                        <p className="font-medium">{formatRupiahAddendum(addendum.kontrak?.nilai_kontrak)}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-2">
                                    <Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
                                    <div>
                                        <p className="text-xs uppercase text-muted-foreground">Tgl. Selesai Kontrak</p>
                                        <p className="font-medium">{formatTanggalAddendum(addendum.kontrak?.tgl_selesai)}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Clock className="h-5 w-5 text-primary" />
                                    Timeline & Riwayat Persetujuan
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ol className="relative space-y-4 border-l border-border pl-4">
                                    {bangunTimelineAddendum(addendum).map((peristiwa) => (
                                        <li key={peristiwa.kunci} className="relative">
                                            <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary" aria-hidden />
                                            <p className="text-sm font-medium">
                                                {peristiwa.aksi}
                                                {peristiwa.transisi && (
                                                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                                                        {peristiwa.transisi}
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {[peristiwa.aktor, peristiwa.waktu ? formatWaktuAddendum(peristiwa.waktu) : null]
                                                    .filter(Boolean)
                                                    .join(' · ') || '—'}
                                            </p>
                                            {peristiwa.alasan && (
                                                <p className="mt-1 text-sm">{peristiwa.alasan}</p>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            </CardContent>
                        </Card>
                    </div>
                </div>

                <Card className="mt-6">
                    <CardHeader>
                        <CardTitle className="text-base">Dokumen Addendum</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <AddendumDocumentChecklist
                            attachments={addendum.attachments}
                            attachmentNomors={addendum.attachment_nomors}
                            isAdmin={isAdmin && aksi.canEdit}
                            savingNumbers={updateNumbersMutation.isPending}
                            onSaveNumbers={async (numbers) => { await updateNumbersMutation.mutateAsync(numbers); }}
                            canUpload={aksi.canEdit}
                            uploadingType={uploadingType}
                            onUpload={(type, file) => uploadMutation.mutate({ type, file })}
                        />
                    </CardContent>
                </Card>

                <Card className="mt-6">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-base">Nomor Dokumen Terkait</CardTitle>
                            {isAdmin && aksi.canEdit && (
                                <Button variant="outline" size="sm" onClick={() => setRegisterOpen(true)}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Tambah Nomor Dokumen
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        {registers.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">
                                Belum ada nomor dokumen terkait.
                            </p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Jenis Dokumen</TableHead>
                                        <TableHead>Nomor</TableHead>
                                        <TableHead>Tanggal</TableHead>
                                        <TableHead>Keterangan</TableHead>
                                        {isAdmin && aksi.canEdit && <TableHead className="text-right">Aksi</TableHead>}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {registers.map((register) => (
                                        <TableRow key={register.id}>
                                            <TableCell className="font-medium">{register.type?.name || '—'}</TableCell>
                                            <TableCell className="font-mono text-xs">{register.nomor}</TableCell>
                                            <TableCell className="whitespace-nowrap">{formatTanggalAddendum(register.tanggal)}</TableCell>
                                            <TableCell>{register.description || '—'}</TableCell>
                                            {isAdmin && aksi.canEdit && (
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        title="Hapus nomor dokumen"
                                                        aria-label={`Hapus nomor dokumen ${register.nomor}`}
                                                        disabled={deleteRegisterMutation.isPending}
                                                        onClick={() => deleteRegisterMutation.mutate(register.id)}
                                                    >
                                                        <X className="h-4 w-4" />
                                                    </Button>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>

                <Card className="mt-6">
                    <CardHeader>
                        <CardTitle className="text-base">Rincian Item</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        {items.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">Belum ada rincian item addendum.</p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Item</TableHead>
                                        <TableHead>Spesifikasi Sebelum</TableHead>
                                        <TableHead>Spesifikasi Sesudah</TableHead>
                                        <TableHead className="text-right">Volume Sebelum</TableHead>
                                        <TableHead className="text-right">Volume Sesudah</TableHead>
                                        <TableHead className="text-right">Harga Sebelum</TableHead>
                                        <TableHead className="text-right">Harga Sesudah</TableHead>
                                        <TableHead className="text-right">Subtotal Sebelum</TableHead>
                                        <TableHead className="text-right">Subtotal Sesudah</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {items.map((item, index) => (
                                        <TableRow key={item.id ?? index}>
                                            <TableCell className="font-medium">{item.nama_item || '—'}</TableCell>
                                            <TableCell>{item.spesifikasi_sebelum || '—'}</TableCell>
                                            <TableCell>{item.spesifikasi_sesudah || '—'}</TableCell>
                                            <TableCell className="text-right">{item.volume_sebelum ?? '—'}</TableCell>
                                            <TableCell className="text-right">{item.volume_sesudah ?? '—'}</TableCell>
                                            <TableCell className="text-right">{formatRupiahAddendum(item.harga_sebelum)}</TableCell>
                                            <TableCell className="text-right">{formatRupiahAddendum(item.harga_sesudah)}</TableCell>
                                            <TableCell className="text-right">{formatRupiahAddendum(item.subtotal_sebelum)}</TableCell>
                                            <TableCell className="text-right">{formatRupiahAddendum(item.subtotal_sesudah)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>

                <Dialog open={editOpen} onOpenChange={setEditOpen}>
                    <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-[720px]">
                        <DialogHeader>
                            <DialogTitle>Edit Data Addendum</DialogTitle>
                            <DialogDescription>
                                {addendum.status === 'ditolak'
                                    ? 'Menyimpan perubahan mengembalikan addendum Ditolak menjadi Draft.'
                                    : 'Ubah nilai kontrak, tanggal selesai, dan detail addendum.'}
                                {' '}Nomor lampiran yang sudah tercatat tetap dipertahankan.
                            </DialogDescription>
                        </DialogHeader>
                        {editForm && (
                            <AddendumFormFields
                                form={editForm}
                                onChange={setEditForm}
                                errors={editErrors}
                            />
                        )}
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={updateMutation.isPending}>
                                Batal
                            </Button>
                            <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
                                {updateMutation.isPending ? 'Menyimpan…' : 'Simpan Perubahan'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                <GeneratePaketAddendumDialog
                    addendumId={addendum.id}
                    open={paketOpen}
                    onOpenChange={setPaketOpen}
                />

                <RejectAddendumDialog
                    open={rejectOpen}
                    onOpenChange={setRejectOpen}
                    pending={rejectMutation.isPending}
                    onConfirm={(alasan) => rejectMutation.mutate({ addendumId: addendum.id, alasan })}
                />
                <ConfirmAddendumDialog
                    open={Boolean(konfirmasi)}
                    onOpenChange={(open) => { if (!open) setKonfirmasi(null); }}
                    title={konfirmasi?.judul ?? ''}
                    description={konfirmasi?.deskripsi ?? ''}
                    confirmLabel={konfirmasi?.label ?? 'Lanjutkan'}
                    destructive={konfirmasi?.destructive}
                    pending={aksiPending}
                    onConfirm={() => konfirmasi?.jalankan()}
                />

                <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
                    <DialogContent className="sm:max-w-[520px]">
                        <DialogHeader>
                            <DialogTitle>Tambah Nomor Dokumen</DialogTitle>
                            <DialogDescription>
                                Catat nomor dokumen addendum lain agar penomoran sejalan dengan register.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Jenis Dokumen</Label>
                                <Select
                                    value={regForm.type_id}
                                    onValueChange={(value) => setRegForm((prev) => ({ ...prev, type_id: value }))}
                                >
                                    <SelectTrigger aria-label="Jenis Dokumen">
                                        <SelectValue placeholder="Pilih jenis dokumen" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(documentTypes ?? []).map((type: DocumentType) => (
                                            <SelectItem key={type.id} value={String(type.id)}>
                                                {type.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="nomor-register">Nomor</Label>
                                <Input
                                    id="nomor-register"
                                    value={regForm.nomor}
                                    onChange={(event) => setRegForm((prev) => ({ ...prev, nomor: event.target.value }))}
                                    placeholder="Nomor dokumen"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Tanggal</Label>
                                <DatePickerField
                                    value={regForm.tanggal}
                                    onChange={(tanggal) => setRegForm((prev) => ({ ...prev, tanggal }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="keterangan-register">Keterangan</Label>
                                <Textarea
                                    id="keterangan-register"
                                    value={regForm.description}
                                    onChange={(event) => setRegForm((prev) => ({ ...prev, description: event.target.value }))}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setRegisterOpen(false)} disabled={createRegisterMutation.isPending}>
                                Batal
                            </Button>
                            <Button
                                onClick={() => createRegisterMutation.mutate({
                                    type_id: Number(regForm.type_id),
                                    nomor: regForm.nomor,
                                    tanggal: regForm.tanggal,
                                    description: regForm.description || undefined,
                                })}
                                disabled={createRegisterMutation.isPending || !regForm.type_id || !regForm.nomor || !regForm.tanggal}
                            >
                                {createRegisterMutation.isPending ? 'Menyimpan…' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </Main>
        </>
    );
}
