import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api-client', () => ({
    default: {
        post: vi.fn(),
    },
}));

import api from '@/lib/api-client';
import { ambilNomor, batalkanNomor } from '../penomoran';

describe('ambilNomor', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('mengambil nomor lewat satu pintu dan membaca respons terbungkus data', async () => {
        vi.mocked(api.post).mockResolvedValue({
            data: { ledger_id: 41, nomor: '900.1.3/SPK-PL/2026', sequence_number: 1102, tahun_anggaran: 2026 },
        });

        const hasil = await ambilNomor({
            code: 'SPK-PL',
            tanggal: '2026-12-17',
            pekerjaan_id: 7,
            kontrak_id: 99,
            perihal: 'Surat Perjanjian Kontrak — CV Maju Jaya',
            modul: 'kontrak',
        });

        expect(api.post).toHaveBeenCalledWith('/penomoran/ambil', {
            code: 'SPK-PL',
            modul: 'kontrak',
            tanggal: '2026-12-17',
            pekerjaan_id: 7,
            kontrak_id: 99,
            perihal: 'Surat Perjanjian Kontrak — CV Maju Jaya',
        });
        expect(hasil).toEqual({
            ledger_id: 41,
            nomor: '900.1.3/SPK-PL/2026',
            sequence_number: 1102,
            tahun_anggaran: 2026,
        });
    });

    it('membaca respons rata dan tidak mengirim id kosong untuk kontrak baru', async () => {
        vi.mocked(api.post).mockResolvedValue({ ledger_id: 42, nomor: '900.1.3/SPMK/2026' });

        const hasil = await ambilNomor({
            code: 'SPMK',
            tanggal: '2026-12-17',
            pekerjaan_id: null,
            kontrak_id: null,
            perihal: 'Surat Perintah Mulai Kerja',
            modul: 'kontrak',
        });

        expect(api.post).toHaveBeenCalledWith('/penomoran/ambil', {
            code: 'SPMK',
            modul: 'kontrak',
            tanggal: '2026-12-17',
            perihal: 'Surat Perintah Mulai Kerja',
        });
        expect(hasil.ledger_id).toBe(42);
        expect(hasil.nomor).toBe('900.1.3/SPMK/2026');
    });

    it('menolak respons tanpa nomor atau ledger_id', async () => {
        vi.mocked(api.post).mockResolvedValue({ data: { nomor: '900.1.3/SPK/2026' } });

        await expect(ambilNomor({ code: 'SPK', modul: 'kontrak' })).rejects.toThrow(
            'Respons penomoran tidak memuat nomor dan ledger_id.',
        );
    });
});

describe('batalkanNomor', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('membatalkan reservasi dengan alasan', async () => {
        vi.mocked(api.post).mockResolvedValue({ data: { ledger_id: 41, status: 'batal' } });

        await batalkanNomor(41, 'Nomor dikosongkan di form kontrak');

        expect(api.post).toHaveBeenCalledWith('/penomoran/41/batal', {
            alasan: 'Nomor dikosongkan di form kontrak',
        });
    });

    it('membatalkan reservasi tanpa alasan', async () => {
        vi.mocked(api.post).mockResolvedValue(undefined);

        await batalkanNomor(42);

        expect(api.post).toHaveBeenCalledWith('/penomoran/42/batal', {});
    });
});
