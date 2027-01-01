import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { DatePickerField } from '@/components/shared/DatePickerField';
import { getPenomoran } from '@/features/penomoran/api';
import { exportKontrakBmd } from '../api/kontrak';
import type { Kontrak } from '../types';
import {
    BMD_NOMOR_SURAT_MAX_LENGTH,
    buildBmdExportPayload,
    createBmdFormFromExisting,
    createDefaultBmdForm,
    validateBmdForm,
    type BmdSuratPernyataanForm,
} from '../lib/bmd-surat-pernyataan';
import {
    downloadKontrakBlob,
    getKontrakApiErrorMessage,
    sanitizeKontrakFileName,
} from '../lib/kontrak-list-utils';

type BmdSuratPernyataanModalProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    kontrak: Kontrak | null;
};

export function BmdSuratPernyataanModal({ open, onOpenChange, kontrak }: BmdSuratPernyataanModalProps) {
    const [form, setForm] = useState<BmdSuratPernyataanForm>(() => createDefaultBmdForm());
    const [isBusy, setIsBusy] = useState(false);
    const [isLoadingExisting, setIsLoadingExisting] = useState(false);
    const [existingLoadFailed, setExistingLoadFailed] = useState(false);
    const [nomorDariPenomoran, setNomorDariPenomoran] = useState(false);

    // Isian dimulai ulang setiap dialog dibuka. Bila kontrak ini sudah punya
    // nomor BMD aktif di ledger Penomoran, nomor terakhir itu dimunculkan
    // beserta tanggal suratnya; selama dimuat isian nonaktif supaya tidak
    // tertimpa. Gagal memuat tidak menghalangi isian manual.
    const kontrakId = kontrak?.id ?? null;
    useEffect(() => {
        if (!open) return;
        setForm(createDefaultBmdForm());
        setExistingLoadFailed(false);
        setNomorDariPenomoran(false);
        setIsLoadingExisting(false);
        if (kontrakId === null) return;

        let cancelled = false;
        setIsLoadingExisting(true);
        getPenomoran({ modul: 'bmd', status: 'aktif', kontrak_id: kontrakId, page: 1, per_page: 1 })
            .then((respons) => {
                if (cancelled) return;
                const existing = respons.data[0];
                if (existing) {
                    setForm(createBmdFormFromExisting(existing));
                    setNomorDariPenomoran(true);
                }
            })
            .catch((err: unknown) => {
                if (cancelled) return;
                console.error('Memuat nomor BMD existing gagal:', err);
                setExistingLoadFailed(true);
            })
            .finally(() => {
                if (!cancelled) setIsLoadingExisting(false);
            });
        return () => {
            cancelled = true;
        };
    }, [open, kontrakId]);

    const pekerjaanName = kontrak?.pekerjaans?.[0]?.nama_paket || 'Kontrak';
    const errors = validateBmdForm(form);
    const isDisabled = isBusy || isLoadingExisting;
    const canSubmit = errors.length === 0 && !isDisabled && kontrak !== null;

    const handleExport = async () => {
        if (!kontrak || !canSubmit) return;

        setIsBusy(true);
        const toastId = toast.loading(`Menyiapkan surat pernyataan BMD ${pekerjaanName}...`);
        try {
            const blob = await exportKontrakBmd(kontrak.id, buildBmdExportPayload(form));
            const fileName = `Surat_Pernyataan_BMD_${sanitizeKontrakFileName(pekerjaanName)}.docx`;
            downloadKontrakBlob(blob, fileName);
            toast.success('Surat pernyataan BMD berhasil digenerate', { id: toastId });
            onOpenChange(false);
        } catch (err: unknown) {
            console.error('Export surat pernyataan BMD failed:', err);
            toast.error(getKontrakApiErrorMessage(err, 'Gagal generate surat pernyataan BMD'), { id: toastId });
        } finally {
            setIsBusy(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !isBusy && onOpenChange(next)}>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle>Surat Pernyataan BMD</DialogTitle>
                    <DialogDescription>
                        Tanggal surat untuk{' '}
                        <span className="font-semibold text-foreground">{pekerjaanName}</span>. Nomor surat boleh
                        dikosongkan untuk diambil dari Penomoran. Nama dan NIP pejabat diambil dari Pengaturan.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="bmd_nomor_surat">Nomor surat</Label>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                disabled={isDisabled || form.nomor_surat === ''}
                                onClick={() => setForm({ ...form, nomor_surat: '' })}
                            >
                                Kosongkan
                            </Button>
                        </div>
                        <Input
                            id="bmd_nomor_surat"
                            value={form.nomor_surat}
                            placeholder={
                                isLoadingExisting
                                    ? 'Memuat nomor yang sudah ada...'
                                    : 'Kosongkan untuk nomor otomatis, contoh: 900/001/KEU-SP/DPKP/2026'
                            }
                            maxLength={BMD_NOMOR_SURAT_MAX_LENGTH}
                            disabled={isDisabled}
                            onChange={(e) => setForm({ ...form, nomor_surat: e.target.value })}
                        />
                        {isLoadingExisting ? (
                            <p className="text-xs text-muted-foreground">
                                Memuat nomor BMD yang sudah ada untuk kontrak ini...
                            </p>
                        ) : existingLoadFailed ? (
                            <p className="text-xs text-muted-foreground">
                                Nomor yang sudah ada gagal dimuat. Kosongkan untuk memakai nomor existing atau nomor
                                otomatis dari Penomoran, atau isi manual.
                            </p>
                        ) : nomorDariPenomoran ? (
                            <p className="text-xs text-muted-foreground">
                                Nomor terakhir tercatat di Penomoran dan dipakai lagi bila dikosongkan. Isi nomor lain
                                secara manual bila ingin menggantinya.
                            </p>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                Kosongkan untuk mengambil nomor otomatis jenis BMD dari Penomoran
                                (900/nomor urut/KEU-SP/DPKP/tahun), atau isi manual maksimal{' '}
                                {BMD_NOMOR_SURAT_MAX_LENGTH} karakter.
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label>Tanggal surat</Label>
                            <DatePickerField
                                value={form.tanggal_surat}
                                disabled={isDisabled}
                                onChange={(value) => setForm({ ...form, tanggal_surat: value || '' })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Tanggal perolehan</Label>
                            <DatePickerField
                                value={form.tanggal_perolehan}
                                disabled={isDisabled}
                                onChange={(value) => setForm({ ...form, tanggal_perolehan: value || '' })}
                            />
                        </div>
                    </div>

                    {errors.length > 0 && !isLoadingExisting && (
                        <p className="text-xs text-muted-foreground">
                            Belum bisa diunduh: {errors[0]}
                        </p>
                    )}
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isBusy}>
                        Batal
                    </Button>
                    <Button type="button" onClick={() => void handleExport()} disabled={!canSubmit}>
                        Unduh
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
