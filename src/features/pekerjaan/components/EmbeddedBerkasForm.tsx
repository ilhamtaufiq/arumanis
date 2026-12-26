import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createBerkasFromUrl } from '@/features/berkas/api';
import { JenisDokumenSelect } from '@/features/berkas/components/JenisDokumenSelect';
import { useCreateBerkas, useUpdateBerkas } from '@/features/berkas/hooks/useBerkas';
import type { Berkas } from '@/features/berkas/types';
import { ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Save, Upload, FileText, X, Link } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface EmbeddedBerkasFormProps {
    pekerjaanId: number;
    onSuccess?: () => void;
    initialData?: Berkas | null;
    onCancel?: () => void;
}

export default function EmbeddedBerkasForm({ pekerjaanId, onSuccess, initialData, onCancel }: EmbeddedBerkasFormProps) {
    const queryClient = useQueryClient();
    const [jenisDokumen, setJenisDokumen] = useState<string>('');
    const [file, setFile] = useState<File | null>(null);
    const [seretAktif, setSeretAktif] = useState(false);
    const [url, setUrl] = useState<string>('');
    const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
    const createBerkasMutation = useCreateBerkas();
    const updateBerkasMutation = useUpdateBerkas();
    const createFromUrlMutation = useMutation({
        mutationFn: createBerkasFromUrl,
    });
    const loading = createBerkasMutation.isPending
        || updateBerkasMutation.isPending
        || createFromUrlMutation.isPending;

    const isEditing = !!initialData;

    useEffect(() => {
        if (initialData) {
            setJenisDokumen(initialData.jenis_dokumen);
            setFile(null); // Reset file selection when editing new item
        } else {
            resetForm();
        }
    }, [initialData, pekerjaanId]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setSeretAktif(false);
        const berkas = e.dataTransfer.files?.[0];
        if (berkas) setFile(berkas);
    };

    const resetForm = () => {
        setJenisDokumen('');
        setFile(null);
        setUrl('');
        setUploadMode('file');
        // Reset file input
        const fileInput = document.getElementById('embedded-berkas-file') as HTMLInputElement;
        if (fileInput) {
            fileInput.value = '';
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!jenisDokumen.trim()) {
            toast.error('Silakan pilih jenis dokumen');
            return;
        }

        if (!isEditing && uploadMode === 'file' && !file) {
            toast.error('Silakan pilih file');
            return;
        }

        if (!isEditing && uploadMode === 'url' && !url) {
            toast.error('Silakan masukkan URL file');
            return;
        }

        try {
            if (isEditing && initialData) {
                const formData = new FormData();
                formData.append('pekerjaan_id', pekerjaanId.toString());
                formData.append('jenis_dokumen', jenisDokumen);
                if (file) {
                    formData.append('file', file);
                }
                await updateBerkasMutation.mutateAsync({ id: initialData.id, data: formData });
                toast.success('Berkas berhasil diperbarui');
            } else if (uploadMode === 'file') {
                const formData = new FormData();
                formData.append('pekerjaan_id', pekerjaanId.toString());
                formData.append('jenis_dokumen', jenisDokumen);
                if (file) formData.append('file', file);
                await createBerkasMutation.mutateAsync(formData);
                toast.success('Berkas berhasil ditambahkan');
            } else {
                await createFromUrlMutation.mutateAsync({
                    pekerjaan_id: pekerjaanId,
                    jenis_dokumen: jenisDokumen,
                    url: url,
                });
                toast.success('Berkas berhasil ditambahkan');
            }
            resetForm();
            await queryClient.invalidateQueries({ queryKey: ['berkas-jenis-dokumen'] });
            onSuccess?.();
        } catch (error: unknown) {
            console.error('Failed to save berkas:', error);
            const message = error instanceof ApiError
                ? ((error.data as { message?: string } | undefined)?.message || error.message)
                : 'Gagal menyimpan berkas';
            toast.error(message);
        }
    };

    return (
        <Card className={isEditing ? 'border-primary shadow-md' : ''}>
            <CardHeader>
                <CardTitle>{isEditing ? 'Edit Berkas' : 'Upload Berkas Baru'}</CardTitle>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="jenis_dokumen">Jenis Dokumen <span className="text-red-500">*</span></Label>
                        <JenisDokumenSelect
                            id="jenis_dokumen"
                            value={jenisDokumen}
                            onChange={setJenisDokumen}
                            disabled={loading}
                            placeholder="Pilih atau tambah jenis dokumen…"
                        />
                        <p className="text-xs text-muted-foreground">
                            Pilih dari daftar agar penamaan seragam. Ketik lalu pilih &quot;Tambah…&quot; jika jenis belum ada.
                        </p>
                    </div>

                    {!isEditing && (
                        <div className="space-y-4 pt-2">
                            <Tabs value={uploadMode} onValueChange={(v) => setUploadMode(v as 'file' | 'url')} className="w-full">
                                <TabsList className="grid w-full grid-cols-2">
                                    <TabsTrigger value="file" className="flex items-center gap-2">
                                        <Upload className="h-4 w-4" /> File Lokal
                                    </TabsTrigger>
                                    <TabsTrigger value="url" className="flex items-center gap-2">
                                        <Link className="h-4 w-4" /> Dari URL
                                    </TabsTrigger>
                                </TabsList>
                            </Tabs>

                            {uploadMode === 'file' ? (
                                <div className="space-y-2">
                                    <Label htmlFor="embedded-berkas-file">
                                        File Dokumen <span className="text-red-500">*</span>
                                    </Label>
                                    <div className="flex items-center justify-center w-full">
                                        <label
                                            htmlFor="embedded-berkas-file"
                                            onDragOver={(e) => { e.preventDefault(); setSeretAktif(true); }} onDragLeave={() => setSeretAktif(false)} onDrop={handleDrop} className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer ${seretAktif ? "border-primary bg-primary/10" : "bg-gray-50 hover:bg-gray-100 dark:hover:bg-gray-800 dark:bg-gray-700 border-gray-300 dark:border-gray-600"}`}
                                        >
                                            {file ? (
                                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                                    <FileText className="w-8 h-8 mb-2 text-gray-500 dark:text-gray-400" />
                                                    <p className="text-sm text-gray-500 dark:text-gray-400">{file.name}</p>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                                        {(file.size / 1024 / 1024).toFixed(2)} MB
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                                    <Upload className="w-8 h-8 mb-4 text-gray-500 dark:text-gray-400" />
                                                    <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                                                        <span className="font-semibold">Klik untuk upload</span> atau drag and drop
                                                    </p>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                                        PDF, DOC, DOCX, XLS, XLSX (MAX. 50MB)
                                                    </p>
                                                </div>
                                            )}
                                            <input
                                                id="embedded-berkas-file"
                                                type="file"
                                                className="hidden"
                                                onChange={handleFileChange}
                                            />
                                        </label>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <Label htmlFor="url">URL Dokumen <span className="text-red-500">*</span></Label>
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                id="url"
                                                className="pl-9"
                                                value={url}
                                                onChange={(e) => setUrl(e.target.value)}
                                                placeholder="https://example.com/dokumen.pdf"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Pastikan URL mengarah langsung ke file (PDF, DOCX, dll).
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {isEditing && (
                        <div className="space-y-2">
                            <Label htmlFor="embedded-berkas-file">
                                Ganti File Dokumen (Optional)
                            </Label>
                            <div className="flex items-center justify-center w-full">
                                <label
                                    htmlFor="embedded-berkas-file"
                                    onDragOver={(e) => { e.preventDefault(); setSeretAktif(true); }} onDragLeave={() => setSeretAktif(false)} onDrop={handleDrop} className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer ${seretAktif ? "border-primary bg-primary/10" : "bg-gray-50 hover:bg-gray-100 dark:hover:bg-gray-800 dark:bg-gray-700 border-gray-300 dark:border-gray-600"}`}
                                >
                                    {file ? (
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                            <FileText className="w-8 h-8 mb-2 text-gray-500 dark:text-gray-400" />
                                            <p className="text-sm text-gray-500 dark:text-gray-400">{file.name}</p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                                {(file.size / 1024 / 1024).toFixed(2)} MB
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                                            <Upload className="w-8 h-8 mb-2 text-gray-400" />
                                            <p className="text-sm text-gray-400">Klik untuk mengganti file yang sudah ada</p>
                                            <p className="text-xs text-gray-400">Kosongkan jika tidak ingin mengganti file</p>
                                        </div>
                                    )}
                                    <input
                                        id="embedded-berkas-file"
                                        type="file"
                                        className="hidden"
                                        onChange={handleFileChange}
                                    />
                                </label>
                            </div>
                        </div>
                    )}

                    <div className="pt-4 flex justify-end gap-2">
                        {isEditing && (
                            <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
                                <X className="mr-2 h-4 w-4" />
                                Batal
                            </Button>
                        )}
                        <Button type="submit" disabled={loading}>
                            <Save className="mr-2 h-4 w-4" />
                            {loading ? 'Menyimpan...' : isEditing ? 'Update Berkas' : 'Upload Berkas'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

