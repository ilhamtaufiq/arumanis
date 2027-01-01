import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/api-error-message';
import { downloadBlob } from '@/lib/download-file';
import { Button } from '@/components/ui/button';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { generatePaketAddendum, getGeneratePaketPrefill } from '../api/kontrak';
import { formatRupiahAddendum } from '../lib/addendum-utils';
import {
    formKePayload,
    MODEL_ADENDUM_OPTIONS,
    prefillKeForm,
    type GeneratePaketForm,
} from '../lib/generate-paket-addendum';

interface Props {
    addendumId: number;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

type FieldErrors = Record<string, string>;

function ekstrakFieldErrors(error: unknown): FieldErrors {
    if (!(error instanceof ApiError)) return {};
    const data = error.data as { errors?: Record<string, string[] | string> } | undefined;
    if (!data?.errors) return {};
    const hasil: FieldErrors = {};
    for (const [field, pesan] of Object.entries(data.errors)) {
        hasil[field] = Array.isArray(pesan) ? pesan.join(' ') : pesan;
    }
    return hasil;
}

function SectionTitle({ children, description }: { children: React.ReactNode; description?: string }) {
    return (
        <div>
            <h3 className="text-sm font-semibold">{children}</h3>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
    );
}

interface TextFieldProps {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    type?: 'text' | 'date' | 'time' | 'number';
    placeholder?: string;
    error?: string;
    className?: string;
}

function TextField({ id, label, value, onChange, type = 'text', placeholder, error, className }: TextFieldProps) {
    return (
        <div className={`space-y-2 ${className ?? ''}`}>
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                type={type}
                value={value}
                placeholder={placeholder}
                aria-invalid={Boolean(error)}
                onChange={(event) => onChange(event.target.value)}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
    );
}

export function GeneratePaketAddendumDialog({ addendumId, open, onOpenChange }: Props) {
    const [form, setForm] = useState<GeneratePaketForm | null>(null);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

    const {
        data: prefill,
        isLoading,
        error,
        refetch,
        isRefetching,
    } = useQuery({
        queryKey: ['kontrak-addendum-generate-paket-prefill', addendumId],
        queryFn: () => getGeneratePaketPrefill(addendumId),
        enabled: open,
    });

    // Isi ulang form dari prefill setiap dialog dibuka; editan pengguna
    // tidak tertimpa selama dialog tetap terbuka.
    useEffect(() => {
        if (open && prefill) {
            setForm(prefillKeForm(prefill));
            setFieldErrors({});
        }
        if (!open) {
            setForm(null);
        }
    }, [open, prefill]);

    const generateMutation = useMutation({
        mutationFn: (payloadForm: GeneratePaketForm) =>
            generatePaketAddendum(addendumId, formKePayload(payloadForm)),
        onSuccess: ({ blob, filename }) => {
            downloadBlob(blob, filename);
            toast.success('Paket addendum berhasil dibuat dan diunduh');
            onOpenChange(false);
        },
        onError: (generateError) => {
            setFieldErrors(ekstrakFieldErrors(generateError));
            toast.error(getApiErrorMessage(generateError, 'Gagal membuat paket addendum'));
        },
    });

    const ubahDokumen = <K extends keyof GeneratePaketForm['dokumen']>(
        dokumen: K,
        field: keyof GeneratePaketForm['dokumen'][K],
        value: string,
    ) => {
        setForm((prev) =>
            prev
                ? { ...prev, dokumen: { ...prev.dokumen, [dokumen]: { ...prev.dokumen[dokumen], [field]: value } } }
                : prev,
        );
    };

    const ubahPejabat = (field: keyof GeneratePaketForm['pejabat'], value: string) => {
        setForm((prev) => (prev ? { ...prev, pejabat: { ...prev.pejabat, [field]: value } } : prev));
    };

    const ubahPenyedia = (field: keyof GeneratePaketForm['penyedia'], value: string) => {
        setForm((prev) => (prev ? { ...prev, penyedia: { ...prev.penyedia, [field]: value } } : prev));
    };

    const err = (field: string) => fieldErrors[field];
    const ringkasan = prefill?.ringkasan_cco;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-[760px]">
                <DialogHeader>
                    <DialogTitle>Generate Paket Addendum</DialogTitle>
                    <DialogDescription>
                        Isian terisi otomatis dari data addendum dan dapat diubah sebelum berkas Excel dibuat.
                        Mengubah nomor atau tanggal di form ini tidak mengubah data addendum maupun penomoran;
                        perubahan hanya berlaku pada berkas hasil generate. Field yang dikosongkan akan kosong
                        pada berkas.
                    </DialogDescription>
                </DialogHeader>

                {isLoading && (
                    <div className="space-y-4" aria-label="Memuat isian paket addendum">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-40 w-full" />
                    </div>
                )}

                {error && !isLoading && (
                    <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                        <p className="text-sm text-destructive">
                            Gagal memuat isian paket addendum: {getApiErrorMessage(error, error.message)}
                        </p>
                        <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isRefetching}>
                            {isRefetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Coba lagi
                        </Button>
                    </div>
                )}

                {form && prefill && !isLoading && (
                    <div className="space-y-8">
                        {(prefill.kontrak.pekerjaan || prefill.kontrak.nomor_kontrak_awal) && (
                            <div className="rounded-lg border bg-muted/40 p-4 text-sm">
                                <p className="font-medium">{prefill.kontrak.pekerjaan || 'Pekerjaan'}</p>
                                <p className="text-xs text-muted-foreground">
                                    {[
                                        prefill.kontrak.nomor_kontrak_awal,
                                        prefill.kontrak.lokasi,
                                        prefill.kontrak.tahun_anggaran
                                            ? `TA ${prefill.kontrak.tahun_anggaran}`
                                            : null,
                                    ]
                                        .filter(Boolean)
                                        .join(' • ')}
                                </p>
                            </div>
                        )}

                        <section className="space-y-4">
                            <SectionTitle>Model dan Alasan Perubahan</SectionTitle>
                            {!prefill.model_terdeteksi && (
                                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
                                    {prefill.catatan_model ||
                                        'Model adendum tidak terdeteksi otomatis. Pilih model yang sesuai sebelum generate.'}
                                </p>
                            )}
                            <div className="grid gap-4 md:grid-cols-[1fr_160px]">
                                <div className="space-y-2">
                                    <Label htmlFor="paket-model">Model adendum</Label>
                                    <Select
                                        value={form.model || undefined}
                                        onValueChange={(value) =>
                                            setForm((prev) => (prev ? { ...prev, model: value } : prev))}
                                    >
                                        <SelectTrigger id="paket-model" aria-invalid={Boolean(err('model'))}>
                                            <SelectValue placeholder="Pilih model adendum" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {MODEL_ADENDUM_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {err('model') && <p className="text-xs text-destructive">{err('model')}</p>}
                                </div>
                                <TextField
                                    id="paket-addendum-ke"
                                    label="Addendum ke"
                                    type="number"
                                    value={form.addendum_ke}
                                    error={err('addendum_ke')}
                                    onChange={(value) =>
                                        setForm((prev) => (prev ? { ...prev, addendum_ke: value } : prev))}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="paket-alasan">Alasan / deskripsi perubahan</Label>
                                <Textarea
                                    id="paket-alasan"
                                    rows={3}
                                    value={form.alasan_perubahan}
                                    aria-invalid={Boolean(err('alasan_perubahan'))}
                                    onChange={(event) =>
                                        setForm((prev) =>
                                            prev ? { ...prev, alasan_perubahan: event.target.value } : prev)}
                                />
                                {err('alasan_perubahan') && (
                                    <p className="text-xs text-destructive">{err('alasan_perubahan')}</p>
                                )}
                            </div>
                        </section>

                        <Separator />

                        <section className="space-y-6">
                            <SectionTitle description="Nomor dan tanggal tiap dokumen dalam paket. Nomor permohonan berasal dari penyedia dan diisi manual bila belum tercatat.">
                                Dokumen Paket
                            </SectionTitle>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Surat Permohonan Penyedia</h4>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <TextField
                                        id="paket-permohonan-nomor"
                                        label="Nomor surat permohonan (manual dari penyedia)"
                                        value={form.dokumen.permohonan.nomor}
                                        error={err('dokumen.permohonan.nomor')}
                                        onChange={(v) => ubahDokumen('permohonan', 'nomor', v)}
                                    />
                                    <TextField
                                        id="paket-permohonan-tanggal"
                                        label="Tanggal permohonan"
                                        type="date"
                                        value={form.dokumen.permohonan.tanggal}
                                        error={err('dokumen.permohonan.tanggal')}
                                        onChange={(v) => ubahDokumen('permohonan', 'tanggal', v)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Surat Undangan</h4>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <TextField
                                        id="paket-undangan-nomor"
                                        label="Nomor undangan"
                                        value={form.dokumen.undangan.nomor}
                                        error={err('dokumen.undangan.nomor')}
                                        onChange={(v) => ubahDokumen('undangan', 'nomor', v)}
                                    />
                                    <TextField
                                        id="paket-undangan-tanggal"
                                        label="Tanggal undangan"
                                        type="date"
                                        value={form.dokumen.undangan.tanggal}
                                        error={err('dokumen.undangan.tanggal')}
                                        onChange={(v) => ubahDokumen('undangan', 'tanggal', v)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Risalah / Rapat Pembahasan</h4>
                                <div className="grid gap-4 md:grid-cols-3">
                                    <TextField
                                        id="paket-risalah-tanggal"
                                        label="Tanggal rapat"
                                        type="date"
                                        value={form.dokumen.risalah.tanggal}
                                        error={err('dokumen.risalah.tanggal')}
                                        onChange={(v) => ubahDokumen('risalah', 'tanggal', v)}
                                    />
                                    <TextField
                                        id="paket-risalah-jam"
                                        label="Jam rapat"
                                        type="time"
                                        value={form.dokumen.risalah.jam}
                                        error={err('dokumen.risalah.jam')}
                                        onChange={(v) => ubahDokumen('risalah', 'jam', v)}
                                    />
                                    <TextField
                                        id="paket-risalah-tempat"
                                        label="Tempat rapat"
                                        value={form.dokumen.risalah.tempat}
                                        error={err('dokumen.risalah.tempat')}
                                        onChange={(v) => ubahDokumen('risalah', 'tempat', v)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Berita Acara Negosiasi</h4>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <TextField
                                        id="paket-ba-negosiasi-nomor"
                                        label="Nomor BA negosiasi"
                                        value={form.dokumen.ba_negosiasi.nomor}
                                        error={err('dokumen.ba_negosiasi.nomor')}
                                        onChange={(v) => ubahDokumen('ba_negosiasi', 'nomor', v)}
                                    />
                                    <TextField
                                        id="paket-ba-negosiasi-tanggal"
                                        label="Tanggal BA negosiasi"
                                        type="date"
                                        value={form.dokumen.ba_negosiasi.tanggal}
                                        error={err('dokumen.ba_negosiasi.tanggal')}
                                        onChange={(v) => ubahDokumen('ba_negosiasi', 'tanggal', v)}
                                    />
                                    <TextField
                                        id="paket-ba-negosiasi-tempat"
                                        label="Tempat negosiasi"
                                        value={form.dokumen.ba_negosiasi.tempat}
                                        error={err('dokumen.ba_negosiasi.tempat')}
                                        onChange={(v) => ubahDokumen('ba_negosiasi', 'tempat', v)}
                                    />
                                    <TextField
                                        id="paket-ba-negosiasi-dasar"
                                        label="Dasar negosiasi"
                                        value={form.dokumen.ba_negosiasi.dasar}
                                        error={err('dokumen.ba_negosiasi.dasar')}
                                        onChange={(v) => ubahDokumen('ba_negosiasi', 'dasar', v)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Berita Acara Penelitian</h4>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <TextField
                                        id="paket-ba-penelitian-nomor"
                                        label="Nomor BA penelitian"
                                        value={form.dokumen.ba_penelitian.nomor}
                                        error={err('dokumen.ba_penelitian.nomor')}
                                        onChange={(v) => ubahDokumen('ba_penelitian', 'nomor', v)}
                                    />
                                    <TextField
                                        id="paket-ba-penelitian-tanggal"
                                        label="Tanggal BA penelitian"
                                        type="date"
                                        value={form.dokumen.ba_penelitian.tanggal}
                                        error={err('dokumen.ba_penelitian.tanggal')}
                                        onChange={(v) => ubahDokumen('ba_penelitian', 'tanggal', v)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Berita Acara CCO</h4>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <TextField
                                        id="paket-ba-cco-nomor"
                                        label="Nomor BA CCO"
                                        value={form.dokumen.ba_cco.nomor}
                                        error={err('dokumen.ba_cco.nomor')}
                                        onChange={(v) => ubahDokumen('ba_cco', 'nomor', v)}
                                    />
                                    <TextField
                                        id="paket-ba-cco-tanggal"
                                        label="Tanggal BA CCO"
                                        type="date"
                                        value={form.dokumen.ba_cco.tanggal}
                                        error={err('dokumen.ba_cco.tanggal')}
                                        onChange={(v) => ubahDokumen('ba_cco', 'tanggal', v)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Adendum Kontrak</h4>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <TextField
                                        id="paket-adendum-nomor"
                                        label="Nomor adendum"
                                        value={form.dokumen.adendum.nomor}
                                        error={err('dokumen.adendum.nomor')}
                                        onChange={(v) => ubahDokumen('adendum', 'nomor', v)}
                                    />
                                    <TextField
                                        id="paket-adendum-tanggal"
                                        label="Tanggal adendum"
                                        type="date"
                                        value={form.dokumen.adendum.tanggal}
                                        error={err('dokumen.adendum.tanggal')}
                                        onChange={(v) => ubahDokumen('adendum', 'tanggal', v)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-sm font-medium">Surat Perintah</h4>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <TextField
                                        id="paket-perintah-nomor"
                                        label="Nomor surat perintah"
                                        value={form.dokumen.perintah.nomor}
                                        error={err('dokumen.perintah.nomor')}
                                        onChange={(v) => ubahDokumen('perintah', 'nomor', v)}
                                    />
                                    <TextField
                                        id="paket-perintah-tanggal"
                                        label="Tanggal surat perintah"
                                        type="date"
                                        value={form.dokumen.perintah.tanggal}
                                        error={err('dokumen.perintah.tanggal')}
                                        onChange={(v) => ubahDokumen('perintah', 'tanggal', v)}
                                    />
                                </div>
                            </div>
                        </section>

                        <Separator />

                        <section className="space-y-4">
                            <SectionTitle>Pejabat dan Tim Peneliti</SectionTitle>
                            <div className="grid gap-4 md:grid-cols-2">
                                <TextField id="paket-nama-ppk" label="Nama PPK" value={form.pejabat.nama_ppk} error={err('pejabat.nama_ppk')} onChange={(v) => ubahPejabat('nama_ppk', v)} />
                                <TextField id="paket-nip-ppk" label="NIP PPK" value={form.pejabat.nip_ppk} error={err('pejabat.nip_ppk')} onChange={(v) => ubahPejabat('nip_ppk', v)} />
                                <TextField id="paket-jabatan-ppk" label="Jabatan PPK" value={form.pejabat.jabatan_ppk} error={err('pejabat.jabatan_ppk')} onChange={(v) => ubahPejabat('jabatan_ppk', v)} />
                                <TextField id="paket-alamat-ppk" label="Alamat PPK" value={form.pejabat.alamat_ppk} error={err('pejabat.alamat_ppk')} onChange={(v) => ubahPejabat('alamat_ppk', v)} />
                                <TextField id="paket-dasar-sk-ppk" label="Dasar SK PPK" value={form.pejabat.dasar_sk_ppk} error={err('pejabat.dasar_sk_ppk')} onChange={(v) => ubahPejabat('dasar_sk_ppk', v)} className="md:col-span-2" />
                                <TextField id="paket-nama-pptk" label="Nama PPTK" value={form.pejabat.nama_pptk} error={err('pejabat.nama_pptk')} onChange={(v) => ubahPejabat('nama_pptk', v)} />
                                <TextField id="paket-nama-pengawas" label="Nama pengawas lapangan" value={form.pejabat.nama_pengawas} error={err('pejabat.nama_pengawas')} onChange={(v) => ubahPejabat('nama_pengawas', v)} />
                                <TextField id="paket-ketua-tim" label="Ketua tim peneliti" value={form.pejabat.ketua_tim} error={err('pejabat.ketua_tim')} onChange={(v) => ubahPejabat('ketua_tim', v)} />
                                <TextField id="paket-anggota-tim-1" label="Anggota tim peneliti 1" value={form.pejabat.anggota_tim_1} error={err('pejabat.anggota_tim_1')} onChange={(v) => ubahPejabat('anggota_tim_1', v)} />
                                <TextField id="paket-anggota-tim-2" label="Anggota tim peneliti 2" value={form.pejabat.anggota_tim_2} error={err('pejabat.anggota_tim_2')} onChange={(v) => ubahPejabat('anggota_tim_2', v)} />
                                <TextField id="paket-anggota-tim-3" label="Anggota tim peneliti 3" value={form.pejabat.anggota_tim_3} error={err('pejabat.anggota_tim_3')} onChange={(v) => ubahPejabat('anggota_tim_3', v)} />
                                <TextField id="paket-sk-tim" label="Nomor SK tim peneliti" value={form.pejabat.sk_tim_peneliti} error={err('pejabat.sk_tim_peneliti')} onChange={(v) => ubahPejabat('sk_tim_peneliti', v)} />
                                <TextField id="paket-dasar-sk-tim" label="Dasar SK tim peneliti" value={form.pejabat.dasar_sk_tim} error={err('pejabat.dasar_sk_tim')} onChange={(v) => ubahPejabat('dasar_sk_tim', v)} className="md:col-span-2" />
                            </div>
                        </section>

                        <Separator />

                        <section className="space-y-4">
                            <SectionTitle>Penyedia</SectionTitle>
                            <div className="grid gap-4 md:grid-cols-2">
                                <TextField id="paket-penyedia-nama" label="Nama penyedia" value={form.penyedia.nama} error={err('penyedia.nama')} onChange={(v) => ubahPenyedia('nama', v)} />
                                <TextField id="paket-penyedia-direktur" label="Direktur / penanggung jawab" value={form.penyedia.direktur} error={err('penyedia.direktur')} onChange={(v) => ubahPenyedia('direktur', v)} />
                                <TextField id="paket-penyedia-alamat" label="Alamat penyedia" value={form.penyedia.alamat} error={err('penyedia.alamat')} onChange={(v) => ubahPenyedia('alamat', v)} className="md:col-span-2" />
                                <TextField id="paket-penyedia-pelaksana" label="Pelaksana lapangan" value={form.penyedia.pelaksana} error={err('penyedia.pelaksana')} onChange={(v) => ubahPenyedia('pelaksana', v)} />
                                <TextField id="paket-penyedia-akta" label="Akta perusahaan" value={form.penyedia.akta} error={err('penyedia.akta')} onChange={(v) => ubahPenyedia('akta', v)} />
                            </div>
                        </section>

                        <Separator />

                        <section className="space-y-4">
                            <SectionTitle description="Pratinjau dari item CCO addendum. Untuk mengubah item, gunakan form edit addendum yang sudah ada.">
                                Ringkasan CCO
                            </SectionTitle>
                            <dl className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-sm sm:grid-cols-2">
                                <div>
                                    <dt className="text-xs text-muted-foreground">Nilai awal</dt>
                                    <dd className="font-medium">{formatRupiahAddendum(ringkasan?.nilai_awal)}</dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">Total tambah</dt>
                                    <dd className="font-medium">{formatRupiahAddendum(ringkasan?.total_tambah)}</dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">Total kurang</dt>
                                    <dd className="font-medium">{formatRupiahAddendum(ringkasan?.total_kurang)}</dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">Nilai akhir</dt>
                                    <dd className="font-medium">{formatRupiahAddendum(ringkasan?.nilai_akhir)}</dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">Jumlah item</dt>
                                    <dd className="font-medium">{ringkasan?.jumlah_item ?? '—'}</dd>
                                </div>
                            </dl>
                        </section>
                    </div>
                )}

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={generateMutation.isPending}>
                        Batal
                    </Button>
                    <Button
                        onClick={() => form && generateMutation.mutate(form)}
                        disabled={!form || isLoading || generateMutation.isPending}
                    >
                        {generateMutation.isPending ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <FileSpreadsheet className="mr-2 h-4 w-4" />
                        )}
                        Generate &amp; Unduh
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
