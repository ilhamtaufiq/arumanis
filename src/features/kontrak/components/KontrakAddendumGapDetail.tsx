import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    Briefcase,
    Building2,
    Clock,
    FileText,
    PlusCircle,
    User,
} from 'lucide-react';
import { toast } from 'sonner';
import {
    createKontrakAddendum,
    getKontrakAddendumRegisterGaps,
    getKontrakById,
} from '../api/kontrak';
import { getApiErrorMessage } from '@/lib/api-error-message';
import {
    adaKesalahanForm,
    formatRupiahAddendum,
    formatTanggalPanjangAddendum,
    KELAS_STATUS_ADDENDUM,
    labelStatusAddendum,
    validasiFormAddendum,
    type KesalahanFormAddendum,
} from '../lib/addendum-utils';
import type { KontrakAddendumPayload } from '../types';
import { AddendumDocumentChecklist } from './AddendumDocumentChecklist';
import { AddendumFormFields } from './AddendumFormFields';
import { RegisterGapBanner } from './RegisterGapBanner';
import { invalidateAddendumQueries } from './addendum-cache';
import { useAuthStore } from '@/stores/auth-stores';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="grid grid-cols-1 gap-1 border-b border-border/50 py-3 last:border-0 sm:grid-cols-3">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
            <span className="text-sm font-medium sm:col-span-2 break-words">{value ?? '—'}</span>
        </div>
    );
}

