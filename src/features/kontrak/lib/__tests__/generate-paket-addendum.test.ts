import { describe, expect, it } from 'vitest';
import {
    formKePayload,
    prefillKeForm,
    type GeneratePaketPrefill,
} from '../generate-paket-addendum';

const prefill: GeneratePaketPrefill = {
    addendum_id: 7,
    kontrak_id: 42,
    model: 3,
    model_terdeteksi: true,
    catatan_model: null,
    addendum_ke: 2,
    alasan_perubahan: 'Penyesuaian volume pekerjaan',
    kontrak: {
        kegiatan: 'Kegiatan contoh',
        sub_kegiatan: 'Sub kegiatan contoh',
        pekerjaan: 'Pekerjaan contoh',
        lokasi: 'Desa contoh',
        tahun_anggaran: 2027,
        bidang: 'AMS',
        nomor_kontrak_awal: '001/SPK/2027',
        tanggal_kontrak_awal: '2027-01-05',
        waktu_awal: 90,
        tanggal_selesai_awal: '2027-04-05',
        nilai_awal: 100000000,
        nilai_awal_terbilang: 'Seratus juta rupiah',
        nilai_akhir: 110000000,
        nilai_akhir_terbilang: 'Seratus sepuluh juta rupiah',
        tanggal_selesai_baru: '2027-05-05',
        waktu_baru: 120,
    },
    dokumen: {
        permohonan: { nomor: null, tanggal: null },
        undangan: { nomor: '002/UND/2027', tanggal: '2027-02-01' },
        ba_negosiasi: { nomor: '003/BA-NEGO/2027', tanggal: '2027-02-03', tempat: 'Kantor dinas', dasar: null },
        risalah: { tanggal: '2027-02-02', jam: '09:30:00', tempat: 'Ruang rapat' },
        ba_penelitian: { nomor: null, tanggal: '2027-02-04' },
        ba_cco: { nomor: '004/BA-CCO/2027', tanggal: null },
        adendum: { nomor: '005/Add/2027', tanggal: '2027-02-10' },
        perintah: { nomor: null, tanggal: null },
    },
    pejabat: {
        nama_ppk: 'Nama PPK',
        nip_ppk: '198001012010011001',
        jabatan_ppk: null,
        alamat_ppk: null,
        dasar_sk_ppk: null,
        nama_pptk: 'Nama PPTK',
        nama_pengawas: null,
        ketua_tim: 'Ketua Tim',
        anggota_tim_1: null,
        anggota_tim_2: null,
        anggota_tim_3: null,
        sk_tim_peneliti: null,
        dasar_sk_tim: null,
    },
    penyedia: {
        nama: 'CV Contoh',
        alamat: null,
        direktur: 'Direktur Contoh',
        pelaksana: null,
        akta: null,
    },
    ringkasan_cco: {
        nilai_awal: 100000000,
        total_tambah: 15000000,
        total_kurang: 5000000,
        nilai_akhir: 110000000,
        jumlah_item: 4,
    },
};

describe('prefillKeForm', () => {
    it('mengubah null menjadi string kosong dan angka menjadi teks', () => {
        const form = prefillKeForm(prefill);
        expect(form.model).toBe('3');
        expect(form.addendum_ke).toBe('2');
        expect(form.dokumen.permohonan).toEqual({ nomor: '', tanggal: '' });
        expect(form.dokumen.undangan.nomor).toBe('002/UND/2027');
        expect(form.pejabat.jabatan_ppk).toBe('');
        expect(form.penyedia.nama).toBe('CV Contoh');
    });

    it('memotong jam risalah menjadi HH:mm untuk input time', () => {
        expect(prefillKeForm(prefill).dokumen.risalah.jam).toBe('09:30');
    });

    it('model tidak terdeteksi menjadi pilihan kosong', () => {
        const form = prefillKeForm({ ...prefill, model: null, model_terdeteksi: false });
        expect(form.model).toBe('');
    });
});

describe('formKePayload', () => {
    it('mengirim field kosong sebagai "" agar nilai sistem dapat dikosongkan', () => {
        const form = prefillKeForm(prefill);
        form.dokumen.undangan.nomor = '';
        form.pejabat.nama_ppk = '';
        const payload = formKePayload(form);
        expect(payload.model).toBe(3);
        expect(payload.addendum_ke).toBe(2);
        expect(payload.dokumen.undangan.nomor).toBe('');
        expect(payload.pejabat.nama_ppk).toBe('');
        expect(payload.dokumen.risalah.jam).toBe('09:30');
    });

    it('tidak mengirim model di luar 1-5 dan addendum_ke tidak valid', () => {
        const form = prefillKeForm(prefill);
        form.model = '9';
        form.addendum_ke = '';
        const payload = formKePayload(form);
        expect(payload).not.toHaveProperty('model');
        expect(payload).not.toHaveProperty('addendum_ke');
    });
});
