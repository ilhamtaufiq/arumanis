import * as XLSX from 'xlsx';
import { DISCLAIMER_LAPORAN, unduhWorkbookXlsx } from '@/lib/disclaimer-laporan';
import type { KontrakAddendum, KontrakAddendumRegisterGap } from '../types';
import {
    deltaNilaiAddendum,
    formatDeltaNilai,
    formatRupiahAddendum,
    formatTanggalAddendum,
    labelJenisAddendum,
    labelStatusAddendum,
    ringkasAddendum,
} from './addendum-utils';

function pekerjaansTeks(addendum: KontrakAddendum): string {
    const pekerjaans = addendum.kontrak?.pekerjaans?.length
        ? addendum.kontrak.pekerjaans
        : (addendum.kontrak?.pekerjaan ? [addendum.kontrak.pekerjaan] : []);
    return pekerjaans.map((p) => p.nama_paket).join('; ');
}

export function barisRekapAddendum(rows: KontrakAddendum[], gaps: KontrakAddendumRegisterGap[]) {
    const baris = rows.map((addendum) => ({
        'Addendum Ke': addendum.addendum_ke,
        'Nomor Addendum': addendum.nomor_addendum || '',
        Tanggal: formatTanggalAddendum(addendum.tanggal_addendum),
        Tahun: addendum.tanggal_addendum?.slice(0, 4) || '',
        Jenis: labelJenisAddendum(addendum.jenis_addendum),
        Status: labelStatusAddendum(addendum.status),
        Pekerjaan: pekerjaansTeks(addendum),
        Penyedia: addendum.kontrak?.penyedia?.nama || '',
        'Nilai Sebelum': addendum.nilai_kontrak_sebelum ?? '',
        'Nilai Sesudah': addendum.nilai_kontrak_sesudah ?? '',
        Selisih: deltaNilaiAddendum(addendum.nilai_kontrak_sebelum, addendum.nilai_kontrak_sesudah).selisih ?? '',
        'Tgl. Selesai Sebelum': formatTanggalAddendum(addendum.tgl_selesai_sebelum),
        'Tgl. Selesai Sesudah': formatTanggalAddendum(addendum.tgl_selesai_sesudah),
        Alasan: addendum.alasan || '',
        'Alasan Penolakan': addendum.alasan_penolakan || '',
    }));
    for (const gap of gaps) {
        const pekerjaans = gap.pekerjaans?.length ? gap.pekerjaans : (gap.pekerjaan ? [gap.pekerjaan] : []);
        baris.push({
            'Addendum Ke': '' as unknown as number,
            'Nomor Addendum': gap.nomor_register,
            Tanggal: formatTanggalAddendum(gap.tanggal_register),
            Tahun: gap.tanggal_register?.slice(0, 4) || '',
            Jenis: '',
            Status: labelStatusAddendum('perlu_dilengkapi'),
            Pekerjaan: pekerjaans.map((p) => p.nama_paket).join('; '),
            Penyedia: gap.penyedia?.nama || '',
            'Nilai Sebelum': '',
            'Nilai Sesudah': gap.nilai ?? '',
            Selisih: '',
            'Tgl. Selesai Sebelum': '—',
            'Tgl. Selesai Sesudah': '—',
            Alasan: gap.description || '',
            'Alasan Penolakan': '',
        });
    }
    return baris;
}