export default function KontrakAddendumGapDetail() {
    const { registerId } = useParams({ strict: false });
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.auth.user);
    const isAdmin = Boolean(user?.roles?.includes('admin'));

    const { data: registerGaps, isLoading, error, refetch } = useQuery({
        queryKey: ['kontrak-addendums', 'register-gaps'],
        queryFn: getKontrakAddendumRegisterGaps,
        enabled: isAdmin,
    });

    const gap = registerGaps?.items.find(
        (item) => item.register_id === Number(registerId),
    );

    // Kontrak induk untuk nilai/tanggal berjalan dan addendum_ke berikutnya.
    const { data: kontrakData } = useQuery({
        queryKey: ['kontrak', gap ? String(gap.kontrak_id) : 'gap'],
        queryFn: () => getKontrakById(gap!.kontrak_id),
        enabled: Boolean(gap),
    });
    const kontrak = kontrakData?.data;

    const [createOpen, setCreateOpen] = useState(false);
    const [form, setForm] = useState<KontrakAddendumPayload | null>(null);
    const [errors, setErrors] = useState<KesalahanFormAddendum>({});
    const formDisiapkanUntuk = useRef<number | null>(null);

    useEffect(() => {
        if (!gap || formDisiapkanUntuk.current === gap.register_id) return;
        // Tunggu kontrak bila belum termuat agar nilai default bukan 0.
        if (!kontrak && gap.nilai_kontrak_berjalan == null && gap.nilai_kontrak == null) return;
        formDisiapkanUntuk.current = gap.register_id;
        const addendums = kontrak?.addendums ?? [];
        const keBerikutnya = gap.addendum_ke_berikutnya
            ?? (addendums.length > 0
                ? Math.max(...addendums.map((a) => a.addendum_ke)) + 1
                : gap.addendum_count + 1);
        const nilaiBerjalan = kontrak?.nilai_kontrak_berjalan
            ?? gap.nilai_kontrak_berjalan
            ?? kontrak?.latest_approved_addendum?.nilai_kontrak_sesudah
            ?? kontrak?.nilai_kontrak
            ?? gap.nilai_kontrak
            ?? gap.nilai
            ?? 0;
        const tglSelesaiBerjalan = kontrak?.tgl_selesai_berjalan
            ?? gap.tgl_selesai_berjalan
            ?? kontrak?.latest_approved_addendum?.tgl_selesai_sesudah
            ?? kontrak?.tgl_selesai
            ?? gap.tgl_selesai
            ?? '';
        setForm({
            addendum_ke: keBerikutnya,
            nomor_addendum: gap.nomor_register,
            tanggal_addendum: gap.tanggal_register?.slice(0, 10) || new Date().toISOString().slice(0, 10),
            jenis_addendum: 'lainnya',
            alasan: 'Penambahan dan/atau pengurangan volume pekerjaan',
            deskripsi_perubahan:
                'Berdasarkan hasil perhitungan ulang volume pekerjaan di lapangan (Mutual Check/MC-0), ditemukan beberapa kondisi yang mengharuskan dilakukannya perubahan beberapa volume pekerjaan.',
            nilai_kontrak_sebelum: nilaiBerjalan,
            nilai_kontrak_sesudah: nilaiBerjalan,
            tgl_selesai_sebelum: tglSelesaiBerjalan,
            tgl_selesai_sesudah: tglSelesaiBerjalan,
            register_id: gap.register_id,
        });
    }, [gap, kontrak]);

    const createMutation = useMutation({
        mutationFn: (payload: KontrakAddendumPayload) =>
            // Nomor hasil editan pengguna dipakai apa adanya, tidak ditimpa nomor register.
            createKontrakAddendum(gap!.kontrak_id, payload),
        onSuccess: (result) => {
            toast.success('Addendum berhasil dibuat sebagai Draft');
            setCreateOpen(false);
            invalidateAddendumQueries(queryClient, {
                addendumId: result.data.id,
                kontrakId: gap?.kontrak_id,
            });
            // Arahkan ke detail addendum baru, bukan tetap di halaman gap yang
            // datanya sudah tidak ada setelah dilengkapi.
            void navigate({
                to: '/kontrak-addendums/$id',
                params: { id: String(result.data.id) },
            });
        },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Gagal membuat addendum')),
    });

    const handleCreate = () => {
        if (!form) return;
        const hasil = validasiFormAddendum(form);
        setErrors(hasil);
        if (adaKesalahanForm(hasil)) {
            toast.error('Periksa kembali isian form addendum.');
            return;
        }
        createMutation.mutate(form);
    };

    if (!isAdmin) {
        return (
            <>
                <Header />
                <Main>
                    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
                        <p className="font-medium text-destructive">Halaman ini hanya dapat diakses admin.</p>
                        <Button variant="outline" className="mt-4" asChild>
                            <Link to="/kontrak-addendums">Kembali ke daftar</Link>
                        </Button>
                    </div>
                </Main>
            </>
        );
    }

    if (isLoading) {
        return (
            <>
                <Header />
                <Main>
                    <Skeleton className="h-10 w-64 mb-6" />
                    <Skeleton className="h-48 w-full" />
                </Main>
            </>
        );
    }

    if (error || !gap) {
        return (
            <>
                <Header />
                <Main>
                    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
                        <p className="font-medium text-destructive">
                            {error
                                ? getApiErrorMessage(error, 'Data register-gap gagal dimuat.')
                                : 'Data ketidaksesuaian register tidak ditemukan atau sudah dilengkapi.'}
                        </p>
                        <div className="mt-4 flex justify-center gap-2">
                            {error && (
                                <Button variant="outline" onClick={() => void refetch()}>Coba lagi</Button>
                            )}
                            <Button variant="outline" asChild>
                                <Link to="/kontrak-addendums">Kembali ke daftar</Link>
                            </Button>
                        </div>
                    </div>
                </Main>
            </>
        );
    }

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
                        <h1 className="text-2xl font-bold tracking-tight">Addendum Perlu Dilengkapi</h1>
                        <Badge variant="outline" className={KELAS_STATUS_ADDENDUM.perlu_dilengkapi}>
                            {labelStatusAddendum('perlu_dilengkapi')}
                        </Badge>
                    </div>
                    <p className="font-mono text-sm text-muted-foreground">{gap.nomor_register}</p>
                </div>

                {/* Satu kartu peringatan saja; status rinci ada di dalamnya. */}
                <RegisterGapBanner gaps={[gap]} />

                {(gap.description || gap.nilai != null) && (
                    <Card className="mt-6">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <FileText className="h-5 w-5 text-primary" />
                                Keterangan Register
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm">
                            {gap.description ? (
                                <DetailRow label="Keterangan" value={gap.description} />
                            ) : null}
                            {gap.nilai != null ? (
                                <DetailRow label="Nilai" value={formatRupiahAddendum(gap.nilai)} />
                            ) : null}
                        </CardContent>
                    </Card>
                )}

                <Card className="mt-6 border-primary/30 bg-primary/5">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <PlusCircle className="h-5 w-5 text-primary" />
                            Lengkapi Addendum
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground">
                            Buat data addendum sebagai Draft dari nomor register ini, lalu
                            lengkapi lampiran dan ajukan dari halaman detailnya.
                        </p>
                        <Button
                            onClick={() => setCreateOpen(true)}
                            disabled={createMutation.isPending || !form}
                        >
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Buat Addendum untuk Register Ini
                        </Button>
                    </CardContent>
                </Card>

                <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <FileText className="h-5 w-5 text-primary" />
                                Informasi Register
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <DetailRow label="Addendum Ke" value={form?.addendum_ke ?? '—'} />
                            <DetailRow label="Nomor Addendum" value={gap.nomor_register} />
                            <DetailRow label="Status" value={labelStatusAddendum('perlu_dilengkapi')} />
                            <DetailRow label="Tanggal Register" value={formatTanggalPanjangAddendum(gap.tanggal_register)} />
                            <DetailRow label="Nilai Kontrak Berjalan" value={formatRupiahAddendum(form?.nilai_kontrak_sebelum)} />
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
                                    <div className="space-y-2">
                                        <p className="text-xs uppercase text-muted-foreground">Pekerjaan</p>
                                        {(() => {
                                            const pekerjaans = gap.pekerjaans?.length
                                                ? gap.pekerjaans
                                                : (gap.pekerjaan ? [gap.pekerjaan] : []);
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
                                        <p className="font-medium">{gap.penyedia?.nama || '—'}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-2">
                                    <User className="mt-0.5 h-4 w-4 text-muted-foreground" />
                                    <div>
                                        <p className="text-xs uppercase text-muted-foreground">Pengawas</p>
                                        <p className="font-medium">{gap.pengawas?.nama || '—'}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Clock className="h-5 w-5 text-primary" />
                                    Status Data
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div>
                                    <p className="text-xs uppercase text-muted-foreground">Sumber register</p>
                                    <p className="font-medium">{gap.type_name || gap.type_code || 'Addendum'}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-muted-foreground">Addendum tercatat di sistem</p>
                                    <p className="font-medium">{gap.addendum_count} data</p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>

                <Card className="mt-6">
                    <CardHeader>
                        <CardTitle className="text-base">Dokumen Addendum</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <AddendumDocumentChecklist attachments={[]} />
                    </CardContent>
                </Card>

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-[720px]">
                        <DialogHeader>
                            <DialogTitle>Buat Addendum dari Register</DialogTitle>
                            <DialogDescription>
                                Lengkapi data addendum untuk register {gap.nomor_register}.
                                Nilai dan tanggal awal diambil dari kontrak berjalan dan
                                tanggal register; nomor dapat diubah dan hasil ubahan dipakai.
                            </DialogDescription>
                        </DialogHeader>
                        {form && (
                            <AddendumFormFields
                                form={form}
                                onChange={setForm}
                                errors={errors}
                                nomorHint="Nomor awal dari register dokumen. Bila diubah, nomor hasil ubahan yang disimpan."
                            />
                        )}
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={createMutation.isPending}>
                                Batal
                            </Button>
                            <Button onClick={handleCreate} disabled={createMutation.isPending || !form}>
                                {createMutation.isPending ? 'Menyimpan…' : 'Simpan Draft Addendum'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </Main>
        </>
    );
}
