import { describe, expect, it } from 'vitest';
import {
    REDIRECT_PENGATURAN_NOMOR_SURAT,
    REDIRECT_PENOMORAN_SURAT,
    bolehBatalkanNomor,
    nomorBerikutnya,
    normalisasiResponsPenomoran,
    paramsPenomoran,
    parseModulPenomoran,
    parseTabPenomoran,
    searchTabPenomoran,
} from '../lib/penomoran';

describe('tab penomoran', () => {
    it('membaca tab dari query dan jatuh ke daftar untuk nilai tidak dikenal', () => {
        expect(parseTabPenomoran('jenis')).toBe('jenis');
        expect(parseTabPenomoran('pengaturan')).toBe('pengaturan');
        expect(parseTabPenomoran('daftar')).toBe('daftar');
        expect(parseTabPenomoran(undefined)).toBe('daftar');
        expect(parseTabPenomoran('lainnya')).toBe('daftar');
    });

    it('menyusun search params tab; daftar tanpa query tab', () => {
        expect(searchTabPenomoran('daftar')).toEqual({ tab: undefined, modul: undefined });
        expect(searchTabPenomoran('daftar', 'surat')).toEqual({ tab: undefined, modul: 'surat' });
        expect(searchTabPenomoran('jenis')).toEqual({ tab: 'jenis', modul: undefined });
        expect(searchTabPenomoran('pengaturan', 'surat')).toEqual({ tab: 'pengaturan', modul: undefined });
    });

    it('redirect menu lama menuju menu gabungan', () => {
        expect(REDIRECT_PENOMORAN_SURAT).toEqual({
            to: '/penomoran',
            search: { tab: undefined, modul: 'surat' },
        });
        expect(REDIRECT_PENGATURAN_NOMOR_SURAT).toEqual({
            to: '/penomoran',
            search: { tab: 'jenis', modul: undefined },
        });
    });

    it('hanya menerima modul ledger yang dikenal', () => {
        expect(parseModulPenomoran('surat')).toBe('surat');
        expect(parseModulPenomoran('manual')).toBe('manual');
        expect(parseModulPenomoran('tidak-ada')).toBeUndefined();
        expect(parseModulPenomoran(123)).toBeUndefined();
    });
});

describe('filter daftar nomor', () => {
    it('tidak mengirim filter kosong ke API', () => {
        expect(paramsPenomoran({ page: 1, per_page: 15 })).toEqual({ page: 1, per_page: 15 });
        expect(
            paramsPenomoran({
                tahun_anggaran: 2026,
                modul: 'surat',
                status: 'perlu_cek',
                search: '  SPK  ',
                page: 2,
                per_page: 15,
            }),
        ).toEqual({
            tahun_anggaran: 2026,
            modul: 'surat',
            status: 'perlu_cek',
            search: 'SPK',
            page: 2,
            per_page: 15,
        });
    });

    it('mengirim filter kontrak dan pekerjaan untuk nomor existing', () => {
        expect(
            paramsPenomoran({
                modul: 'bmd',
                status: 'aktif',
                kontrak_id: 492,
                page: 1,
                per_page: 1,
            }),
        ).toEqual({ modul: 'bmd', status: 'aktif', kontrak_id: 492, page: 1, per_page: 1 });
        expect(paramsPenomoran({ pekerjaan_id: 9, page: 1, per_page: 1 })).toEqual({
            pekerjaan_id: 9,
            page: 1,
            per_page: 1,
        });
    });
});

describe('normalisasi respons GET /api/penomoran', () => {
    const respons = {
        data: [
            {
                id: 9,
                tahun_anggaran: 2026,
                sequence_number: 1102,
                nomor: '900.1.3/SPK/2026',
                type_id: 3,
                type_code: 'SPK',
                type_name: 'Surat Perjanjian Kontrak',
                modul: 'kontrak',
                pekerjaan_id: 7,
                kontrak_id: 99,
                ref_id: null,
                perihal: 'Kontrak pekerjaan',
                tanggal_dokumen: '2026-12-17',
                status: 'aktif',
                alasan_batal: null,
                created_by: 5,
                created_at: '2026-12-17 10:00:00',
                updated_at: '2026-12-17 10:00:00',
            },
            {
                id: 8,
                tahun_anggaran: 2025,
                sequence_number: null,
                nomor: '602.4/SPK/2025',
                modul: 'kontrak',
                status: 'legacy',
            },
        ],
        meta: { page: 1, per_page: 15, total: 2, last_page: 1 },
        tahun_anggaran_aktif: 2026,
        ringkasan: [
            {
                tahun_anggaran: 2026,
                counter: 1102,
                total: 1,
                aktif: 1,
                batal: 0,
                legacy: 0,
                perlu_cek: 0,
            },
        ],
        riwayat_tahun_anggaran: [
            { user_id: 1, user_name: 'Admin', dari: 2025, ke: 2026, created_at: '2026-01-02 08:00:00' },
        ],
    };

    it('membaca bentuk utama apiamis', () => {
        const hasil = normalisasiResponsPenomoran(respons);
        expect(hasil.data).toHaveLength(2);
        expect(hasil.data[0]).toMatchObject({ nomor: '900.1.3/SPK/2026', created_by: 5 });
        expect(hasil.data[1]).toMatchObject({ sequence_number: null, status: 'legacy' });
        expect(hasil.meta).toEqual({ page: 1, per_page: 15, total: 2, last_page: 1 });
        expect(hasil.tahun_anggaran_aktif).toBe(2026);
        expect(hasil.ringkasan[0].counter).toBe(1102);
        expect(hasil.riwayat_tahun_anggaran[0]).toMatchObject({ dari: 2025, ke: 2026 });
    });

    it('menerima bungkus data tambahan dan respons kosong', () => {
        expect(normalisasiResponsPenomoran({ data: respons }).data).toHaveLength(2);
        const kosong = normalisasiResponsPenomoran(null);
        expect(kosong.data).toEqual([]);
        expect(kosong.tahun_anggaran_aktif).toBeNull();
        expect(kosong.meta.last_page).toBe(1);
    });
});

describe('aksi tandai batal', () => {
    const aktif = { status: 'aktif', created_by: 5 };

    it('admin dan pembuat boleh, pengguna lain tidak', () => {
        expect(bolehBatalkanNomor(aktif, { id: 1, roles: ['admin'] })).toBe(true);
        expect(bolehBatalkanNomor(aktif, { id: 5, roles: ['operator'] })).toBe(true);
        expect(bolehBatalkanNomor(aktif, { id: 6, roles: ['operator'] })).toBe(false);
        expect(bolehBatalkanNomor(aktif, null)).toBe(false);
    });

    it('baris batal, legacy, dan perlu_cek tanpa aksi', () => {
        const admin = { id: 1, roles: ['admin'] };
        expect(bolehBatalkanNomor({ status: 'batal', created_by: 5 }, admin)).toBe(false);
        expect(bolehBatalkanNomor({ status: 'legacy', created_by: null }, admin)).toBe(false);
        expect(bolehBatalkanNomor({ status: 'perlu_cek', created_by: null }, admin)).toBe(false);
    });
});

describe('counter', () => {
    it('nomor berikutnya adalah counter terakhir ditambah satu', () => {
        expect(nomorBerikutnya(1101)).toBe(1102);
        expect(nomorBerikutnya(null)).toBe(1);
        expect(nomorBerikutnya(0)).toBe(1);
    });
});
