import { useState, useEffect, useRef, useCallback } from 'react';
import { useAppSettings, useUpdateAppSettings, getSettingValue, type AppSettingsFormData } from '../api';
import { useAppSettingsStore } from '@/stores/app-settings-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Save, Upload, Image, FileImage, Calendar, Layout, BarChart3, Eye, EyeOff, Construction, FileText, Lock, Smartphone, } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { parseBypassEmails } from '../lib/maintenance';
import { getApiErrorMessage } from '@/lib/api-error-message';
import { MailSettingsPanel, type MailSettingsDraft } from './MailSettingsPanel';

function revokeBlobPreview(ref: React.MutableRefObject<string | null>) {
    if (ref.current?.startsWith('blob:')) {
        URL.revokeObjectURL(ref.current);
        ref.current = null;
    }
}

export default function AppSettingsForm() {
    const { data, isLoading, error } = useAppSettings();
    const updateMutation = useUpdateAppSettings();
    const setGlobalTahunAnggaran = useAppSettingsStore((state) => state.setTahunAnggaran);

    const [appName, setAppName] = useState('');
    const [appDescription, setAppDescription] = useState('');
    const [tahunAnggaran, setTahunAnggaran] = useState(new Date().getFullYear().toString());
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [faviconFile, setFaviconFile] = useState<File | null>(null);
    const [loginCoverFile, setLoginCoverFile] = useState<File | null>(null);
    const [loginCoverRemove, setLoginCoverRemove] = useState(false);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
    const [loginCoverPreview, setLoginCoverPreview] = useState<string | null>(null);
    const [landingPageActive, setLandingPageActive] = useState(true);
    const [spmDetailPageActive, setSpmDetailPageActive] = useState(true);
    const [capaianPublikSectionActive, setCapaianPublikSectionActive] = useState(true);
    const [pengawasBerkasShowRab, setPengawasBerkasShowRab] = useState(false);
    const [pengawasBerkasShowGambar, setPengawasBerkasShowGambar] = useState(false);
    const [pengawasBerkasShowNego, setPengawasBerkasShowNego] = useState(false);
    const [maintenanceMode, setMaintenanceMode] = useState(false);
    const [maintenanceBypassEmails, setMaintenanceBypassEmails] = useState('ilhamtaufiq@gmail.com');
    // PIN baru saja: kosong berarti tidak diubah. Nilai PIN yang tersimpan ada di server, tidak di browser.
    const [penerimaPin, setPenerimaPin] = useState('');
    const [showPin, setShowPin] = useState(false);
    const [mobileApkUrl, setMobileApkUrl] = useState('');

    const mailDraftRef = useRef<MailSettingsDraft | null>(null);
    const handleMailDraftChange = useCallback((draft: MailSettingsDraft) => {
        mailDraftRef.current = draft;
    }, []);

    const logoInputRef = useRef<HTMLInputElement>(null);
    const faviconInputRef = useRef<HTMLInputElement>(null);
    const loginCoverInputRef = useRef<HTMLInputElement>(null);
    const logoBlobUrlRef = useRef<string | null>(null);
    const faviconBlobUrlRef = useRef<string | null>(null);
    const loginCoverBlobUrlRef = useRef<string | null>(null);

    // Initialize form values from API data
    useEffect(() => {
        if (data?.data) {
            setAppName(getSettingValue(data.data, 'app_name'));
            setMobileApkUrl(getSettingValue(data.data, 'mobile_apk_url'));
            setAppDescription(getSettingValue(data.data, 'app_description'));
            const tahun = getSettingValue(data.data, 'tahun_anggaran');
            if (tahun) setTahunAnggaran(tahun);


            const logoUrl = getSettingValue(data.data, 'logo');
            const faviconUrl = getSettingValue(data.data, 'favicon');

            if (logoUrl) {
                revokeBlobPreview(logoBlobUrlRef);
                setLogoPreview(logoUrl);
            }
            if (faviconUrl) {
                revokeBlobPreview(faviconBlobUrlRef);
                setFaviconPreview(faviconUrl);
            }

            const loginCoverUrl = getSettingValue(data.data, 'login_cover');
            if (loginCoverUrl) {
                revokeBlobPreview(loginCoverBlobUrlRef);
                setLoginCoverPreview(loginCoverUrl);
            }

            const landingActive = getSettingValue(data.data, 'landing_page_active');
            setLandingPageActive(landingActive === '1' || landingActive === ''); // Default to true if not set

            const maintenanceActive = getSettingValue(data.data, 'maintenance_mode');
            setMaintenanceMode(maintenanceActive === '1' || maintenanceActive === 'true');
            const bypassEmails = getSettingValue(data.data, 'maintenance_bypass_emails');
            setMaintenanceBypassEmails(
                bypassEmails.trim()
                    ? parseBypassEmails(bypassEmails).join(', ')
                    : 'ilhamtaufiq@gmail.com',
            );

            const spmDetailActive = getSettingValue(data.data, 'spm_detail_page_active');
            setSpmDetailPageActive(spmDetailActive === '1' || spmDetailActive === '');

            const capaianPublikActive = getSettingValue(data.data, 'capaian_publik_section_active');
            setCapaianPublikSectionActive(capaianPublikActive === '1' || capaianPublikActive === '');

            // Default off — admin harus aktifkan eksplisit agar berkas sensitif tampil di panel pengawas
            setPengawasBerkasShowRab(getSettingValue(data.data, 'pengawas_berkas_show_rab') === '1');
            setPengawasBerkasShowGambar(getSettingValue(data.data, 'pengawas_berkas_show_gambar') === '1');
            setPengawasBerkasShowNego(getSettingValue(data.data, 'pengawas_berkas_show_nego') === '1');

        }
    }, [data]);

    useEffect(() => {
        return () => {
            revokeBlobPreview(logoBlobUrlRef);
            revokeBlobPreview(faviconBlobUrlRef);
            revokeBlobPreview(loginCoverBlobUrlRef);
        };
    }, []);

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            revokeBlobPreview(logoBlobUrlRef);
            const previewUrl = URL.createObjectURL(file);
            logoBlobUrlRef.current = previewUrl;
            setLogoFile(file);
            setLogoPreview(previewUrl);
        }
    };

    const handleFaviconChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            revokeBlobPreview(faviconBlobUrlRef);
            const previewUrl = URL.createObjectURL(file);
            faviconBlobUrlRef.current = previewUrl;
            setFaviconFile(file);
            setFaviconPreview(previewUrl);
        }
    };

    const handleLoginCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            revokeBlobPreview(loginCoverBlobUrlRef);
            const previewUrl = URL.createObjectURL(file);
            loginCoverBlobUrlRef.current = previewUrl;
            setLoginCoverFile(file);
            setLoginCoverRemove(false);
            setLoginCoverPreview(previewUrl);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmedMobileApkUrl = mobileApkUrl.trim();
        if (trimmedMobileApkUrl) {
            let validApkUrl = false;
            try {
                validApkUrl = new URL(trimmedMobileApkUrl).protocol === 'https:';
            } catch {
                validApkUrl = false;
            }
            if (!validApkUrl) {
                toast.error('URL APK Android harus berupa URL https yang valid, atau kosongkan.');
                return;
            }
        }

        const payload: AppSettingsFormData = {
            app_name: appName,
            app_description: appDescription,
            tahun_anggaran: tahunAnggaran,
            landing_page_active: landingPageActive ? '1' : '0',
            spm_detail_page_active: spmDetailPageActive ? '1' : '0',
            capaian_publik_section_active: capaianPublikSectionActive ? '1' : '0',
            pengawas_berkas_show_rab: pengawasBerkasShowRab ? '1' : '0',
            pengawas_berkas_show_gambar: pengawasBerkasShowGambar ? '1' : '0',
            pengawas_berkas_show_nego: pengawasBerkasShowNego ? '1' : '0',
            maintenance_mode: maintenanceMode ? '1' : '0',
            maintenance_bypass_emails: maintenanceBypassEmails.trim() || 'ilhamtaufiq@gmail.com',
            // Hanya dikirim bila admin mengetik PIN baru; kalau kosong, PIN di server tidak disentuh.
            penerima_pin: penerimaPin.trim() || undefined,
            mobile_apk_url: trimmedMobileApkUrl,
            logo: logoFile || undefined,
            favicon: faviconFile || undefined,
            login_cover: loginCoverFile || undefined,
            login_cover_remove: loginCoverRemove || undefined,
        };

        const mailDraft = mailDraftRef.current;
        if (mailDraft) {
            payload.mail_enabled = mailDraft.mail_enabled;
            payload.mail_host = mailDraft.mail_host;
            payload.mail_port = mailDraft.mail_port;
            payload.mail_encryption = mailDraft.mail_encryption;
            payload.mail_username = mailDraft.mail_username;
            payload.mail_from_address = mailDraft.mail_from_address;
            payload.mail_from_name = mailDraft.mail_from_name;
            payload.contact_email = mailDraft.contact_email;
            if (mailDraft.mail_password) {
                payload.mail_password = mailDraft.mail_password;
            }
        }

        try {
            await updateMutation.mutateAsync(payload);

            setGlobalTahunAnggaran(tahunAnggaran);
            const savedSecrets: string[] = [];
            if (mailDraft?.mail_password) savedSecrets.push('App Password Gmail');
            toast.success(
                savedSecrets.length > 0
                    ? `Pengaturan disimpan. ${savedSecrets.join(' dan ')} tersimpan di database.`
                    : 'Pengaturan berhasil disimpan',
            );

            setPenerimaPin('');
            setLogoFile(null);
            setFaviconFile(null);
            setLoginCoverFile(null);
            setLoginCoverRemove(false);
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menyimpan pengaturan'));
            console.error(error);
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardHeader>
                        <Skeleton className="h-6 w-48" />
                        <Skeleton className="h-4 w-72" />
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                        <div className="grid grid-cols-2 gap-4">
                            <Skeleton className="h-32 w-full" />
                            <Skeleton className="h-32 w-full" />
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-4 text-red-500">
                Error loading settings: {error.message}
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Image className="h-5 w-5" />
                        Pengaturan Aplikasi
                    </CardTitle>
                    <CardDescription>
                        Kelola nama, deskripsi, logo, dan favicon aplikasi
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* App Name */}
                    <div className="space-y-2">
                        <Label htmlFor="app_name">Nama Aplikasi</Label>
                        <Input
                            id="app_name"
                            value={appName}
                            onChange={(e) => setAppName(e.target.value)}
                            placeholder="Masukkan nama aplikasi"
                        />
                    </div>

                    {/* App Description */}
                    <div className="space-y-2">
                        <Label htmlFor="app_description">Deskripsi Aplikasi</Label>
                        <Input
                            id="app_description"
                            value={appDescription}
                            onChange={(e) => setAppDescription(e.target.value)}
                            placeholder="Masukkan deskripsi aplikasi"
                        />
                    </div>

                    {/* Tahun Anggaran */}
                    <div className="space-y-2">
                        <Label htmlFor="tahun_anggaran" className="flex items-center gap-2">
                            <Calendar className="h-4 w-4" />
                            Tahun Anggaran Aktif
                        </Label>
                        <Select value={tahunAnggaran} onValueChange={setTahunAnggaran}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Pilih Tahun" />
                            </SelectTrigger>
                            <SelectContent>
                                {Array.from({ length: 10 }, (_, i) => {
                                    const year = new Date().getFullYear() - 5 + i;
                                    return (
                                        <SelectItem key={year} value={year.toString()}>
                                            {year}
                                        </SelectItem>
                                    );
                                })}
                            </SelectContent>
                        </Select>
                        <p className="text-sm text-muted-foreground">
                            Tahun ini akan digunakan sebagai filter default di seluruh aplikasi. Mengganti tahun
                            anggaran membuat deret nomor surat/register mulai lagi dari 1, dan tahun lama terkunci
                            untuk nomor baru.
                        </p>
                    </div>

                    {/* Aplikasi Mobile */}
                    <div className="space-y-2 pt-4 border-t">
                        <Label htmlFor="mobile_apk_url" className="flex items-center gap-2">
                            <Smartphone className="h-4 w-4" />
                            URL APK Android
                        </Label>
                        <Input
                            id="mobile_apk_url"
                            type="url"
                            inputMode="url"
                            value={mobileApkUrl}
                            onChange={(e) => setMobileApkUrl(e.target.value)}
                            placeholder="https://…/arumanis.apk"
                            autoComplete="off"
                        />
                        <p className="text-sm text-muted-foreground">
                            Cadangan tombol unduh di halaman{' '}
                            <code className="rounded bg-muted px-1 text-xs">/mobile</code>.
                            Sumber utamanya rilis terbaru GitHub Release repo arumanis;
                            URL ini hanya dipakai bila rilis GitHub tidak tersedia.
                            Kosongkan bila tidak perlu.
                        </p>
                    </div>

                    {/* Maintenance Mode */}
                    <div className="space-y-4 pt-4 border-t">
                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                                <Label className="text-base flex items-center gap-2">
                                    <Construction className="h-4 w-4" />
                                    Mode Maintenance
                                </Label>
                                <p className="text-sm text-muted-foreground">
                                    Jika aktif, semua pengguna melihat halaman maintenance dan API mengembalikan 503.
                                    Akun bypass (default <code className="rounded bg-muted px-1 text-xs">ilhamtaufiq@gmail.com</code>) tetap bisa masuk dan mematikan mode ini.
                                </p>
                            </div>
                            <Switch
                                checked={maintenanceMode}
                                onCheckedChange={(checked) => {
                                    setMaintenanceMode(checked)
                                    if (checked) {
                                        toast.message('Maintenance akan aktif setelah disimpan. Pastikan akun bypass bisa login.')
                                    }
                                }}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="maintenance_bypass_emails">Email bypass (pisahkan koma)</Label>
                            <Input
                                id="maintenance_bypass_emails"
                                value={maintenanceBypassEmails}
                                onChange={(e) => setMaintenanceBypassEmails(e.target.value)}
                                placeholder="ilhamtaufiq@gmail.com"
                                autoComplete="off"
                            />
                        </div>
                    </div>

                    {/* Landing Page Toggle */}
                    <div className="space-y-4 pt-4 border-t">
                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label className="text-base flex items-center gap-2">
                                    <Layout className="h-4 w-4" />
                                    Halaman Index (Landing Page)
                                </Label>
                                <p className="text-sm text-muted-foreground">
                                    Aktifkan untuk menampilkan landing page saat mengakses root URL (/). Jika dinonaktifkan, user akan langsung diarahkan ke Dashboard.
                                </p>
                            </div>
                            <Switch
                                checked={landingPageActive}
                                onCheckedChange={setLandingPageActive}
                            />
                        </div>

                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label className="text-base flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4" />
                                    Section Capaian Publik
                                </Label>
                                <p className="text-sm text-muted-foreground">
                                    Tampilkan section peta capaian SPM di landing page (anchor{' '}
                                    <code className="rounded bg-muted px-1 py-0.5 text-xs">#capaian-spm</code>).
                                    Jika dinonaktifkan, section dan tautan navigasi terkait disembunyikan.
                                </p>
                            </div>
                            <Switch
                                checked={capaianPublikSectionActive}
                                onCheckedChange={setCapaianPublikSectionActive}
                            />
                        </div>

                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label className="text-base flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4" />
                                    Halaman Detail Capaian SPM
                                </Label>
                                <p className="text-sm text-muted-foreground">
                                    Aktifkan agar publik dapat membuka halaman detail capaian di{' '}
                                    <code className="rounded bg-muted px-1 py-0.5 text-xs">/capaian-spm</code>.
                                    Jika dinonaktifkan, halaman detail diblokir dan tautannya disembunyikan di landing page.
                                </p>
                            </div>
                            <Switch
                                checked={spmDetailPageActive}
                                onCheckedChange={setSpmDetailPageActive}
                            />
                        </div>
                    </div>

                    {/* Berkas panel pengawas: RAB / GAMBAR / NEGO */}
                    <div className="space-y-4 pt-4 border-t">
                        <div className="space-y-1">
                            <h3 className="text-base font-medium flex items-center gap-2">
                                <FileText className="h-4 w-4" />
                                Berkas Panel Pengawas
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                Tampilkan berkas pekerjaan dengan judul dokumen tertentu di tab Berkas
                                (detail pekerjaan) untuk role <strong>pengawas</strong> dan{' '}
                                <strong>konsultan_pengawas</strong> — di arumanis dan panel pengawasan.
                                Matching judul tidak case-sensitive dan menerima alias, mis.{' '}
                                <code className="rounded bg-muted px-1 text-xs">RAB</code>/<code className="rounded bg-muted px-1 text-xs">Rab</code>,{' '}
                                <code className="rounded bg-muted px-1 text-xs">GAMBAR</code>/<code className="rounded bg-muted px-1 text-xs">Gambar</code>/<code className="rounded bg-muted px-1 text-xs">gbr</code>,{' '}
                                <code className="rounded bg-muted px-1 text-xs">NEGO</code>/<code className="rounded bg-muted px-1 text-xs">Negosiasi</code>.
                            </p>
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                                <Label className="text-base">Tampilkan berkas RAB</Label>
                                <p className="text-sm text-muted-foreground">
                                    Judul dokumen = <code className="rounded bg-muted px-1 text-xs">RAB</code>
                                </p>
                            </div>
                            <Switch
                                checked={pengawasBerkasShowRab}
                                onCheckedChange={setPengawasBerkasShowRab}
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                                <Label className="text-base">Tampilkan berkas GAMBAR</Label>
                                <p className="text-sm text-muted-foreground">
                                    Judul dokumen = <code className="rounded bg-muted px-1 text-xs">GAMBAR</code>
                                </p>
                            </div>
                            <Switch
                                checked={pengawasBerkasShowGambar}
                                onCheckedChange={setPengawasBerkasShowGambar}
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                                <Label className="text-base">Tampilkan berkas NEGO</Label>
                                <p className="text-sm text-muted-foreground">
                                    Judul dokumen = <code className="rounded bg-muted px-1 text-xs">NEGO</code>
                                </p>
                            </div>
                            <Switch
                                checked={pengawasBerkasShowNego}
                                onCheckedChange={setPengawasBerkasShowNego}
                            />
                        </div>
                    </div>

                    {/* PIN Penerima */}
                    <div className="space-y-4 pt-4 border-t">
                        <div className="space-y-1">
                            <h3 className="text-base font-medium flex items-center gap-2">
                                <Lock className="h-4 w-4" />
                                PIN Keamanan Penerima
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                PIN ini digunakan untuk membuka data sensitif penerima (NIK dan Alamat) yang disensor.
                                Default PIN adalah <code className="rounded bg-muted px-1 text-xs">123456</code>.
                            </p>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="penerima_pin">PIN Baru</Label>
                                <div className="relative">
                                    <Input
                                        id="penerima_pin"
                                        type={showPin ? 'text' : 'password'}
                                        value={penerimaPin}
                                        onChange={(e) => setPenerimaPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                                        placeholder="Kosongkan jika tidak diubah"
                                        maxLength={8}
                                        className="text-center text-2xl tracking-widest font-mono"
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="absolute right-0 top-0 h-full px-3"
                                        onClick={() => setShowPin(!showPin)}
                                        tabIndex={-1}
                                    >
                                        {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                </div>
                                <p className="text-xs text-muted-foreground">4–8 digit</p>
                            </div>
                        </div>
                    </div>

                    <MailSettingsPanel
                        settings={data?.data}
                        appName={appName}
                        onDraftChange={handleMailDraftChange}
                    />

                    {/* Logo & Favicon */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Logo Upload */}
                        <div className="space-y-2">
                            <Label>Logo Aplikasi</Label>
                            <div
                                className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary transition-colors"
                                onClick={() => logoInputRef.current?.click()}
                            >
                                {logoPreview ? (
                                    <div className="flex flex-col items-center gap-2">
                                        <img
                                            src={logoPreview}
                                            alt="Logo Preview"
                                            className="max-h-24 max-w-full object-contain"
                                        />
                                        <span className="text-sm text-muted-foreground">
                                            Klik untuk mengganti
                                        </span>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center gap-2 py-4">
                                        <FileImage className="h-10 w-10 text-muted-foreground" />
                                        <span className="text-sm text-muted-foreground">
                                            Klik untuk upload logo
                                        </span>
                                    </div>
                                )}
                                <input
                                    ref={logoInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/svg+xml"
                                    onChange={handleLogoChange}
                                    className="hidden"
                                />
                            </div>
                        </div>

                        {/* Favicon Upload */}
                        <div className="space-y-2">
                            <Label>Favicon</Label>
                            <div
                                className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary transition-colors"
                                onClick={() => faviconInputRef.current?.click()}
                            >
                                {faviconPreview ? (
                                    <div className="flex flex-col items-center gap-2">
                                        <img
                                            src={faviconPreview}
                                            alt="Favicon Preview"
                                            className="max-h-24 max-w-full object-contain"
                                        />
                                        <span className="text-sm text-muted-foreground">
                                            Klik untuk mengganti
                                        </span>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center gap-2 py-4">
                                        <Upload className="h-10 w-10 text-muted-foreground" />
                                        <span className="text-sm text-muted-foreground">
                                            Klik untuk upload favicon
                                        </span>
                                    </div>
                                )}
                                <input
                                    ref={faviconInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/svg+xml,image/x-icon"
                                    onChange={handleFaviconChange}
                                    className="hidden"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Cover Halaman Login */}
                    <div className="space-y-2 pt-4 border-t">
                        <Label>Cover Halaman Login</Label>
                        <p className="text-sm text-muted-foreground">
                            Gambar cover di sisi kanan halaman login. Disarankan rasio potret/vertikal
                            (mis. 1080×1350) atau lebar penuh.
                        </p>
                        <div
                            className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary transition-colors"
                            onClick={() => loginCoverInputRef.current?.click()}
                        >
                            {loginCoverPreview ? (
                                <div className="flex flex-col items-center gap-2">
                                    <img
                                        src={loginCoverPreview}
                                        alt="Cover Login Preview"
                                        className="h-40 w-full object-cover rounded-md"
                                    />
                                    <span className="text-sm text-muted-foreground">
                                        Klik untuk mengganti
                                    </span>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-2 py-6">
                                    <Image className="h-10 w-10 text-muted-foreground" />
                                    <span className="text-sm text-muted-foreground">
                                        Klik untuk upload cover
                                    </span>
                                </div>
                            )}
                            <input
                                ref={loginCoverInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleLoginCoverChange}
                                className="hidden"
                            />
                        </div>
                        {loginCoverRemove ? (
                            <p className="text-sm text-destructive">
                                Cover akan dihapus saat disimpan. Klik upload untuk membatalkan.
                            </p>
                        ) : (
                            loginCoverPreview && (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => {
                                        revokeBlobPreview(loginCoverBlobUrlRef);
                                        setLoginCoverFile(null);
                                        setLoginCoverRemove(true);
                                        setLoginCoverPreview(null);
                                    }}
                                >
                                    Hapus cover
                                </Button>
                            )
                        )}
                    </div>

                    <div className="flex justify-end pt-4">
                        <Button type="submit" disabled={updateMutation.isPending}>
                            {updateMutation.isPending ? (
                                <>Menyimpan...</>
                            ) : (
                                <>
                                    <Save className="mr-2 h-4 w-4" />
                                    Simpan Pengaturan
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </form>
    );
}
