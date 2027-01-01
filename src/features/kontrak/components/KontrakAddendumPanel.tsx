import { useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Plus, Send, Check, X, Upload, FileText, Eye, PlayCircle, Trash2, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import {
    approveKontrakAddendum,
    cancelAddendumNumberReservations,
    createKontrakAddendum,
    deleteKontrakAddendum,
    generateAddendumNumbers,
    processKontrakAddendum,
    rejectKontrakAddendum,
    submitKontrakAddendum,
    uploadKontrakAddendum,
} from '../api/kontrak';
import { ADDENDUM_ATTACHMENT_TYPES, type AddendumAttachmentType } from '../lib/addendum-constants';
import {
    aksiAddendum,
    adaKesalahanForm,
    defaultJenisNomorAddendum,
    formatRupiahAddendum,
    formatTanggalAddendum,
    JUMLAH_NOMOR_GENERATE_ADDENDUM,
    KELAS_STATUS_ADDENDUM,
    labelStatusAddendum,
    petakanNomorGenerateAddendum,
    TEKS_SYARAT_AJUKAN,
    validasiFormAddendum,
    type KesalahanFormAddendum,
    type KodeJenisNomorAddendum,
} from '../lib/addendum-utils';
import { getApiErrorMessage } from '@/lib/api-error-message';
import type { Kontrak, KontrakAddendum, KontrakAddendumPayload } from '../types';
import { AddendumFormFields } from './AddendumFormFields';
import { ConfirmAddendumDialog, RejectAddendumDialog } from './AddendumWorkflowDialogs';
import { invalidateAddendumQueries } from './addendum-cache';
import { useAuthStore } from '@/stores/auth-stores';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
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
import { orEmpty } from '@/lib/utils';

function statusBadge(status: string) {
    return (
        <Badge variant="outline" className={KELAS_STATUS_ADDENDUM[status] || KELAS_STATUS_ADDENDUM.draft}>
            {labelStatusAddendum(status)}
        </Badge>
    );
}

type Konfirmasi = {
    judul: string;
    deskripsi: string;
    label: string;
    destructive?: boolean;
    jalankan: () => void;
} | null;

export function KontrakAddendumPanel({ kontrak }: { kontrak: Kontrak }) {
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.auth.user);
    const roles = user?.roles?.map((role) => role.toLowerCase()) ?? [];
    const isAdmin = roles.includes('admin');
    const isPengawas = roles.includes('pengawas');
    const addendums = orEmpty(kontrak.addendums);
    const latestApproved = [...addendums]
        .filter((item) => item.status === 'disetujui')
        .sort((a, b) => b.addendum_ke - a.addendum_ke)[0];

    const nextAddendumKe = (addendums.reduce((max, item) => Math.max(max, item.addendum_ke), 0) || 0) + 1;
    const defaultNilaiSebelum = latestApproved?.nilai_kontrak_sesudah ?? kontrak.nilai_kontrak_berjalan ?? kontrak.nilai_kontrak ?? 0;
    const defaultTglSelesaiSebelum = latestApproved?.tgl_selesai_sesudah ?? kontrak.tgl_selesai_berjalan ?? kontrak.tgl_selesai ?? '';

    const formAwal = (): KontrakAddendumPayload => ({
        addendum_ke: nextAddendumKe,
        nomor_addendum: '',
        tanggal_addendum: new Date().toISOString().slice(0, 10),
        jenis_addendum: 'lainnya',
        alasan: '',
        deskripsi_perubahan: '',
        nilai_kontrak_sebelum: defaultNilaiSebelum,
        nilai_kontrak_sesudah: defaultNilaiSebelum,
        tgl_selesai_sebelum: defaultTglSelesaiSebelum,
        tgl_selesai_sesudah: defaultTglSelesaiSebelum,
    });

    const [dialogOpen, setDialogOpen] = useState(false);
    const [form, setForm] = useState<KontrakAddendumPayload>(formAwal);
    // Jenis dokumen nomor addendum; default mengikuti kontrak induk.
    const [jenisNomor, setJenisNomor] = useState<KodeJenisNomorAddendum>(() =>
        defaultJenisNomorAddendum(kontrak));
    const [errors, setErrors] = useState<KesalahanFormAddendum>({});
    const [konfirmasi, setKonfirmasi] = useState<Konfirmasi>(null);
    const [rejectTarget, setRejectTarget] = useState<KontrakAddendum | null>(null);
    const [uploadTarget, setUploadTarget] = useState<KontrakAddendum | null>(null);
    const [uploadType, setUploadType] = useState<AddendumAttachmentType>('cco');
    const uploadInputRef = useRef<HTMLInputElement | null>(null);
    // Reservasi 10 nomor hasil generate (addendum + 9 lampiran) yang belum
    // tersimpan; dibatalkan saat form Batal, atau sesudah simpan bila nomor
    // addendum yang tersimpan bukan nomor pertama hasil generate (nomor
    // diubah manual sehingga reservasi tidak tertaut).
    const [reservasi, setReservasi] = useState<{ ledgerIds: number[]; numbers: string[] }>({
        ledgerIds: [],
        numbers: [],
    });
    const [membatalkanReservasi, setMembatalkanReservasi] = useState(false);

    const versions = useMemo(() => {
        if (kontrak.contract_versions?.length) return kontrak.contract_versions;
        return [
            {
                type: 'utama' as const,
                label: 'Kontrak Utama',
                nomor: kontrak.spk || kontrak.kode_paket,
                tanggal: kontrak.tgl_spk,
                nilai_kontrak: kontrak.nilai_kontrak,
                tgl_selesai: kontrak.tgl_selesai,
                status: 'utama',
            },
            ...addendums.map((item) => ({
                type: 'addendum' as const,
                id: item.id,
                label: `Addendum ke-${item.addendum_ke}`,
                addendum_ke: item.addendum_ke,
                nomor: item.nomor_addendum,
                tanggal: item.tanggal_addendum,
                nilai_kontrak: item.nilai_kontrak_sesudah,
                tgl_selesai: item.tgl_selesai_sesudah,
                status: item.status,
            })),
        ];
    }, [addendums, kontrak]);

    const invalidate = (addendumId?: number) =>
        invalidateAddendumQueries(queryClient, { addendumId, kontrakId: kontrak.id });

    const createMutation = useMutation({
        mutationFn: () => createKontrakAddendum(kontrak.id, form),
        onSuccess: (result) => {
            toast.success('Addendum berhasil dibuat sebagai Draft');
            const nomorTersimpan = result.data.nomor_addendum?.trim();
            // Hanya nomor pertama hasil generate yang menautkan reservasi;
            // nomor lampiran di daftar tidak dihitung sebagai nomor addendum.
            if (reservasi.ledgerIds.length > 0 && nomorTersimpan !== reservasi.numbers[0]?.trim()) {
                void batalkanReservasi(reservasi.ledgerIds);
            }
            setReservasi({ ledgerIds: [], numbers: [] });
            setDialogOpen(false);
            invalidate(result.data.id);
        },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal membuat addendum')),
    });

    const submitMutation = useMutation({
        mutationFn: (id: number) => submitKontrakAddendum(id),
        onSuccess: (_r, id) => { toast.success('Addendum berhasil diajukan'); setKonfirmasi(null); invalidate(id); },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal mengajukan addendum')),
    });

    const processMutation = useMutation({
        mutationFn: (addendum: KontrakAddendum) =>
            processKontrakAddendum(addendum.id, { nomor_addendum: addendum.nomor_addendum?.trim() || undefined }),
        onSuccess: (_r, addendum) => { toast.success('Addendum diproses'); setKonfirmasi(null); invalidate(addendum.id); },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal memproses addendum')),
    });

    const approveMutation = useMutation({
        mutationFn: (addendum: KontrakAddendum) =>
            approveKontrakAddendum(addendum.id, { nomor_addendum: addendum.nomor_addendum?.trim() || undefined }),
        onSuccess: (_r, addendum) => { toast.success('Addendum disetujui'); setKonfirmasi(null); invalidate(addendum.id); },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal menyetujui addendum')),
    });

    const rejectMutation = useMutation({
        mutationFn: ({ id, alasan }: { id: number; alasan: string }) => rejectKontrakAddendum(id, alasan),
        onSuccess: (_r, { id }) => { toast.success('Addendum ditolak'); setRejectTarget(null); invalidate(id); },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal menolak addendum')),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => deleteKontrakAddendum(id),
        onSuccess: (_r, id) => { toast.success('Addendum dihapus'); setKonfirmasi(null); invalidate(id); },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal menghapus addendum')),
    });

    const uploadMutation = useMutation({
        mutationFn: ({ id, type, file }: { id: number; type: AddendumAttachmentType; file: File }) => {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('type', type);
            return uploadKontrakAddendum(id, formData);
        },
        onSuccess: (_r, { id }) => { toast.success('Dokumen addendum berhasil diunggah'); setUploadTarget(null); invalidate(id); },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal mengunggah dokumen addendum')),
    });

    const generateMutation = useMutation({
        mutationFn: async () => {
            // Generate ulang (mis. nomor dikosongkan manual) membatalkan
            // reservasi lama dulu supaya nomor tidak menumpuk di ledger.
            if (reservasi.ledgerIds.length > 0) {
                await batalkanReservasi(reservasi.ledgerIds);
            }
            return generateAddendumNumbers(kontrak.id, {
                tanggal: form.tanggal_addendum || new Date().toISOString().slice(0, 10),
                count: JUMLAH_NOMOR_GENERATE_ADDENDUM,
                jenis_kode: jenisNomor,
            });
        },
        onSuccess: (result) => {
            const { nomor_addendum: nomor, attachment_nomor } =
                petakanNomorGenerateAddendum(result.numbers);
            if (!nomor) {
                toast.error('Server tidak mengembalikan nomor addendum.');
                return;
            }
            const ledgerIds = result.ledger_ids ?? [];
            setReservasi({ ledgerIds, numbers: result.numbers ?? [] });
            setForm((prev) => ({ ...prev, nomor_addendum: nomor, attachment_nomor }));
            toast.success(`${result.numbers?.length ?? 1} nomor dibuat. Nomor addendum: ${nomor}`);
            if (ledgerIds.length === 0) {
                toast.warning('Reservasi nomor tidak membawa ledger_id, sehingga pembatalan otomatis saat form dibatalkan belum dapat dilakukan.');
            }
        },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Gagal membuat nomor addendum')),
    });

    const batalkanReservasi = async (ledgerIds: number[]) => {
        if (ledgerIds.length === 0) return;
        setMembatalkanReservasi(true);
        try {
            const hasil = await cancelAddendumNumberReservations(kontrak.id, { ledger_ids: ledgerIds });
            if (hasil.cancelled_ledger_ids.length < ledgerIds.length) {
                toast.warning('Sebagian reservasi nomor tidak dibatalkan server dan mungkin masih aktif di ledger penomoran.');
            }
            void queryClient.invalidateQueries({ queryKey: ['penomoran'] });
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal membatalkan reservasi nomor addendum'));
        } finally {
            setMembatalkanReservasi(false);
        }
    };

    const tutupForm = async () => {
        await batalkanReservasi(reservasi.ledgerIds);
        setReservasi({ ledgerIds: [], numbers: [] });
        setDialogOpen(false);
    };

    const handleCreate = () => {
        const hasil = validasiFormAddendum({ ...form, tgl_mulai: kontrak.tgl_spk });
        setErrors(hasil);
        if (adaKesalahanForm(hasil)) {
            toast.error('Periksa kembali isian form addendum.');
            return;
        }
        createMutation.mutate();
    };

    const aksiPending = submitMutation.isPending || processMutation.isPending
        || approveMutation.isPending || rejectMutation.isPending || deleteMutation.isPending;

    return (
        <>
            <Card className="border-border/40 shadow-sm overflow-hidden bg-card/50 backdrop-blur-sm">
                <CardHeader className="bg-muted/30 border-b border-border/40 py-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <CardTitle className="text-base flex items-center gap-2">
                            <FileText className="w-5 h-5 text-primary" />
                            Versi Kontrak & Addendum
                        </CardTitle>
                        {isAdmin && (
                            <Button
                                size="sm"
                                onClick={() => {
                                    setForm(formAwal());
                                    setJenisNomor(defaultJenisNomorAddendum(kontrak));
                                    setErrors({});
                                    setReservasi({ ledgerIds: [], numbers: [] });
                                    setDialogOpen(true);
                                }}
                            >
                                <Plus className="w-4 h-4 mr-2" />
                                Addendum
                            </Button>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Versi</TableHead>
                                    <TableHead>Nomor</TableHead>
                                    <TableHead>Tanggal</TableHead>
                                    <TableHead className="text-right">Nilai</TableHead>
                                    <TableHead>Tgl. Selesai</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {versions.map((version) => {
                                    const addendum = version.type === 'addendum'
                                        ? addendums.find((item) => item.id === version.id)
                                        : undefined;
                                    const aksi = addendum ? aksiAddendum(addendum, { isAdmin, isPengawas }) : null;
                                    return (
                                        <TableRow key={`${version.type}-${version.id ?? 'utama'}`}>
                                            <TableCell className="font-medium whitespace-nowrap">{version.label}</TableCell>
                                            <TableCell className="min-w-[180px]">{version.nomor || '—'}</TableCell>
                                            <TableCell className="whitespace-nowrap">{formatTanggalAddendum(version.tanggal)}</TableCell>
                                            <TableCell className="text-right whitespace-nowrap">{formatRupiahAddendum(version.nilai_kontrak)}</TableCell>
                                            <TableCell className="whitespace-nowrap">{formatTanggalAddendum(version.tgl_selesai)}</TableCell>
                                            <TableCell>{statusBadge(version.status)}</TableCell>
                                            <TableCell className="text-right">
                                                {addendum && aksi ? (
                                                    <div className="flex flex-wrap justify-end gap-2">
                                                        <Button size="icon" variant="outline" title="Detail addendum" aria-label={`Detail Addendum ke-${addendum.addendum_ke}`} asChild>
                                                            <Link to="/kontrak-addendums/$id" params={{ id: String(addendum.id) }}>
                                                                <Eye className="w-4 h-4" />
                                                            </Link>
                                                        </Button>
                                                        {aksi.canSubmit && (
                                                            <Button
                                                                size="icon"
                                                                variant="outline"
                                                                title="Ajukan addendum"
                                                                aria-label={`Ajukan Addendum ke-${addendum.addendum_ke}`}
                                                                disabled={aksiPending}
                                                                onClick={() => setKonfirmasi({
                                                                    judul: 'Ajukan Addendum',
                                                                    deskripsi: `Addendum akan diajukan. ${TEKS_SYARAT_AJUKAN}`,
                                                                    label: 'Ajukan',
                                                                    jalankan: () => submitMutation.mutate(addendum.id),
                                                                })}
                                                            >
                                                                <Send className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        {aksi.canProcess && (
                                                            <Button
                                                                size="icon"
                                                                variant="outline"
                                                                title="Proses addendum"
                                                                aria-label={`Proses Addendum ke-${addendum.addendum_ke}`}
                                                                disabled={aksiPending}
                                                                onClick={() => setKonfirmasi({
                                                                    judul: 'Proses Addendum',
                                                                    deskripsi: 'Addendum Diajukan akan diproses admin sebelum dapat disetujui.',
                                                                    label: 'Proses',
                                                                    jalankan: () => processMutation.mutate(addendum),
                                                                })}
                                                            >
                                                                <PlayCircle className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        {aksi.canApprove && (
                                                            <Button
                                                                size="icon"
                                                                variant="outline"
                                                                title="Setujui addendum"
                                                                aria-label={`Setujui Addendum ke-${addendum.addendum_ke}`}
                                                                disabled={aksiPending}
                                                                className="border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                                                                onClick={() => setKonfirmasi({
                                                                    judul: 'Setujui Addendum',
                                                                    deskripsi: 'Addendum Diproses akan disetujui dan menjadi versi kontrak yang berlaku.',
                                                                    label: 'Setujui',
                                                                    jalankan: () => approveMutation.mutate(addendum),
                                                                })}
                                                            >
                                                                <Check className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        {aksi.canReject && (
                                                            <Button
                                                                size="icon"
                                                                variant="outline"
                                                                title="Tolak addendum"
                                                                aria-label={`Tolak Addendum ke-${addendum.addendum_ke}`}
                                                                disabled={aksiPending}
                                                                className="ml-2 border-destructive/40 text-destructive hover:bg-destructive/10"
                                                                onClick={() => setRejectTarget(addendum)}
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        {aksi.canEdit && (
                                                            <Button
                                                                size="icon"
                                                                variant="outline"
                                                                title="Unggah dokumen addendum"
                                                                aria-label={`Unggah dokumen Addendum ke-${addendum.addendum_ke}`}
                                                                disabled={uploadMutation.isPending}
                                                                onClick={() => setUploadTarget(addendum)}
                                                            >
                                                                <Upload className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        {aksi.canDelete && (
                                                            <Button
                                                                size="icon"
                                                                variant="outline"
                                                                title="Hapus addendum"
                                                                aria-label={`Hapus Addendum ke-${addendum.addendum_ke}`}
                                                                disabled={aksiPending}
                                                                className="border-destructive/40 text-destructive hover:bg-destructive/10"
                                                                onClick={() => setKonfirmasi({
                                                                    judul: 'Hapus Addendum',
                                                                    deskripsi: 'Addendum ini akan dihapus beserta lampirannya. Tindakan ini tidak dapat dibatalkan.',
                                                                    label: 'Hapus',
                                                                    destructive: true,
                                                                    jalankan: () => deleteMutation.mutate(addendum.id),
                                                                })}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">Baseline</span>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) void tutupForm(); }}>
                <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-[1080px]">
                    <DialogHeader>
                        <DialogTitle>Tambah Addendum Kontrak</DialogTitle>
                        <DialogDescription>
                            Addendum disimpan sebagai Draft tanpa mengubah data kontrak utama.
                            Alur: Draft, Diajukan, Diproses, lalu Disetujui atau Ditolak.
                        </DialogDescription>
                    </DialogHeader>
                    <AddendumFormFields
                        form={form}
                        onChange={setForm}
                        errors={errors}
                        jenisNomor={jenisNomor}
                        onJenisNomorChange={setJenisNomor}
                        nomorHint={`Nomor wajib terisi sebelum addendum diajukan. Buat ${JUMLAH_NOMOR_GENERATE_ADDENDUM} nomor membuat nomor addendum dan 9 nomor lampiran sekaligus. Membatalkan form membatalkan reservasi nomor hasil generate.`}
                        nomorAction={!form.nomor_addendum ? (
                            <Button
                                type="button"
                                variant="outline"
                                className="shrink-0"
                                disabled={generateMutation.isPending}
                                aria-label="Buat nomor addendum dan lampiran otomatis"
                                onClick={() => generateMutation.mutate()}
                            >
                                <Wand2 className="mr-1.5 h-4 w-4" />
                                {generateMutation.isPending ? 'Membuat…' : `Buat ${JUMLAH_NOMOR_GENERATE_ADDENDUM} nomor`}
                            </Button>
                        ) : undefined}
                    />
                    {reservasi.numbers.length > 0 && (
                        <div className="rounded-md border border-border/60 bg-muted/30 p-3">
                            <p className="text-sm font-medium">Nomor hasil generate</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Nomor lampiran ikut tersimpan saat draft dibuat. Berkas lampirannya tetap diunggah terpisah.
                            </p>
                            <ul className="mt-2 space-y-1 text-xs">
                                <li>
                                    <span className="font-medium">Nomor addendum:</span>{' '}
                                    {reservasi.numbers[0]}
                                </li>
                                {Object.entries(ADDENDUM_ATTACHMENT_TYPES).map(([tipe, label], indeks) => (
                                    reservasi.numbers[indeks + 1] ? (
                                        <li key={tipe}>
                                            <span className="font-medium">{label}:</span>{' '}
                                            {reservasi.numbers[indeks + 1]}
                                        </li>
                                    ) : null
                                ))}
                            </ul>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => void tutupForm()} disabled={createMutation.isPending || membatalkanReservasi}>
                            Batal
                        </Button>
                        <Button onClick={handleCreate} disabled={createMutation.isPending}>
                            {createMutation.isPending ? 'Menyimpan…' : 'Simpan Draft Addendum'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={Boolean(uploadTarget)} onOpenChange={(open) => { if (!open) setUploadTarget(null); }}>
                <DialogContent className="sm:max-w-[520px]">
                    <DialogHeader>
                        <DialogTitle>Unggah Dokumen Addendum</DialogTitle>
                        <DialogDescription>
                            Pilih tipe dokumen, lalu pilih berkas. Tipe dikirim ke server bersama berkas.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label>Tipe Dokumen</Label>
                        <Select value={uploadType} onValueChange={(value: AddendumAttachmentType) => setUploadType(value)}>
                            <SelectTrigger aria-label="Tipe Dokumen Addendum">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.entries(ADDENDUM_ATTACHMENT_TYPES).map(([value, label]) => (
                                    <SelectItem key={value} value={value}>{label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <input
                        ref={uploadInputRef}
                        type="file"
                        className="sr-only"
                        aria-label="Pilih berkas dokumen addendum"
                        disabled={uploadMutation.isPending}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file && uploadTarget) {
                                uploadMutation.mutate({ id: uploadTarget.id, type: uploadType, file });
                            }
                            event.target.value = '';
                        }}
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setUploadTarget(null)} disabled={uploadMutation.isPending}>
                            Batal
                        </Button>
                        <Button onClick={() => uploadInputRef.current?.click()} disabled={uploadMutation.isPending}>
                            <Upload className="mr-1.5 h-4 w-4" />
                            {uploadMutation.isPending ? 'Mengunggah…' : 'Pilih Berkas'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <RejectAddendumDialog
                open={Boolean(rejectTarget)}
                onOpenChange={(open) => { if (!open) setRejectTarget(null); }}
                pending={rejectMutation.isPending}
                onConfirm={(alasan) => {
                    if (rejectTarget) rejectMutation.mutate({ id: rejectTarget.id, alasan });
                }}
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
        </>
    );
}
