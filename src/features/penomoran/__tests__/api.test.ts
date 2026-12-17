import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api-client', () => ({
    default: {
        get: vi.fn(),
    },
}));

import api from '@/lib/api-client';
import { getPenomoran } from '../api';

describe('getPenomoran', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('memanggil GET /penomoran dengan filter terisi saja', async () => {
        vi.mocked(api.get).mockResolvedValue({
            data: [],
            meta: { page: 1, per_page: 15, total: 0, last_page: 1 },
            tahun_anggaran_aktif: 2026,
            ringkasan: [],
            riwayat_tahun_anggaran: [],
        });

        const hasil = await getPenomoran({
            tahun_anggaran: 2026,
            modul: 'surat',
            page: 1,
            per_page: 15,
        });

        expect(api.get).toHaveBeenCalledWith('/penomoran', {
            params: { tahun_anggaran: 2026, modul: 'surat', page: 1, per_page: 15 },
        });
        expect(hasil.tahun_anggaran_aktif).toBe(2026);
    });
});