/** Export rekap addendum terfilter ke Excel: sheet rekap dan ringkasan per status/tahun. */
export function exportRekapAddendum(
    rows: KontrakAddendum[],
    gaps: KontrakAddendumRegisterGap[],
    namaBerkas: string,
): Promise<void> {
    const workbook = XLSX.utils.book_new();
    const sheetRekap = XLSX.utils.json_to_sheet(barisRekapAddendum(rows, gaps));
    XLSX.utils.book_append_sheet(workbook, sheetRekap, 'Rekap Addendum');
    const ringkasan = ringkasAddendum(rows);
    const sheetRingkasan = XLSX.utils.json_to_sheet([
        ...ringkasan.perStatus.map((item) => ({
            Kelompok: 'Per status',
            Keterangan: item.label,
            Jumlah: item.jumlah,
            'Total Nilai Sesudah': item.totalSesudah,
        })),
        ...ringkasan.perTahun.map((item) => ({
            Kelompok: 'Per tahun',
            Keterangan: item.tahun,
            Jumlah: item.jumlah,
            'Total Nilai Sesudah': item.totalSesudah,
        })),
        ...(gaps.length > 0 ? [{
            Kelompok: 'Per status',
            Keterangan: labelStatusAddendum('perlu_dilengkapi'),
            Jumlah: gaps.length,
            'Total Nilai Sesudah': gaps.reduce((total, gap) => total + (gap.nilai ?? 0), 0),
        }] : []),
    ]);
    XLSX.utils.book_append_sheet(workbook, sheetRingkasan, 'Ringkasan');
    return unduhWorkbookXlsx(workbook, namaBerkas);
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** Cetak rekap addendum terfilter lewat jendela cetak peramban. */
export function cetakRekapAddendum(
    rows: KontrakAddendum[],
    gaps: KontrakAddendumRegisterGap[],
    judul: string,
): boolean {
    const ringkasan = ringkasAddendum(rows);
    const barisHtml = rows.map((addendum) => `<tr>
        <td>Ke-${addendum.addendum_ke}<br><small>${escapeHtml(addendum.nomor_addendum || '—')}</small></td>
        <td>${escapeHtml(pekerjaansTeks(addendum) || '—')}</td>
        <td>${escapeHtml(labelJenisAddendum(addendum.jenis_addendum))}</td>
        <td>${escapeHtml(formatTanggalAddendum(addendum.tanggal_addendum))}</td>
        <td style="text-align:right">${escapeHtml(formatRupiahAddendum(addendum.nilai_kontrak_sebelum))} → ${escapeHtml(formatRupiahAddendum(addendum.nilai_kontrak_sesudah))}<br><small>${escapeHtml(formatDeltaNilai(deltaNilaiAddendum(addendum.nilai_kontrak_sebelum, addendum.nilai_kontrak_sesudah)))}</small></td>
        <td>${escapeHtml(labelStatusAddendum(addendum.status))}</td>
    </tr>`).join('');
    const gapHtml = gaps.map((gap) => `<tr>
        <td>Register<br><small>${escapeHtml(gap.nomor_register)}</small></td>
        <td>${escapeHtml((gap.pekerjaans?.length ? gap.pekerjaans : (gap.pekerjaan ? [gap.pekerjaan] : [])).map((p) => p.nama_paket).join('; ') || '—')}</td>
        <td>—</td>
        <td>${escapeHtml(formatTanggalAddendum(gap.tanggal_register))}</td>
        <td style="text-align:right">—</td>
        <td>${escapeHtml(labelStatusAddendum('perlu_dilengkapi'))}</td>
    </tr>`).join('');
    const ringkasanHtml = [
        ...ringkasan.perStatus.map((item) => `<li>${escapeHtml(item.label)}: ${item.jumlah} addendum, total nilai sesudah ${escapeHtml(formatRupiahAddendum(item.totalSesudah))}</li>`),
        ...ringkasan.perTahun.map((item) => `<li>Tahun ${escapeHtml(item.tahun)}: ${item.jumlah} addendum, total nilai sesudah ${escapeHtml(formatRupiahAddendum(item.totalSesudah))}</li>`),
        ...(gaps.length > 0 ? [`<li>${escapeHtml(labelStatusAddendum('perlu_dilengkapi'))}: ${gaps.length} register</li>`] : []),
    ].join('');
    const jendela = window.open('', '_blank');
    if (!jendela) return false;
    jendela.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8">
        <title>${escapeHtml(judul)}</title>
        <style>@page{margin:12mm 12mm 22mm}body{font-family:system-ui,sans-serif;margin:24px;color:#111}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px 8px;font-size:12px;vertical-align:top;text-align:left}small{color:#555}.footer-disclaimer{position:fixed;bottom:4mm;left:12mm;right:12mm;border-top:1px solid #2563eb;padding-top:4px;font-size:7.5px;line-height:1.35;color:#475569;background:#fff}.footer-disclaimer .halaman{display:block;text-align:right;margin-bottom:2px}.page-num::after{content:counter(page) " / " counter(pages)}</style>
        </head><body><div class="footer-disclaimer"><span class="halaman">Halaman <span class="page-num"></span></span><span>${escapeHtml(DISCLAIMER_LAPORAN)}</span></div><h1>${escapeHtml(judul)}</h1>
        <h2>Ringkasan</h2><ul>${ringkasanHtml}</ul>
        <table><thead><tr><th>Addendum</th><th>Pekerjaan</th><th>Jenis</th><th>Tanggal</th><th>Nilai Sebelum → Sesudah</th><th>Status</th></tr></thead>
        <tbody>${barisHtml}${gapHtml}</tbody></table>
        </body></html>`);
    jendela.document.close();
    jendela.focus();
    jendela.print();
    return true;
}
