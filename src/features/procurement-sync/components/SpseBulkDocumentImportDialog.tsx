import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CircleSlash, FileDown, Loader2, OctagonPause, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    fetchSpsePackageDocuments,
    importSpsePackageDocuments,
} from '@/features/procurement-sync/api';
import {
    buildSpseBulkImportDocuments,
    formatSpseBulkImportSummary,
    planSpseBulkImport,
    summarizeSpseBulkImport,
    type SpseBulkImportStatus,
} from '@/features/procurement-sync/lib/spse-bulk-import';
import {
    PESAN_TIDAK_SHARED,
    ringkasHasilImportSpse,
} from '@/features/procurement-sync/lib/spse-import-hasil';
import { getApiErrorMessage } from '@/lib/api-error-message';
import type { ProcurementStagingPaket } from '@/features/procurement-sync/types';

type Phase = 'konfirmasi' | 'berjalan' | 'selesai';

interface BulkEntry {
    row: ProcurementStagingPaket;
    pekerjaanId: number | null;
    queued: boolean;
    status: SpseBulkImportStatus;
    imported: number;
    failed: number;
    /** Berkas dilewati dedupe backend karena sudah ada. */
    skippedFiles: number;
    /** Berkas hasil import yang tidak terikat kontrak (tidak shared). */
    tidakShared: number;
    message: string | null;
    /** Peringatan tidak shared / alasan dilewati, tampil walau berhasil. */
    warning: string | null;
}

