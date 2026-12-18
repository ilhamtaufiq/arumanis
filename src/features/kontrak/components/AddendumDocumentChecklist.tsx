import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Eye, FileText, Pencil, Upload, XCircle } from 'lucide-react';
import type { KontrakAddendumAttachment } from '../types';
import { buildAttachmentChecklist, type AddendumAttachmentType } from '../lib/addendum-constants';
import { formatTanggalAddendum } from '../lib/addendum-utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePickerField } from '@/components/shared/DatePickerField';
import { BlobPreviewModal } from '@/components/shared/BlobPreviewModal';

type AddendumDocumentChecklistProps = {
    attachments?: KontrakAddendumAttachment[];
    attachmentNomors?: Record<string, { nomor: string; tanggal?: string | null }> | null;
    isAdmin?: boolean;
    onSaveNumbers?: (numbers: Record<string, { nomor?: string; tanggal?: string }>) => Promise<void> | void;
    savingNumbers?: boolean;
    /** Unggah berkas untuk satu tipe dokumen; tipe dikirim ke server. */
    onUpload?: (type: AddendumAttachmentType, file: File) => void;
    uploadingType?: string | null;
    canUpload?: boolean;
};

export function AddendumDocumentChecklist({
    attachments,
    attachmentNomors,
    isAdmin,
    onSaveNumbers,
    savingNumbers,
    onUpload,
    uploadingType,
    canUpload,
}: AddendumDocumentChecklistProps) {
    const checklist = buildAttachmentChecklist(attachments, attachmentNomors);
    const [preview, setPreview] = useState<KontrakAddendumAttachment | null>(null);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState<Record<string, { nomor: string; tanggal: string }>>({});
    const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

    useEffect(() => {
        if (editing) {
            setForm(Object.fromEntries(
                checklist.map((item) => [item.type, { nomor: item.nomor || '', tanggal: item.tanggal?.slice(0, 10) || '' }]),
            ));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editing]);

    return (
        <>
            {isAdmin && onSaveNumbers && (
                <div className="mb-3 flex justify-end">
                    {editing ? (
                        <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={savingNumbers}>
                                Batal
                            </Button>
                            <Button
                                size="sm"
                                disabled={savingNumbers}
                                onClick={async () => {
                                    await onSaveNumbers(form);
                                    setEditing(false);
                                }}
                            >
                                {savingNumbers ? 'Menyimpan…' : 'Simpan Nomor'}
                            </Button>
                        </div>
                    ) : (
                        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                            <Pencil className="mr-1.5 h-3.5 w-3.5" />
                            Edit Nomor
                        </Button>
                    )}
                </div>
            )}

            <div className="space-y-2">
                {checklist.map((item) => (
                    <div
                        key={item.type}
                        className="flex flex-col gap-3 rounded-lg border px-3 py-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                        <div className="flex items-start gap-3 min-w-0">
                            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="min-w-0">
                                <p className="text-sm font-medium">{item.label}</p>
                                {item.files.length > 0 ? (
                                    <ul className="space-y-0.5">
                                        {item.files.map((file) => (
                                            <li key={file.id} className="flex flex-wrap items-center gap-2">
                                                <span className="text-xs text-muted-foreground break-all">{file.name}</span>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-6 px-1.5 text-xs"
                                                    aria-label={`Pratinjau ${item.label}: ${file.name}`}
                                                    onClick={() => setPreview(file)}
                                                >
                                                    <Eye className="mr-1 h-3.5 w-3.5" />
                                                    Pratinjau
                                                </Button>
                                                <Button variant="ghost" size="sm" className="h-6 px-1.5 text-xs" asChild>
                                                    <a
                                                        href={file.url}
                                                        download={file.name}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        aria-label={`Unduh ${item.label}: ${file.name}`}
                                                    >
                                                        <Download className="mr-1 h-3.5 w-3.5" />
                                                        Unduh
                                                    </a>
                                                </Button>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-xs text-muted-foreground">Belum diunggah</p>
                                )}
                                {editing ? (
                                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        <Input
                                            placeholder="Nomor dokumen"
                                            aria-label={`Nomor ${item.label}`}
                                            value={form[item.type]?.nomor || ''}
                                            onChange={(event) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    [item.type]: { ...prev[item.type], nomor: event.target.value },
                                                }))
                                            }
                                        />
                                        <DatePickerField
                                            value={form[item.type]?.tanggal || ''}
                                            onChange={(tanggal) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    [item.type]: { ...prev[item.type], tanggal },
                                                }))
                                            }
                                        />
                                    </div>
                                ) : item.nomor ? (
                                    <p className="text-xs font-mono text-foreground">
                                        {item.nomor}
                                        {item.tanggal ? (
                                            <span className="font-sans text-muted-foreground">
                                                {' '}· {formatTanggalAddendum(item.tanggal)}
                                            </span>
                                        ) : null}
                                    </p>
                                ) : (
                                    <p className="text-xs text-muted-foreground">Nomor belum tercatat</p>
                                )}
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <Badge
                                variant="outline"
                                className={
                                    item.complete
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                                        : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                                }
                            >
                                {item.complete ? (
                                    <span className="inline-flex items-center gap-1">
                                        <CheckCircle2 className="h-3 w-3" />
                                        Lengkap
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1">
                                        <XCircle className="h-3 w-3" />
                                        {item.uploaded ? 'Nomor belum ada' : item.nomor ? 'Berkas belum ada' : 'Belum ada'}
                                    </span>
                                )}
                            </Badge>
                            {canUpload && onUpload && (
                                <>
                                    <input
                                        ref={(el) => { fileInputs.current[item.type] = el; }}
                                        type="file"
                                        className="sr-only"
                                        aria-label={`Unggah berkas ${item.label}`}
                                        disabled={uploadingType === item.type}
                                        onChange={(event) => {
                                            const file = event.target.files?.[0];
                                            if (file) onUpload(item.type, file);
                                            event.target.value = '';
                                        }}
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        aria-label={`Unggah ${item.label}`}
                                        disabled={uploadingType === item.type}
                                        onClick={() => fileInputs.current[item.type]?.click()}
                                    >
                                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                                        {uploadingType === item.type ? 'Mengunggah…' : 'Unggah'}
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {preview && (
                <BlobPreviewModal
                    isOpen={Boolean(preview)}
                    onClose={() => setPreview(null)}
                    uri={preview.url}
                    fileName={preview.name}
                    title={preview.label || preview.name}
                />
            )}
        </>
    );
}
