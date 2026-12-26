import { useEffect, useRef, useState } from 'react';
import { useCreateFoto, useUpdateFoto } from '@/features/foto/hooks/useFoto';
import { useOutputList } from '@/features/output/hooks/useOutput';
import { usePenerimaList } from '@/features/penerima/hooks/usePenerima';
import type { Foto } from '@/features/foto/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Save, Upload, MapPin, Camera, AlertTriangle } from 'lucide-react';
import { extractFormattedCoordinates } from '@/lib/image-gps-utils';
import { formatUkuranBerkas, siapkanFotoUpload } from '@/lib/kompres-foto';
import { formatKoordinat } from '@/lib/koordinat-utils';
import { useKoordinatValidation } from '@/hooks/use-koordinat-validation';
import type { Pekerjaan } from '@/features/pekerjaan/types';
import { ApiError } from '@/lib/api-client';
import { ambilFotoNative, ambilKoordinatNative, geolocationNativeTersedia, kameraNativeTersedia } from '@/features/mobile/lib/native-shell';

const PROGRESS_OPTIONS = ['0%', '25%', '50%', '75%', '100%'] as const;

function normalizeProgress(value?: string | null): string {
    if (!value) return '0%';
    // Support legacy "50%|Unit 2"
    const trimmed = (String(value).split('|')[0] ?? '').trim();
    if ((PROGRESS_OPTIONS as readonly string[]).includes(trimmed)) {
        return trimmed;
    }
    if ((PROGRESS_OPTIONS as readonly string[]).includes(`${trimmed}%`)) {
        return `${trimmed}%`;
    }
    return '0%';
}

/** Resolve unit number from DB field, legacy keterangan, or UI group context. */
function resolveUnitIndex(
    foto?: Pick<Foto, 'unit_index' | 'keterangan'> | null,
    fallback?: string | number | null,
): string {
    if (foto?.unit_index != null && Number(foto.unit_index) > 0) {
        return String(foto.unit_index);
    }

    const keterangan = String(foto?.keterangan || '');
    const legacyMatch = keterangan.match(/\|?\s*Unit\s+(\d+)/i);
    if (legacyMatch?.[1]) {
        return legacyMatch[1];
    }

    if (fallback != null && String(fallback).trim() !== '' && Number(fallback) > 0) {
        return String(fallback);
    }

    return '';
}

interface EmbeddedFotoFormProps {
    pekerjaanId: number;
    pekerjaan?: Pekerjaan;
    onSuccess?: () => void;
    foto?: Foto; // Optional prop for editing
    /** Unit dari baris grup di matriks foto (sering unit_index di DB masih null) */
    initialUnitIndex?: string | number | null;
    preFill?: {
        komponenId?: string;
        penerimaId?: string;
        keterangan?: string;
        unit_index?: string;
    };
    /**
     * Kompres foto sebelum upload (maks 1920px, JPEG 0,8) dengan pilihan
     * foto asli. Dipakai layar mobile /m; default mati agar perilaku
     * desktop tidak berubah. Koordinat tetap diekstrak dari berkas asli
     * sebelum kompres (hasil kompres tidak membawa EXIF).
     */
    kompresFoto?: boolean;
    /** Buka kamera belakang langsung di ponsel (capture="environment"). */
    captureKamera?: boolean;
    /**
     * Antrean upload offline (IndexedDB) untuk foto baru: saat offline
     * atau kiriman gagal karena jaringan/server, berkas siap kirim
     * (sudah terkompres bila dipilih) beserta metadata koordinatnya
     * disimpan di antrean dan dikirim ulang otomatis saat online.
     * Dipakai layar mobile /m; default mati agar perilaku desktop
     * tidak berubah. Mode edit tidak diantrekan.
     */
    antreanOffline?: boolean;
    /** Keterangan item antrean yang ditampilkan ke pengguna. */
    labelAntrean?: string;
}

