import { describe, expect, it } from 'vitest';
import {
    AMBANG_KOMPRES_BYTES,
    adalahPdfBerkas,
    bisaKompresBerkas,
    formatHasilKompres,
    formatUkuranBerkas,
    pesanErrorKompres,
} from '../kompres-berkas';

const pdfBesar = {
    pekerjaan_id: 7,
    mime_type: 'application/pdf',
    size: AMBANG_KOMPRES_BYTES + 1,
    original_name: 'SPK.pdf',
};

describe('bisaKompresBerkas', () => {
    it('PDF di atas 1 MiB milik pekerjaan ini bisa dikompres', () => {
        expect(bisaKompresBerkas(pdfBesar, 7)).toBe(true);
    });

    it('PDF tepat 1 MiB dan di bawahnya tidak bisa', () => {
        expect(bisaKompresBerkas({ ...pdfBesar, size: AMBANG_KOMPRES_BYTES }, 7)).toBe(false);
        expect(bisaKompresBerkas({ ...pdfBesar, size: 512 * 1024 }, 7)).toBe(false);
    });

    it('bukan PDF tidak bisa, walau namanya .pdf', () => {
        expect(bisaKompresBerkas({ ...pdfBesar, mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, 7)).toBe(false);
        expect(bisaKompresBerkas({ ...pdfBesar, mime_type: 'image/jpeg', original_name: 'foto.jpg' }, 7)).toBe(false);
    });

    it('mime kosong memakai ekstensi nama sebagai cadangan', () => {
        expect(bisaKompresBerkas({ ...pdfBesar, mime_type: null }, 7)).toBe(true);
        expect(bisaKompresBerkas({ ...pdfBesar, mime_type: null, original_name: 'rab.xlsx' }, 7)).toBe(false);
    });

    it('mirror milik pekerjaan lain tidak bisa dari halaman ini', () => {
        expect(bisaKompresBerkas(
            { ...pdfBesar, pekerjaan_id: 9, kontrak_id: 3, dari_kontrak: true, mirror: true },
            7,
        )).toBe(false);
    });

    it('mirror yang sumbernya pekerjaan ini tetap bisa', () => {
        expect(bisaKompresBerkas(
            { ...pdfBesar, kontrak_id: 3, dari_kontrak: true, mirror: true },
            7,
        )).toBe(true);
    });

    it('size null/tidak ada tidak bisa', () => {
        expect(bisaKompresBerkas({ ...pdfBesar, size: null }, 7)).toBe(false);
        expect(bisaKompresBerkas({ pekerjaan_id: 7, mime_type: 'application/pdf' }, 7)).toBe(false);
    });
});

describe('adalahPdfBerkas', () => {
    it('mime menentukan bila terisi', () => {
        expect(adalahPdfBerkas({ mime_type: 'application/pdf', original_name: 'x.docx' })).toBe(true);
        expect(adalahPdfBerkas({ mime_type: 'Application/PDF' })).toBe(true);
    });
});

describe('formatUkuranBerkas', () => {
    it('format id-ID dengan koma desimal', () => {
        expect(formatUkuranBerkas(12.4 * 1024 * 1024)).toBe('12,4 MB');
        expect(formatUkuranBerkas(512)).toBe('512 B');
        expect(formatUkuranBerkas(2 * 1024 * 1024 * 1024)).toBe('2,0 GB');
    });

    it('kosong bila tidak diketahui', () => {
        expect(formatUkuranBerkas(null)).toBe('');
        expect(formatUkuranBerkas(undefined)).toBe('');
        expect(formatUkuranBerkas(0)).toBe('');
    });
});

describe('formatHasilKompres', () => {
    it('sebelum → sesudah dan persen hemat dibulatkan', () => {
        expect(formatHasilKompres(12.4 * 1024 * 1024, 5.1 * 1024 * 1024, 58.9))
            .toBe('12,4 MB → 5,1 MB, hemat 59%');
    });
});

describe('pesanErrorKompres', () => {
    it('pesan server dipakai apa adanya', () => {
        const error = Object.assign(
            new Error('Berkas ini bertanda tangan digital, jadi tidak dikompres agar tanda tangannya tidak batal.'),
            { status: 422 },
        );
        expect(pesanErrorKompres(error)).toContain('bertanda tangan digital');
    });

    it('fallback Indonesia per status bila pesan generik', () => {
        expect(pesanErrorKompres(Object.assign(new Error('Request failed'), { status: 429 })))
            .toContain('Kompres lain sedang berjalan');
        expect(pesanErrorKompres(Object.assign(new Error('Request failed'), { status: 409 })))
            .toContain('berubah saat dikompres');
        expect(pesanErrorKompres(new Error(''))).toContain('Gagal mengompres berkas');
        expect(pesanErrorKompres(null)).toContain('Gagal mengompres berkas');
    });
});