interface SpseBulkDocumentImportDialogProps {
    /** Baris staging tercentang (snapshot saat dialog dibuka). */
    rows: ProcurementStagingPaket[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

function statusBadge(entry: BulkEntry, phase: Phase) {
    if (entry.status === 'memproses') {
        return (
            <Badge variant="secondary">
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                Memproses
            </Badge>
        );
    }
    if (entry.status === 'berhasil') {
        return (
            <Badge>
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Berhasil ({entry.imported} berkas
                {entry.skippedFiles > 0 ? `, ${entry.skippedFiles} dilewati` : ''}
                {entry.failed > 0 ? `, ${entry.failed} gagal` : ''})
            </Badge>
        );
    }
    if (entry.status === 'gagal') {
        return (
            <Badge variant="destructive">
                <XCircle className="mr-1 h-3 w-3" />
                Gagal
            </Badge>
        );
    }
    if (entry.status === 'dilewati') {
        return (
            <Badge variant="outline">
                <CircleSlash className="mr-1 h-3 w-3" />
                Dilewati{entry.skippedFiles > 0 ? ` (${entry.skippedFiles} berkas sudah ada)` : ''}
            </Badge>
        );
    }
    return <Badge variant="outline">{phase === 'konfirmasi' ? 'Siap diimport' : 'Menunggu'}</Badge>;
}

/**
 * Import berkas SPSE untuk semua baris staging tercentang sekaligus.
 *
 * Dijalankan sekuensial satu pekerjaan demi satu memakai endpoint import
 * per pekerjaan yang sama dengan dialog import single (backend mengunduh
 * berkas dari SPSE, jadi tidak paralel). Dokumen yang ikut sama seperti
 * pilihan otomatis dialog single. Paket yang sama hanya diimport sekali
 * dalam satu batch (lihat planSpseBulkImport); import ulang berkas yang
 * sudah ada dilewati dedupe backend dan dilaporkan per baris, dan berkas
 * yang tidak terikat kontrak diberi peringatan tidak shared.
 */
export function SpseBulkDocumentImportDialog({
    rows,
    open,
    onOpenChange,
}: SpseBulkDocumentImportDialogProps) {
    const [entries, setEntries] = useState<BulkEntry[]>([]);
    const [phase, setPhase] = useState<Phase>('konfirmasi');
    const [stopRequested, setStopRequested] = useState(false);
    const stopRef = useRef(false);
    const runningRef = useRef(false);

    // Snapshot antrean saat dialog dibuka; perubahan centang di belakang
    // dialog tidak mengubah batch yang sedang ditampilkan/dijalankan.
    useEffect(() => {
        if (!open) return;
        setPhase('konfirmasi');
        setStopRequested(false);
        stopRef.current = false;
        setEntries(
            planSpseBulkImport(rows).map((entry) => ({
                row: entry.row,
                pekerjaanId: entry.pekerjaanId,
                queued: entry.queued,
                status: entry.queued ? 'menunggu' : 'dilewati',
                imported: 0,
                failed: 0,
                skippedFiles: 0,
                tidakShared: 0,
                message: entry.skipReason,
                warning: null,
            })),
        );
        // rows adalah snapshot dari pemanggil saat tombol diklik.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const queuedCount = useMemo(() => entries.filter((e) => e.queued).length, [entries]);
    const skippedCount = entries.length - queuedCount;
    const summary = useMemo(() => summarizeSpseBulkImport(entries), [entries]);

    const patchEntry = (index: number, patch: Partial<BulkEntry>) => {
        setEntries((prev) => prev.map((e, i) => (i === index ? { ...e, ...patch } : e)));
    };

    const handleStart = async () => {
        if (runningRef.current || queuedCount === 0) return;
        runningRef.current = true;
        stopRef.current = false;
        setStopRequested(false);
        setPhase('berjalan');

        // Salinan lokal untuk ringkasan akhir; state entries hanya tampilan.
        const results: BulkEntry[] = entries.map((e) => ({ ...e }));

        for (let i = 0; i < results.length; i += 1) {
            const entry = results[i];
            if (!entry.queued || entry.pekerjaanId === null) continue;
            if (stopRef.current) {
                entry.status = 'dilewati';
                entry.message = 'Dibatalkan — import dihentikan sebelum pekerjaan ini';
                patchEntry(i, { status: entry.status, message: entry.message });
                continue;
            }
            entry.status = 'memproses';
            entry.message = null;
            entry.warning = null;
            patchEntry(i, { status: 'memproses', message: null, warning: null });
            try {
                const res = await fetchSpsePackageDocuments(
                    entry.row.kode_paket,
                    entry.row.jenis_paket ?? undefined,
                );
                const documents = buildSpseBulkImportDocuments(res.data);
                if (documents.length === 0) {
                    entry.status = 'dilewati';
                    entry.message = 'Tidak ada dokumen terpilih otomatis di paket ini';
                } else {
                    const imported = await importSpsePackageDocuments({
                        pekerjaan_id: entry.pekerjaanId,
                        kode_paket: entry.row.kode_paket,
                        documents,
                    });
                    const hasil = ringkasHasilImportSpse(
                        imported.results,
                        entry.row.matched_kontrak_id,
                    );
                    // Tanpa rincian per berkas, pakai hitungan ringkas backend.
                    const adaRincian = (imported.results?.length ?? 0) > 0;
                    entry.imported = adaRincian ? hasil.terimport : imported.imported;
                    entry.failed = adaRincian ? hasil.gagal : imported.failed;
                    entry.skippedFiles = adaRincian ? hasil.dilewati : (imported.dilewati ?? 0);
                    entry.tidakShared = hasil.tidakShared;
                    const peringatan: string[] = [];
                    if (hasil.tidakShared > 0) {
                        peringatan.push(
                            `${hasil.tidakShared} berkas tidak shared: ${PESAN_TIDAK_SHARED}`,
                        );
                    }
                    if (hasil.dilewati > 0 && hasil.alasanDilewati.length > 0) {
                        peringatan.push(
                            `${hasil.dilewati} berkas dilewati — ${hasil.alasanDilewati.join('; ')}`,
                        );
                    }
                    entry.warning = peringatan.length > 0 ? peringatan.join(' ') : null;
                    if (entry.imported === 0 && entry.failed > 0) {
                        entry.status = 'gagal';
                        entry.message =
                            `Tidak ada berkas terimport (${entry.failed} gagal)` +
                            (hasil.alasanGagalPertama ? `: ${hasil.alasanGagalPertama}` : '');
                    } else if (entry.imported === 0 && entry.skippedFiles > 0) {
                        entry.status = 'dilewati';
                        entry.message =
                            hasil.alasanDilewati.join('; ') ||
                            'Semua berkas sudah ada, tidak ada yang diimport ulang';
                    } else {
                        entry.status = 'berhasil';
                        entry.message = imported.message;
                    }
                }
            } catch (e) {
                // Kegagalan satu pekerjaan tidak menghentikan sisanya.
                entry.status = 'gagal';
                entry.message = getApiErrorMessage(e, 'Import dokumen gagal');
            }
            patchEntry(i, {
                status: entry.status,
                imported: entry.imported,
                failed: entry.failed,
                skippedFiles: entry.skippedFiles,
                tidakShared: entry.tidakShared,
                message: entry.message,
                warning: entry.warning,
            });
        }

        runningRef.current = false;
        setPhase('selesai');
        const ringkasan = formatSpseBulkImportSummary(summarizeSpseBulkImport(results));
        if (results.some((e) => e.status === 'gagal' || e.tidakShared > 0)) {
            toast.warning(`Import berkas massal selesai: ${ringkasan}`);
        } else {
            toast.success(`Import berkas massal selesai: ${ringkasan}`);
        }
    };

    const handleStop = () => {
        stopRef.current = true;
        setStopRequested(true);
    };

    const handleOpenChange = (next: boolean) => {
        // Tidak bisa ditutup di tengah proses; berhenti dulu lewat tombol
        // Berhenti (pekerjaan yang sedang berjalan diselesaikan).
        if (!next && phase === 'berjalan') return;
        onOpenChange(next);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                className="max-h-[85vh] overflow-y-auto sm:max-w-2xl"
                showCloseButton={phase !== 'berjalan'}
            >
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileDown className="h-5 w-5" />
                        Import ke Berkas — {queuedCount} pekerjaan
                    </DialogTitle>
                    <DialogDescription>
                        {phase === 'konfirmasi' &&
                            'Dokumen SPSE semua pekerjaan tercentang diimport sekaligus, satu per satu.'}
                        {phase === 'berjalan' &&
                            'Import berjalan satu pekerjaan demi satu. Dialog tidak bisa ditutup sampai selesai atau dihentikan.'}
                        {phase === 'selesai' && `Selesai: ${formatSpseBulkImportSummary(summary)}.`}
                    </DialogDescription>
                </DialogHeader>

                {phase === 'konfirmasi' && (
                    <div className="space-y-2 text-sm text-muted-foreground">
                        <p>
                            Dokumen yang ikut sama seperti import per pekerjaan: file asli dan
                            halaman HTML rincian (Administrasi dan Teknis, Harga) yang dikonversi
                            menjadi PDF. Endpoint lama tidak ikut. Jenis dokumen mengikuti halaman
                            sumber (SPSE/Penawaran) dan label tetap nama file.
                        </p>
                        <p className="rounded-md border border-border bg-muted/40 px-3 py-2">
                            Berkas yang sudah pernah diimport dilewati otomatis oleh server
                            (tidak membuat salinan baru) dan dilaporkan sebagai dilewati.
                            Paket yang sama juga hanya diimport sekali dalam batch ini.
                        </p>
                        {skippedCount > 0 && (
                            <p>
                                {skippedCount} baris tercentang dilewati (belum cocok, tidak ada
                                pekerjaan, atau duplikat) — alasannya tercantum di daftar.
                            </p>
                        )}
                    </div>
                )}

                <ul className="max-h-[45vh] divide-y overflow-y-auto rounded-md border">
                    {entries.map((entry, index) => (
                        <li key={`${entry.row.id}-${index}`} className="space-y-1 px-3 py-2">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium" title={entry.row.nama_paket}>
                                        {entry.row.pekerjaan?.nama_paket ?? entry.row.nama_paket}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground" title={entry.row.nama_paket}>
                                        <span className="font-mono">{entry.row.kode_paket}</span>
                                        {' · '}
                                        {entry.row.nama_paket}
                                    </p>
                                </div>
                                {statusBadge(entry, phase)}
                            </div>
                            {entry.warning && (
                                <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-xs text-foreground">
                                    {entry.warning}
                                </p>
                            )}
                            {entry.message && entry.status !== 'berhasil' && (
                                <p
                                    className={
                                        entry.status === 'gagal'
                                            ? 'text-xs text-destructive'
                                            : 'text-xs text-muted-foreground'
                                    }
                                >
                                    {entry.message}
                                </p>
                            )}
                        </li>
                    ))}
                    {entries.length === 0 && (
                        <li className="px-3 py-4 text-center text-sm text-muted-foreground">
                            Tidak ada baris tercentang.
                        </li>
                    )}
                </ul>

                {phase === 'selesai' && (
                    <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
                        Ringkasan: {formatSpseBulkImportSummary(summary)}.
                    </p>
                )}

                <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
                    <p className="text-xs text-muted-foreground sm:mr-auto">
                        {phase === 'berjalan'
                            ? stopRequested
                                ? 'Berhenti sesudah pekerjaan yang sedang berjalan selesai.'
                                : 'Berhenti tidak membatalkan pekerjaan yang sedang berjalan.'
                            : `${queuedCount} pekerjaan diimport, ${skippedCount} baris dilewati.`}
                    </p>
                    <div className="flex flex-wrap justify-end gap-2">
                        {phase === 'konfirmasi' && (
                            <>
                                <Button variant="outline" onClick={() => onOpenChange(false)}>
                                    Batal
                                </Button>
                                <Button
                                    onClick={() => void handleStart()}
                                    disabled={queuedCount === 0}
                                >
                                    <FileDown className="mr-2 h-4 w-4" />
                                    Mulai Import ({queuedCount})
                                </Button>
                            </>
                        )}
                        {phase === 'berjalan' && (
                            <Button
                                variant="destructive"
                                onClick={handleStop}
                                disabled={stopRequested}
                            >
                                <OctagonPause className="mr-2 h-4 w-4" />
                                {stopRequested ? 'Menghentikan…' : 'Berhenti'}
                            </Button>
                        )}
                        {phase === 'selesai' && (
                            <Button onClick={() => onOpenChange(false)}>Tutup</Button>
                        )}
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