export default function EmbeddedFotoForm({
    pekerjaanId,
    pekerjaan,
    onSuccess,
    foto,
    initialUnitIndex,
    preFill,
    kompresFoto = false,
    captureKamera = false,
    antreanOffline = false,
    labelAntrean,
}: EmbeddedFotoFormProps) {
    const { data: outputRes, isError: isOutputError } = useOutputList(
        { pekerjaan_id: pekerjaanId, per_page: -1 },
        pekerjaanId > 0,
    );
    const { data: penerimaRes, isError: isPenerimaError } = usePenerimaList(
        { pekerjaan_id: pekerjaanId, per_page: -1 },
        pekerjaanId > 0,
    );
    const outputList = outputRes?.data ?? [];
    const penerimaList = penerimaRes?.data ?? [];
    const createFotoMutation = useCreateFoto();
    const updateFotoMutation = useUpdateFoto();
    const loading = createFotoMutation.isPending || updateFotoMutation.isPending;

    // Form states
    const [komponenId, setKomponenId] = useState<string>('');
    const [penerimaId, setPenerimaId] = useState<string>('');
    const [keterangan, setKeterangan] = useState<string>('0%');
    const [koordinat, setKoordinat] = useState<string>('');
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [unitIndex, setUnitIndex] = useState<string>('');
    const [fotoAsli, setFotoAsli] = useState<boolean>(false);
    const [memprosesFoto, setMemprosesFoto] = useState<boolean>(false);
    const [infoUkuran, setInfoUkuran] = useState<string | null>(null);
    // Berkas asli pilihan pengguna, untuk beralih kompres <-> foto asli
    // tanpa memilih ulang; koordinat hasil ekstraksi di-cache per berkas
    // agar OCR watermark tidak diulang saat beralih.
    const fileAsliRef = useRef<File | null>(null);
    const koordinatCacheRef = useRef<{ file: File; koordinat: string | null } | null>(null);
    const geoValidation = useKoordinatValidation(pekerjaanId, koordinat);
    const [online, setOnline] = useState<boolean>(true);

    // Deteksi koneksi hanya bila antrean offline aktif (layar mobile).
    useEffect(() => {
        if (!antreanOffline) return;
        const saatOnline = () => setOnline(true);
        const saatOffline = () => setOnline(false);
        setOnline(navigator.onLine);
        window.addEventListener('online', saatOnline);
        window.addEventListener('offline', saatOffline);
        return () => {
            window.removeEventListener('online', saatOnline);
            window.removeEventListener('offline', saatOffline);
        };
    }, [antreanOffline]);

    const isEditMode = !!foto;

    // Initialize form with foto data if in edit mode
    useEffect(() => {
        if (foto) {
            setKomponenId(foto.komponen_id?.toString() || '');
            setPenerimaId(foto.penerima_id?.toString() || '');
            setKeterangan(normalizeProgress(foto.keterangan));
            setKoordinat(foto.koordinat || '');
            setPreviewUrl(foto.foto_url || null);
            setUnitIndex(resolveUnitIndex(foto, initialUnitIndex ?? preFill?.unit_index));
            setFile(null);
        } else if (preFill) {
            if (preFill.komponenId) setKomponenId(preFill.komponenId);
            if (preFill.penerimaId) setPenerimaId(preFill.penerimaId);
            if (preFill.keterangan) setKeterangan(normalizeProgress(preFill.keterangan));
            if (preFill.unit_index) setUnitIndex(String(preFill.unit_index));
        }
    }, [foto, preFill, initialUnitIndex]);

    // Get selected output to check penerima_is_optional / multi-unit
    const selectedOutput = outputList.find(o => o.id.toString() === komponenId);
    const showPenerimaDropdown = selectedOutput && !selectedOutput.penerima_is_optional;

    // Align with FotoTabContent grouping: multi-unit only when communal + satuan unit
    const unitCount = (() => {
        if (!selectedOutput?.penerima_is_optional) return 1;
        const isUnitBased = selectedOutput.satuan?.toLowerCase() === 'unit';
        if (!isUnitBased) return 1;
        return Math.max(1, Math.round(Number(selectedOutput.volume) || 1));
    })();

    useEffect(() => {
        if (isOutputError) {
            toast.error('Gagal memuat data komponen');
        }
    }, [isOutputError]);

    useEffect(() => {
        if (isPenerimaError) {
            toast.error('Gagal memuat data penerima');
        }
    }, [isPenerimaError]);

    // Reset penerima when komponen changes and penerima is optional
    // Only if NOT in edit mode or if the user manually changed the component
    useEffect(() => {
        if (selectedOutput?.penerima_is_optional && !foto) {
            setPenerimaId('');
        }
    }, [komponenId, selectedOutput?.penerima_is_optional, foto]);

    const ekstrakKoordinat = async (selectedFile: File): Promise<string | null> => {
        const cache = koordinatCacheRef.current;
        if (cache && cache.file === selectedFile) return cache.koordinat;
        const coords = await extractFormattedCoordinates(selectedFile);
        koordinatCacheRef.current = { file: selectedFile, koordinat: coords };
        return coords;
    };

    const prosesBerkas = async (selectedFile: File, kirimAsli: boolean) => {
        // Pratinjau langsung dari berkas pilihan. Tanpa kompres (desktop)
        // berkas juga langsung siap kirim seperti semula; dengan kompres
        // berkas kirim menunggu hasil proses dan tombol kirim dikunci.
        setPreviewUrl((prev) => {
            if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
            return URL.createObjectURL(selectedFile);
        });
        if (!kompresFoto) {
            setFile(selectedFile);
        } else {
            setMemprosesFoto(true);
        }
        const extractionToast = toast.loading(
            kompresFoto && !kirimAsli
                ? 'Mengekstrak koordinat lalu mengompres foto...'
                : 'Mencoba mengekstrak koordinat dari foto...',
        );
        try {
            // Urutan wajib saat kompres: koordinat (EXIF/OCR watermark)
            // diekstrak dari berkas asli SEBELUM kompres membuang EXIF.
            // Tanpa kompres (desktop) berkas dikirim apa adanya seperti semula.
            const hasil = kompresFoto
                ? await siapkanFotoUpload(selectedFile, { fotoAsli: kirimAsli, ekstrakKoordinat })
                : { berkas: selectedFile, koordinat: await ekstrakKoordinat(selectedFile), dikompres: false };
            setFile(hasil.berkas);
            setInfoUkuran(
                kompresFoto
                    ? hasil.dikompres
                        ? `Ukuran kirim ${formatUkuranBerkas(hasil.berkas.size)} (asli ${formatUkuranBerkas(selectedFile.size)})`
                        : `Ukuran kirim ${formatUkuranBerkas(hasil.berkas.size)} (foto asli)`
                    : null,
            );
            if (hasil.koordinat) {
                setKoordinat(hasil.koordinat);
                toast.success('Koordinat berhasil diekstrak dari foto', { id: extractionToast });
            } else {
                toast.info('Tidak ada koordinat yang ditemukan pada foto.', { id: extractionToast });
            }
        } catch (err) {
            console.error('Extraction failed:', err);
            setFile(selectedFile);
            toast.error('Gagal mengekstrak koordinat', { id: extractionToast });
        } finally {
            setMemprosesFoto(false);
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const selectedFile = e.target.files[0];
            fileAsliRef.current = selectedFile;
            await prosesBerkas(selectedFile, fotoAsli);
        }
    };

    const handleFotoAsliChange = async (kirimAsli: boolean) => {
        setFotoAsli(kirimAsli);
        if (fileAsliRef.current) {
            await prosesBerkas(fileAsliRef.current, kirimAsli);
        }
    };

    const handleGetLocation = () => {
        // Di shell Android (layar mobile, captureKamera) pakai GPS
        // native bila pluginnya terpasang; di APK lama tanpa plugin,
        // browser biasa, dan desktop jalur navigator.geolocation di
        // bawah persis seperti semula.
        if (captureKamera && geolocationNativeTersedia()) {
            ambilKoordinatNative()
                .then(({ latitude, longitude }) => {
                    setKoordinat(formatKoordinat(latitude, longitude));
                    toast.success('Lokasi berhasil didapatkan');
                })
                .catch((error: unknown) => {
                    toast.error(error instanceof Error ? error.message : 'Gagal mendapatkan lokasi. Pastikan GPS aktif.');
                });
            return;
        }
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    setKoordinat(formatKoordinat(latitude, longitude));
                    toast.success('Lokasi berhasil didapatkan');
                },
                (error) => {
                    console.error('Error getting location:', error);
                    toast.error('Gagal mendapatkan lokasi. Pastikan GPS aktif.');
                }
            );
        } else {
            toast.error('Browser tidak mendukung geolocation');
        }
    };

    const resetForm = () => {
        setKomponenId('');
        setPenerimaId('');
        setKeterangan('0%');
        setKoordinat('');
        setFile(null);
        setPreviewUrl(null);
        setUnitIndex('');
        setFotoAsli(false);
        setInfoUkuran(null);
        fileAsliRef.current = null;
        koordinatCacheRef.current = null;
    };

    const requiresUnitIndex = unitCount > 1;

    // Re-apply unit after output list loads (options ready for Select)
    useEffect(() => {
        if (!foto || !requiresUnitIndex) return;
        if (unitIndex) return;
        const resolved = resolveUnitIndex(foto, initialUnitIndex ?? preFill?.unit_index);
        if (resolved) {
            setUnitIndex(resolved);
        }
    }, [foto, requiresUnitIndex, unitIndex, initialUnitIndex, preFill?.unit_index, outputList.length]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!komponenId) {
            toast.error('Silakan pilih komponen');
            return;
        }

        // Validate penerima if required
        if (showPenerimaDropdown && !penerimaId) {
            toast.error('Silakan pilih penerima manfaat');
            return;
        }

        if (requiresUnitIndex && !unitIndex) {
            toast.error('Silakan pilih nomor unit');
            return;
        }

        if (!file && !isEditMode) {
            toast.error('Silakan pilih foto');
            return;
        }

        if (!koordinat) {
            toast.error('Silakan isi koordinat (klik tombol GPS atau upload foto ber-GPS)');
            return;
        }

        const progress = normalizeProgress(keterangan);

        // Field yang sama dengan FormData di bawah, untuk antrean offline.
        // Berkas yang diantrekan adalah berkas siap kirim (`file`, sudah
        // terkompres bila dipilih) beserta metadata koordinatnya.
        const fieldsAntrean: Record<string, string> = {
            pekerjaan_id: pekerjaanId.toString(),
            komponen_id: komponenId,
            keterangan: progress,
            koordinat,
        };
        if (unitIndex) fieldsAntrean.unit_index = unitIndex;
        if (geoValidation && !geoValidation.loading) {
            fieldsAntrean.validasi_koordinat = geoValidation.isValid ? '1' : '0';
            fieldsAntrean.validasi_koordinat_message = geoValidation.message || '';
        }
        if (penerimaId) fieldsAntrean.penerima_id = penerimaId;

        const simpanKeAntrean = async (): Promise<boolean> => {
            if (!file || file.size <= 0) return false;
            // Impor dinamis agar antrean mobile tidak masuk bundel desktop.
            const { antreanUpload } = await import('@/features/mobile/lib/antrean-upload');
            await antreanUpload().tambah({
                jenis: 'foto-pekerjaan',
                label: labelAntrean || `Foto pekerjaan #${pekerjaanId}`,
                berkas: file,
                namaBerkas: file.name,
                tipeBerkas: file.type,
                fields: fieldsAntrean,
            });
            toast.success('Foto disimpan di antrean dan akan terkirim otomatis saat online.');
            resetForm();
            onSuccess?.();
            return true;
        };

        if (antreanOffline && !isEditMode && !online) {
            await simpanKeAntrean();
            return;
        }

        try {
            const fileToUpload = file;

            const formData = new FormData();
            formData.append('pekerjaan_id', pekerjaanId.toString());
            formData.append('komponen_id', komponenId);
            formData.append('keterangan', progress);
            if (unitIndex) {
                formData.append('unit_index', unitIndex);
            }
            formData.append('koordinat', koordinat);

            // Add validation results to formData
            if (geoValidation && !geoValidation.loading) {
                formData.append('validasi_koordinat', geoValidation.isValid ? '1' : '0');
                formData.append('validasi_koordinat_message', geoValidation.message || '');
            }

            if (penerimaId) {
                formData.append('penerima_id', penerimaId);
            }
            // Hanya kirim file jika benar-benar ada & non-kosong (hindari clear media di backend)
            if (fileToUpload && fileToUpload.size > 0) {
                formData.append('file', fileToUpload);
            }

            if (isEditMode && foto) {
                await updateFotoMutation.mutateAsync({ id: foto.id, data: formData });
                toast.success(
                    fileToUpload && fileToUpload.size > 0
                        ? 'Foto berhasil diganti'
                        : 'Koordinat/data foto berhasil diperbarui',
                );
            } else {
                if (!fileToUpload || fileToUpload.size <= 0) {
                    toast.error('Silakan pilih foto');
                    return;
                }
                await createFotoMutation.mutateAsync(formData);
                toast.success('Foto berhasil ditambahkan');
                resetForm();
            }

            onSuccess?.();
        } catch (error: unknown) {
            // Gagal karena jaringan/server di layar mobile: simpan ke
            // antrean untuk dicoba lagi, bukan hilang begitu saja.
            if (antreanOffline && !isEditMode) {
                const { layakDiantrekan } = await import('@/features/mobile/lib/antrean-upload');
                if (layakDiantrekan(error) && (await simpanKeAntrean())) return;
            }
            console.error('Failed to save foto:', error);
            const message = error instanceof ApiError
                ? error.message
                : (error as { message?: string })?.message || 'Gagal menyimpan foto';
            toast.error(message);
        }
    };

    return (
        <Card className={isEditMode ? "border-0 shadow-none" : ""}>
            {!isEditMode && (
                <CardHeader>
                    <CardTitle>Upload Foto Baru</CardTitle>
                </CardHeader>
            )}
            <CardContent className={isEditMode ? "p-0" : ""}>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="komponen_id">Komponen <span className="text-red-500">*</span></Label>
                            <SearchableSelect
                                options={outputList.map((output) => ({
                                    value: output.id.toString(),
                                    label: `${output.komponen} (${output.volume} ${output.satuan})`,
                                }))}
                                value={komponenId}
                                onValueChange={setKomponenId}
                                placeholder={outputList.length === 0 ? "Tidak ada komponen tersedia" : "Pilih Komponen"}
                                searchPlaceholder="Cari komponen..."
                                emptyMessage="Komponen tidak ditemukan."
                                disabled={outputList.length === 0 || !!preFill?.komponenId}
                            />
                        </div>

                        {showPenerimaDropdown && (
                            <div className="space-y-2">
                                <Label htmlFor="penerima_id">Penerima Manfaat <span className="text-red-500">*</span></Label>
                                <SearchableSelect
                                    options={penerimaList.map((penerima) => ({
                                        value: penerima.id.toString(),
                                        label: `${penerima.nama}${penerima.is_komunal ? ' (Komunal)' : ''}`,
                                    }))}
                                    value={penerimaId}
                                    onValueChange={setPenerimaId}
                                    placeholder={penerimaList.length === 0 ? "Tidak ada penerima tersedia" : "Pilih Penerima Manfaat"}
                                    searchPlaceholder="Cari penerima..."
                                    emptyMessage="Penerima tidak ditemukan."
                                    disabled={penerimaList.length === 0 || !!preFill?.penerimaId}
                                />
                            </div>
                        )}

                        {/* Saat upload dari kolom progress, nilai sudah di-preFill — sembunyikan.
                            Saat edit, selalu tampilkan agar user melihat/mengubah progress existing. */}
                        {(isEditMode || !preFill?.keterangan) && (
                            <div className="space-y-2">
                                <Label htmlFor="keterangan">Progress Fisik</Label>
                                <Select
                                    value={normalizeProgress(keterangan)}
                                    onValueChange={setKeterangan}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Pilih Progress" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {PROGRESS_OPTIONS.map((option) => (
                                            <SelectItem key={option} value={option}>
                                                {option}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        {requiresUnitIndex && (
                            <div className="space-y-2">
                                <Label htmlFor="unit_index">Nomor Unit <span className="text-red-500">*</span></Label>
                                <Select
                                    key={`unit-${foto?.id ?? 'new'}-${unitIndex || 'empty'}`}
                                    value={unitIndex || undefined}
                                    onValueChange={setUnitIndex}
                                    disabled={!!preFill?.unit_index && !isEditMode}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Pilih Nomor Unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {Array.from({ length: unitCount }).map((_, i) => (
                                            <SelectItem key={i + 1} value={(i + 1).toString()}>
                                                Unit {i + 1}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="koordinat">Koordinat <span className="text-red-500">*</span></Label>
                            <div className="flex space-x-2">
                                <Input
                                    id="koordinat"
                                    value={koordinat}
                                    onChange={(e) => setKoordinat(e.target.value)}
                                    placeholder="-6.123456, 106.123456"
                                    required
                                />
                                <Button type="button" variant="outline" onClick={handleGetLocation}>
                                    <MapPin className="mr-2 h-4 w-4" />
                                    GPS
                                </Button>
                            </div>
                            {geoValidation && (
                                <p className={`text-xs mt-1 flex items-center gap-1 ${geoValidation.loading ? 'text-muted-foreground' : geoValidation.isValid ? 'text-green-600' : 'text-amber-600 font-medium'}`}>
                                    {!geoValidation.loading && (
                                        geoValidation.isValid ? (
                                            <MapPin className="h-3 w-3" />
                                        ) : (
                                            <AlertTriangle className="h-3 w-3" />
                                        )
                                    )}
                                    {geoValidation.message}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="file">Foto {!isEditMode && <span className="text-red-500">*</span>}</Label>
                        <div className="flex items-center justify-center w-full">
                            <label
                                htmlFor="embedded-file"
                                onClick={(e) => {
                                    // Di shell Android kamera native bila
                                    // pluginnya terpasang; berkas hasilnya
                                    // masuk jalur yang sama (ekstrak
                                    // koordinat dari asli, kompres, antrean
                                    // offline). Di APK lama tanpa plugin
                                    // dan browser biasa input capture
                                    // seperti semula.
                                    if (captureKamera && kameraNativeTersedia()) {
                                        e.preventDefault();
                                        ambilFotoNative()
                                            .then(async (berkasNative) => {
                                                if (!berkasNative) return;
                                                fileAsliRef.current = berkasNative;
                                                await prosesBerkas(berkasNative, fotoAsli);
                                            })
                                            .catch((error: unknown) => {
                                                toast.error(error instanceof Error ? error.message : 'Kamera tidak bisa dibuka. Coba lagi.');
                                            });
                                    }
                                }}
                                className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 dark:hover:bg-gray-800 dark:bg-gray-700 border-gray-300 dark:border-gray-600"
                            >
                                {previewUrl ? (
                                    <img
                                        src={previewUrl}
                                        alt="Preview"
                                        className="w-full h-full object-contain rounded-lg"
                                    />
                                ) : (
                                    <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                                        <div className="flex gap-2 mb-4">
                                            <Upload className="w-8 h-8 text-gray-500 dark:text-gray-400" />
                                            <Camera className="w-8 h-8 text-gray-500 dark:text-gray-400" />
                                        </div>
                                        <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                                            <span className="font-semibold">Klik untuk Ambil Foto</span> atau upload
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            JPG, PNG (MAX. 50MB)
                                        </p>
                                    </div>
                                )}
                                <input
                                    id="embedded-file"
                                    type="file"
                                    className="hidden"
                                    accept="image/*"
                                    capture={captureKamera ? 'environment' : undefined}
                                    onChange={handleFileChange}
                                />
                            </label>
                        </div>
                    </div>

                    {kompresFoto && (
                        <div className="space-y-2">
                            <p className="text-xs text-muted-foreground">
                                Foto dikompres sebelum dikirim (maks 1920px) agar upload lebih ringan.
                                Koordinat tetap diambil dari foto asli.
                                {infoUkuran ? ` ${infoUkuran}.` : ''}
                            </p>
                            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={fotoAsli}
                                    onChange={(e) => void handleFotoAsliChange(e.target.checked)}
                                    className="h-5 w-5 shrink-0"
                                />
                                Kirim foto asli tanpa kompres
                            </label>
                        </div>
                    )}

                    {antreanOffline && !isEditMode && !online && (
                        <p role="status" className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
                            Anda sedang offline. Foto akan disimpan di antrean dan terkirim otomatis saat online lagi.
                        </p>
                    )}

                    <div className="pt-4 flex justify-end">
                        <Button type="submit" disabled={loading || memprosesFoto}>
                            <Save className="mr-2 h-4 w-4" />
                            {memprosesFoto ? 'Memproses foto...' : loading ? 'Menyimpan...' : (isEditMode ? 'Simpan Perubahan' : antreanOffline && !online ? 'Simpan ke antrean' : 'Upload Foto')}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
