import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api-client', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
    },
}));

import api from '@/lib/api-client';
import {
    cancelAddendumNumberReservations,
    exportKontrakAddendumsCsv,
    exportKontrakAddendumsJson,
    generateAddendumNumbers,
    getAllKontrakAddendums,
} from '../kontrak';

describe('kontrak API addendum', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('daftar menerjemahkan sort dan direction ke nilai sort backend', async () => {
        vi.mocked(api.get).mockResolvedValue({ data: [], counts: {}, meta: { total: 0, last_page: 1 } });

        await getAllKontrakAddendums({
            page: 2,
            search: 'paket',
            status: 'all',
            sort: 'nilai_kontrak_sesudah',
            direction: 'asc',
            tahun: '2026',
        });

        expect(api.get).toHaveBeenCalledWith('/kontrak-addendums', {
            params: {
                page: 2,
                per_page: undefined,
                search: 'paket',
                status: undefined,
                sort: 'nilai_asc',
                tahun: '2026',
            },
        });
    });

    it('generate membaca ledger_ids dan batal reservasi memakai endpoint addendum-numbers/batalkan', async () => {
        vi.mocked(api.post)
            .mockResolvedValueOnce({
                numbers: ['001/ADD/2026'],
                ledger_id: 41,
                ledger_ids: [41],
                kode_bidang: 'AMS',
            })
            .mockResolvedValueOnce({
                message: 'Reservasi nomor yang belum terpakai dibatalkan',
                cancelled_ledger_ids: [41],
            });

        const hasil = await generateAddendumNumbers(10, { tanggal: '2026-12-18', count: 1 });
        expect(hasil.ledger_ids).toEqual([41]);

        const batal = await cancelAddendumNumberReservations(10, { ledger_ids: hasil.ledger_ids });
        expect(api.post).toHaveBeenLastCalledWith('/kontrak/10/addendum-numbers/batalkan', {
            ledger_ids: [41],
        });
        expect(batal.cancelled_ledger_ids).toEqual([41]);
    });

    it('export JSON dan CSV memakai endpoint export backend dengan filter aktif', async () => {
        vi.mocked(api.get)
            .mockResolvedValueOnce({ data: [], total: 0, truncated: false })
            .mockResolvedValueOnce(new Blob(['id\n']));

        await exportKontrakAddendumsJson({ status: 'perlu_dilengkapi', tahun: '2026', search: 'paket' });
        expect(api.get).toHaveBeenCalledWith('/kontrak-addendums/export', {
            params: { status: 'perlu_dilengkapi', tahun: '2026', search: 'paket', format: 'json' },
        });

        const csv = await exportKontrakAddendumsCsv({ status: 'all' });
        expect(api.get).toHaveBeenLastCalledWith('/kontrak-addendums/export', {
            params: { status: undefined, tahun: undefined, search: undefined, format: 'csv' },
            responseType: 'blob',
            onResponse: expect.any(Function),
        });
        expect(csv.truncated).toBe(false);
    });
});
