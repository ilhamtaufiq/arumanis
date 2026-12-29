import { describe, expect, it } from 'vitest';
import {
    grupKolomTampil,
    hanyaBerkontrak,
    keteranganKontrak,
    paramsChecklistGabungan,
    punyaIzinChecklist,
    REDIRECT_POST_PEKERJAAN,
    selPostBisaToggle,
    urutKolom,
} from '../checklist-gabungan';

describe('grup kolom menurut izin menu', () => {
    it('kedua izin menampilkan kedua grup', () => {
        const izin = { checklist: true, post: true };
        expect(grupKolomTampil(izin)).toEqual(['checklist', 'post']);
        expect(punyaIzinChecklist(izin)).toBe(true);
        expect(hanyaBerkontrak(izin)).toBe(false);
    });

    it('hanya izin checklist menyembunyikan grup post, semua paket tampil', () => {
        const izin = { checklist: true, post: false };
        expect(grupKolomTampil(izin)).toEqual(['checklist']);
        expect(hanyaBerkontrak(izin)).toBe(false);
    });

    it('hanya izin post menyembunyikan grup checklist dan membatasi berkontrak', () => {
        const izin = { checklist: false, post: true };
        expect(grupKolomTampil(izin)).toEqual(['post']);
        expect(hanyaBerkontrak(izin)).toBe(true);
    });

    it('tanpa izin keduanya tidak ada grup dan halaman ditolak', () => {
        const izin = { checklist: false, post: false };
        expect(grupKolomTampil(izin)).toEqual([]);
        expect(punyaIzinChecklist(izin)).toBe(false);
        expect(hanyaBerkontrak(izin)).toBe(false);
    });
});

describe('parameter endpoint gabungan', () => {
    const dasar = { tahun: '2026', kegiatan_id: 3, search: 'spk', page: 2, per_page: 20 };

    it('hanya-izin-post mengirim hanya_berkontrak=1', () => {
        expect(paramsChecklistGabungan(dasar, { checklist: false, post: true })).toEqual({
            ...dasar,
            hanya_berkontrak: 1,
        });
    });

    it('izin lain tidak mengirim hanya_berkontrak', () => {
        expect(paramsChecklistGabungan(dasar, { checklist: true, post: true })).toEqual(dasar);
        expect(paramsChecklistGabungan(dasar, { checklist: true, post: false })).toEqual(dasar);
    });
});

describe('sel post paket belum berkontrak', () => {
    it('strip dan tidak bisa di-toggle', () => {
        expect(selPostBisaToggle(false)).toBe(false);
        expect(selPostBisaToggle(true)).toBe(true);
    });
});

describe('urutan kolom grup', () => {
    it('mengikuti sort_order, id menentukan seri', () => {
        const kolom = [
            { id: 5, sort_order: 2 },
            { id: 3, sort_order: 1 },
            { id: 4, sort_order: 1 },
        ];
        expect(urutKolom(kolom).map((k) => k.id)).toEqual([3, 4, 5]);
        expect(kolom.map((k) => k.id)).toEqual([5, 3, 4]);
    });
});

describe('keterangan kontrak di bawah nama paket', () => {
    const kontrak = {
        spk: 'SPK/01/2026',
        nomor_penawaran: 'PNW/01/2026',
        kode_paket: 'KP-01',
        penyedia: 'CV Contoh',
    };

    it('SPK didahulukan dari nomor penawaran', () => {
        expect(keteranganKontrak(true, kontrak)).toEqual(['SPK: SPK/01/2026', 'KP-01', 'CV Contoh']);
    });

    it('nomor penawaran dipakai bila SPK kosong', () => {
        expect(keteranganKontrak(true, { ...kontrak, spk: null })).toEqual([
            'Penawaran: PNW/01/2026',
            'KP-01',
            'CV Contoh',
        ]);
    });

    it('belum berkontrak tidak ada keterangan kontrak', () => {
        expect(keteranganKontrak(false, kontrak)).toEqual([]);
        expect(keteranganKontrak(true, null)).toEqual([]);
    });
});

describe('redirect alamat lama', () => {
    it('/post-pekerjaan diarahkan ke /checklist tanpa query tab', () => {
        expect(REDIRECT_POST_PEKERJAAN).toEqual({ to: '/checklist' });
    });
});
