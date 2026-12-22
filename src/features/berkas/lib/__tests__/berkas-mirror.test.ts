import { describe, expect, it } from 'vitest';
import {
    bolehKelolaBerkas,
    isBerkasMirror,
    labelAsalBerkas,
    LABEL_BERKAS_DARI_KONTRAK,
} from '../berkas-mirror';

describe('isBerkasMirror', () => {
    it('respons lama tanpa field mirror adalah milik sendiri', () => {
        expect(isBerkasMirror({ pekerjaan_id: 7 }, 7)).toBe(false);
        expect(isBerkasMirror({ pekerjaan_id: 7 })).toBe(false);
    });

    it('mirror=true dari backend adalah mirror', () => {
        expect(
            isBerkasMirror(
                { pekerjaan_id: 9, kontrak_id: 3, dari_kontrak: true, mirror: true, sumber: 'kontrak' },
                7,
            ),
        ).toBe(true);
    });

    it('mirror=false di halaman kontrak bukan mirror', () => {
        expect(
            isBerkasMirror(
                { pekerjaan_id: 9, kontrak_id: 3, dari_kontrak: true, mirror: false, sumber: 'kontrak' },
                7,
            ),
        ).toBe(true); // cadangan dari_kontrak + pekerjaan sumber berbeda
        expect(
            isBerkasMirror(
                { pekerjaan_id: 9, kontrak_id: 3, dari_kontrak: false, mirror: false, sumber: 'pekerjaan' },
                7,
            ),
        ).toBe(false);
    });

    it('dari_kontrak dengan pekerjaan sumber sama bukan mirror cadangan', () => {
        expect(
            isBerkasMirror({ pekerjaan_id: 7, kontrak_id: 3, dari_kontrak: true }, 7),
        ).toBe(false);
    });
});

describe('bolehKelolaBerkas', () => {
    it('berkas milik sendiri boleh dikelola', () => {
        expect(bolehKelolaBerkas({ pekerjaan_id: 7 }, 7)).toBe(true);
        expect(
            bolehKelolaBerkas(
                { pekerjaan_id: 7, kontrak_id: null, dari_kontrak: false, mirror: false, sumber: 'pekerjaan' },
                7,
            ),
        ).toBe(true);
    });

    it('mirror dari kontrak/pekerjaan lain tidak boleh dikelola dari sini', () => {
        expect(
            bolehKelolaBerkas(
                { pekerjaan_id: 9, kontrak_id: 3, dari_kontrak: true, mirror: true, sumber: 'kontrak' },
                7,
            ),
        ).toBe(false);
        expect(
            bolehKelolaBerkas({ pekerjaan_id: 9, kontrak_id: 3, dari_kontrak: true }, 7),
        ).toBe(false);
    });

    it('mirror yang pekerjaan sumbernya pekerjaan ini tetap boleh dikelola', () => {
        expect(
            bolehKelolaBerkas(
                { pekerjaan_id: 7, kontrak_id: 3, dari_kontrak: true, mirror: true, sumber: 'kontrak' },
                7,
            ),
        ).toBe(true);
    });
});

describe('labelAsalBerkas', () => {
    it('sumber kontrak berlabel dari kontrak', () => {
        expect(
            labelAsalBerkas({
                pekerjaan_id: 9,
                kontrak_id: 3,
                dari_kontrak: true,
                mirror: false,
                sumber: 'kontrak',
                pekerjaan: { id: 9, nama_paket: 'Paket A' },
            }),
        ).toBe(LABEL_BERKAS_DARI_KONTRAK);
    });

    it('sumber pekerjaan memakai nama pekerjaan sumber', () => {
        expect(
            labelAsalBerkas({
                pekerjaan_id: 9,
                kontrak_id: 3,
                dari_kontrak: false,
                mirror: false,
                sumber: 'pekerjaan',
                pekerjaan: { id: 9, nama_paket: 'Paket Konsolidasi B' },
            }),
        ).toBe('Paket Konsolidasi B');
    });

    it('cadangan dari_kontrak dan respons lama', () => {
        expect(labelAsalBerkas({ pekerjaan_id: 9, dari_kontrak: true })).toBe(
            LABEL_BERKAS_DARI_KONTRAK,
        );
        expect(labelAsalBerkas({ pekerjaan_id: 9, sumber: 'pekerjaan' })).toBe(
            'Pekerjaan anggota',
        );
        expect(labelAsalBerkas({ pekerjaan_id: 9 })).toBe('—');
    });
});
