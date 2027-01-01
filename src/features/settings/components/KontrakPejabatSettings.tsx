import { useEffect, useState } from 'react';
import { Building2, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { getApiErrorMessage } from '@/lib/api-error-message';
import { getSettingValue, useAppSettings, useUpdateAppSettings } from '../api';
import {
    DEFAULT_KONTRAK_SKPD,
    KONTRAK_CARA_PEMBAYARAN_OPTIONS,
    type KontrakCaraPembayaran,
} from '../constants/kontrak-document-settings';

export default function KontrakPejabatSettings() {
    const { data, isLoading, error } = useAppSettings();
    const updateMutation = useUpdateAppSettings();

    const [namaPpk, setNamaPpk] = useState('');
    const [nipPpk, setNipPpk] = useState('');
    const [namaPptk, setNamaPptk] = useState('');
    const [nipPptk, setNipPptk] = useState('');
    const [masaPemeliharaanHari, setMasaPemeliharaanHari] = useState('180');
    const [skpd, setSkpd] = useState(DEFAULT_KONTRAK_SKPD);
    const [nomorDpa, setNomorDpa] = useState('');
    const [tanggalDpa, setTanggalDpa] = useState('');
    const [caraPembayaran, setCaraPembayaran] = useState<KontrakCaraPembayaran>('sekaligus');
    const [bmdKasubagNama, setBmdKasubagNama] = useState('');
    const [bmdKasubagNip, setBmdKasubagNip] = useState('');
    const [bmdPengelolaNama, setBmdPengelolaNama] = useState('');
    const [bmdPengelolaNip, setBmdPengelolaNip] = useState('');
    const [bmdPengelolaPangkat, setBmdPengelolaPangkat] = useState('');
    const [bmdPengelolaJabatan, setBmdPengelolaJabatan] = useState('');
    const [timKetua, setTimKetua] = useState('');
    const [timAnggota1, setTimAnggota1] = useState('');
    const [timAnggota2, setTimAnggota2] = useState('');
    const [timAnggota3, setTimAnggota3] = useState('');
    const [skTimPeneliti, setSkTimPeneliti] = useState('');
    const [tanggalSkTimPeneliti, setTanggalSkTimPeneliti] = useState('');

    useEffect(() => {
        if (!data?.data) return;

        setNamaPpk(getSettingValue(data.data, 'kontrak_nama_ppk'));
        setNipPpk(getSettingValue(data.data, 'kontrak_nip_ppk'));
        setNamaPptk(getSettingValue(data.data, 'kontrak_nama_pptk'));
        setNipPptk(getSettingValue(data.data, 'kontrak_nip_pptk'));
        setMasaPemeliharaanHari(getSettingValue(data.data, 'kontrak_masa_pemeliharaan_hari') || '180');
        setSkpd(getSettingValue(data.data, 'kontrak_skpd') || DEFAULT_KONTRAK_SKPD);
        setNomorDpa(getSettingValue(data.data, 'kontrak_nomor_dpa'));
        setTanggalDpa(getSettingValue(data.data, 'kontrak_tanggal_dpa'));
        setBmdKasubagNama(getSettingValue(data.data, 'bmd_kasubag_nama'));
        setBmdKasubagNip(getSettingValue(data.data, 'bmd_kasubag_nip'));
        setBmdPengelolaNama(getSettingValue(data.data, 'bmd_pengelola_nama'));
        setBmdPengelolaNip(getSettingValue(data.data, 'bmd_pengelola_nip'));
        setBmdPengelolaPangkat(getSettingValue(data.data, 'bmd_pengelola_pangkat'));
        setBmdPengelolaJabatan(getSettingValue(data.data, 'bmd_pengelola_jabatan'));
        setTimKetua(getSettingValue(data.data, 'addendum_tim_peneliti_ketua'));
        setTimAnggota1(getSettingValue(data.data, 'addendum_tim_peneliti_anggota_1'));
        setTimAnggota2(getSettingValue(data.data, 'addendum_tim_peneliti_anggota_2'));
        setTimAnggota3(getSettingValue(data.data, 'addendum_tim_peneliti_anggota_3'));
        setSkTimPeneliti(getSettingValue(data.data, 'addendum_sk_tim_peneliti'));
        setTanggalSkTimPeneliti(getSettingValue(data.data, 'addendum_tanggal_sk_tim_peneliti'));

        const storedCara = getSettingValue(data.data, 'kontrak_cara_pembayaran');
        if (storedCara === 'sekaligus' || storedCara === 'termin' || storedCara === 'bulan') {
            setCaraPembayaran(storedCara);
        }
    }, [data]);

    const handleSave = async () => {
        try {
            await updateMutation.mutateAsync({
                kontrak_nama_ppk: namaPpk.trim(),
                kontrak_nip_ppk: nipPpk.trim(),
                kontrak_nama_pptk: namaPptk.trim(),
                kontrak_nip_pptk: nipPptk.trim(),
                kontrak_masa_pemeliharaan_hari: masaPemeliharaanHari.trim() || '180',
                kontrak_skpd: skpd.trim(),
                kontrak_nomor_dpa: nomorDpa.trim(),
                kontrak_tanggal_dpa: tanggalDpa.trim(),
                kontrak_cara_pembayaran: caraPembayaran,
                bmd_kasubag_nama: bmdKasubagNama.trim(),
                bmd_kasubag_nip: bmdKasubagNip.trim(),
                bmd_pengelola_nama: bmdPengelolaNama.trim(),
                bmd_pengelola_nip: bmdPengelolaNip.trim(),
                bmd_pengelola_pangkat: bmdPengelolaPangkat.trim(),
                bmd_pengelola_jabatan: bmdPengelolaJabatan.trim(),
                addendum_tim_peneliti_ketua: timKetua.trim(),
                addendum_tim_peneliti_anggota_1: timAnggota1.trim(),
                addendum_tim_peneliti_anggota_2: timAnggota2.trim(),
                addendum_tim_peneliti_anggota_3: timAnggota3.trim(),
                addendum_sk_tim_peneliti: skTimPeneliti.trim(),
                addendum_tanggal_sk_tim_peneliti: tanggalSkTimPeneliti.trim(),
            });
            toast.success('Pengaturan dokumen kontrak berhasil disimpan');
        } catch (saveError) {
            toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan pengaturan dokumen kontrak'));
        }
    };

    if (isLoading) {
        return (
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-56" />
                    <Skeleton className="h-4 w-80" />
                </CardHeader>
                <CardContent className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                </CardContent>
            </Card>
        );
    }

    if (error) {
        return (
            <Card>
                <CardContent className="p-6 text-sm text-destructive">
                    Gagal memuat pengaturan dokumen kontrak: {error.message}
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-5 w-5" />
                    Pengaturan Dokumen Kontrak
                </CardTitle>
                <CardDescription>
                    Data ini dipakai placeholder di template ringkasan, SPK, cover, dan BAP. PPK memakai default SPSE
                    jika kosong. PPTK di sini hanya fallback — prioritas utama diambil dari data PPTK per sub kegiatan.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
                <section className="space-y-4">
                    <div>
                        <h3 className="text-sm font-semibold">Pejabat</h3>
                        <p className="text-xs text-muted-foreground">
                            Placeholder: {'{nama_ppk}'}, {'{nip_ppk}'}, {'{nama_pptk}'}, {'{nip_pptk}'}. PPTK diambil
                            dari sub kegiatan terkait pekerjaan; field di bawah dipakai jika sub kegiatan belum diisi.
                        </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_nama_ppk">Nama PPK</Label>
                            <Input
                                id="kontrak_nama_ppk"
                                value={namaPpk}
                                onChange={(e) => setNamaPpk(e.target.value)}
                                placeholder="Contoh: AGUNG DELI SAHPUTRA, S.T."
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_nip_ppk">NIP PPK</Label>
                            <Input
                                id="kontrak_nip_ppk"
                                value={nipPpk}
                                onChange={(e) => setNipPpk(e.target.value)}
                                placeholder="Contoh: 197711212006041010"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_nama_pptk">Nama PPTK (fallback default)</Label>
                            <Input
                                id="kontrak_nama_pptk"
                                value={namaPptk}
                                onChange={(e) => setNamaPptk(e.target.value)}
                                placeholder="Nama Pejabat Pelaksana Teknis Kegiatan"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_nip_pptk">NIP PPTK</Label>
                            <Input
                                id="kontrak_nip_pptk"
                                value={nipPptk}
                                onChange={(e) => setNipPptk(e.target.value)}
                                placeholder="NIP PPTK"
                            />
                        </div>
                    </div>
                </section>

                <Separator />

                <section className="space-y-4">
                    <div>
                        <h3 className="text-sm font-semibold">Instansi & DPA</h3>
                        <p className="text-xs text-muted-foreground">
                            Placeholder: {'{skpd}'}, {'{nomor_dpa}'}, {'{tanggal_dpa}'}
                        </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="kontrak_skpd">SKPD</Label>
                            <Input
                                id="kontrak_skpd"
                                value={skpd}
                                onChange={(e) => setSkpd(e.target.value)}
                                placeholder={DEFAULT_KONTRAK_SKPD}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_nomor_dpa">Nomor DPA / DPPA SKPD</Label>
                            <Input
                                id="kontrak_nomor_dpa"
                                value={nomorDpa}
                                onChange={(e) => setNomorDpa(e.target.value)}
                                placeholder="Contoh: 900/Kep.09/BKAD/2/2026"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_tanggal_dpa">Tanggal DPA / DPPA</Label>
                            <Input
                                id="kontrak_tanggal_dpa"
                                value={tanggalDpa}
                                onChange={(e) => setTanggalDpa(e.target.value)}
                                placeholder="Contoh: 03 Februari 2026"
                            />
                        </div>
                    </div>
                </section>

                <Separator />

                <section className="space-y-4">
                    <div>
                        <h3 className="text-sm font-semibold">Pembayaran & Pemeliharaan</h3>
                        <p className="text-xs text-muted-foreground">
                            Placeholder: {'{check_pembayaran_sekaligus}'}, {'{check_pembayaran_termin}'},{' '}
                            {'{check_pembayaran_bulan}'}
                        </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_cara_pembayaran">Tata cara pembayaran</Label>
                            <Select
                                value={caraPembayaran}
                                onValueChange={(value) => setCaraPembayaran(value as KontrakCaraPembayaran)}
                            >
                                <SelectTrigger id="kontrak_cara_pembayaran">
                                    <SelectValue placeholder="Pilih cara pembayaran" />
                                </SelectTrigger>
                                <SelectContent>
                                    {KONTRAK_CARA_PEMBAYARAN_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="kontrak_masa_pemeliharaan_hari">Masa pemeliharaan (hari)</Label>
                            <Input
                                id="kontrak_masa_pemeliharaan_hari"
                                type="number"
                                min={1}
                                max={3650}
                                value={masaPemeliharaanHari}
                                onChange={(e) => setMasaPemeliharaanHari(e.target.value)}
                            />
                        </div>
                    </div>
                </section>

                <Separator />

                <section className="space-y-4">
                    <div>
                        <h3 className="text-sm font-semibold">Surat Pernyataan BMD</h3>
                        <p className="text-xs text-muted-foreground">
                            Pejabat yang ditandatangani pada surat pernyataan BMD dari halaman Kontrak. Isi sesuai
                            jabatan yang berlaku.
                        </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="bmd_kasubag_nama">Nama Kasubag Keuangan</Label>
                            <Input
                                id="bmd_kasubag_nama"
                                value={bmdKasubagNama}
                                onChange={(e) => setBmdKasubagNama(e.target.value)}
                                placeholder="Contoh: DIANA DAMAJANTI, SH"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bmd_kasubag_nip">NIP Kasubag Keuangan</Label>
                            <Input
                                id="bmd_kasubag_nip"
                                value={bmdKasubagNip}
                                onChange={(e) => setBmdKasubagNip(e.target.value)}
                                placeholder="Contoh: 19710422 199901 2001"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bmd_pengelola_nama">Nama Pengelola Barang</Label>
                            <Input
                                id="bmd_pengelola_nama"
                                value={bmdPengelolaNama}
                                onChange={(e) => setBmdPengelolaNama(e.target.value)}
                                placeholder="Contoh: DADANG KARYA"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bmd_pengelola_nip">NIP Pengelola Barang</Label>
                            <Input
                                id="bmd_pengelola_nip"
                                value={bmdPengelolaNip}
                                onChange={(e) => setBmdPengelolaNip(e.target.value)}
                                placeholder="Contoh: 197003022008011006"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bmd_pengelola_pangkat">Pangkat/golongan Pengelola Barang</Label>
                            <Input
                                id="bmd_pengelola_pangkat"
                                value={bmdPengelolaPangkat}
                                onChange={(e) => setBmdPengelolaPangkat(e.target.value)}
                                placeholder="Contoh: Penata Muda TK. I / III a"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bmd_pengelola_jabatan">Jabatan Pengelola Barang</Label>
                            <Input
                                id="bmd_pengelola_jabatan"
                                value={bmdPengelolaJabatan}
                                onChange={(e) => setBmdPengelolaJabatan(e.target.value)}
                                placeholder="Contoh: Pengelola Barang"
                            />
                        </div>
                    </div>
                </section>

                <Separator />

                <section className="space-y-4">
                    <div>
                        <h3 className="text-sm font-semibold">Tim Peneliti Addendum</h3>
                        <p className="text-xs text-muted-foreground">
                            Dipakai sebagai isian otomatis pada form Generate Paket Addendum. Nilai per paket
                            tetap dapat diubah di form generate tanpa mengubah pengaturan ini.
                        </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="addendum_tim_peneliti_ketua">Ketua tim peneliti</Label>
                            <Input
                                id="addendum_tim_peneliti_ketua"
                                value={timKetua}
                                onChange={(e) => setTimKetua(e.target.value)}
                                placeholder="Nama ketua tim peneliti"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="addendum_tim_peneliti_anggota_1">Anggota tim peneliti 1</Label>
                            <Input
                                id="addendum_tim_peneliti_anggota_1"
                                value={timAnggota1}
                                onChange={(e) => setTimAnggota1(e.target.value)}
                                placeholder="Nama anggota 1"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="addendum_tim_peneliti_anggota_2">Anggota tim peneliti 2</Label>
                            <Input
                                id="addendum_tim_peneliti_anggota_2"
                                value={timAnggota2}
                                onChange={(e) => setTimAnggota2(e.target.value)}
                                placeholder="Nama anggota 2"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="addendum_tim_peneliti_anggota_3">Anggota tim peneliti 3</Label>
                            <Input
                                id="addendum_tim_peneliti_anggota_3"
                                value={timAnggota3}
                                onChange={(e) => setTimAnggota3(e.target.value)}
                                placeholder="Nama anggota 3"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="addendum_sk_tim_peneliti">Nomor SK tim peneliti</Label>
                            <Input
                                id="addendum_sk_tim_peneliti"
                                value={skTimPeneliti}
                                onChange={(e) => setSkTimPeneliti(e.target.value)}
                                placeholder="Nomor SK pembentukan tim peneliti"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="addendum_tanggal_sk_tim_peneliti">Tanggal SK tim peneliti</Label>
                            <Input
                                id="addendum_tanggal_sk_tim_peneliti"
                                type="date"
                                value={tanggalSkTimPeneliti}
                                onChange={(e) => setTanggalSkTimPeneliti(e.target.value)}
                            />
                        </div>
                    </div>
                </section>

                <Button type="button" onClick={() => void handleSave()} disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                        <Save className="mr-2 h-4 w-4" />
                    )}
                    Simpan Pengaturan
                </Button>
            </CardContent>
        </Card>
    );
}