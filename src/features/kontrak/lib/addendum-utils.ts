import type { KontrakAddendum, KontrakAddendumExportRow, KontrakAddendumPayload, KontrakAddendumRegisterGap } from '../types';
import { ADDENDUM_ATTACHMENT_TYPES } from './addendum-constants';

/**
 * Satu kamus label status addendum untuk daftar, detail, panel kontrak,
 * dan arumanis+. Jangan membuat kamus label status addendum lain.
 */
export const LABEL_STATUS_ADDENDUM: Record<string, string> = {
    draft: 'Draft',
    diajukan: 'Diajukan',
    diproses: 'Diproses',
    disetujui: 'Disetujui',
    ditolak: 'Ditolak',
    perlu_dilengkapi: 'Perlu dilengkapi',
    utama: 'Kontrak utama',
};

export const KELAS_STATUS_ADDENDUM: Record<string, string> = {
    draft: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
    diajukan: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
    diproses: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20',
    disetujui: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    ditolak: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
    perlu_dilengkapi: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30',
    utama: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
};

export function labelStatusAddendum(status?: string | null): string {
    if (!status) return '—';
    return LABEL_STATUS_ADDENDUM[status] ?? status;
}

export const LABEL_JENIS_ADDENDUM: Record<string, string> = {
    teknis: 'Teknis',
    biaya: 'Biaya',
    waktu: 'Waktu',
    teknis_biaya: 'Teknis & Biaya',
    lainnya: 'Lainnya',
};

export function labelJenisAddendum(jenis?: string | null): string {
    if (!jenis) return '—';
    return LABEL_JENIS_ADDENDUM[jenis] ?? jenis;
}

/**
 * Jenis dokumen penomoran untuk nomor addendum (beda dari
 * `jenis_addendum` yang berarti isi perubahan): Add pengadaan
 * langsung, Add-T tender/seleksi.
 */
export type KodeJenisNomorAddendum = 'Add' | 'Add-T';

export const LABEL_JENIS_NOMOR_ADDENDUM: Record<KodeJenisNomorAddendum, string> = {
    Add: 'Add — Addendum Pengadaan Langsung',
    'Add-T': 'Add-T — Addendum Tender/Seleksi',
};

/**
 * Default jenis nomor addendum mengikuti kontrak induk: nomor induk
 * berawalan klasifikasi 000.3.3/ adalah tender/seleksi, selain itu
 * pengadaan langsung. Pilihan dropdown tetap penentu akhir dan
 * backend menurunkan hal yang sama dari ledger bila tidak dikirim.
 */
export function defaultJenisNomorAddendum(kontrak: {
    spk?: string | null;
    sppbj?: string | null;
    spmk?: string | null;
}): KodeJenisNomorAddendum {
    const tender = [kontrak.spk, kontrak.sppbj, kontrak.spmk]
        .some((nomor) => nomor?.trim().startsWith('000.3.3/'));
    return tender ? 'Add-T' : 'Add';
}

/**
 * Jumlah nomor sekali generate, sama dengan pengawasan: 1 nomor addendum
 * + nomor tiap tipe lampiran wajib.
 */
export const JUMLAH_NOMOR_GENERATE_ADDENDUM =
    1 + Object.keys(ADDENDUM_ATTACHMENT_TYPES).length;

/**
 * Petakan hasil generate nomor backend ke isian form: nomor pertama adalah
 * nomor addendum, nomor berikutnya nomor lampiran mengikuti urutan
 * ADDENDUM_ATTACHMENT_TYPES (sama dengan urutan ATTACHMENT_TYPES backend).
 * Nomor kosong dilewati; tanggal lampiran tidak diisi otomatis.
 */
export function petakanNomorGenerateAddendum(numbers?: string[] | null): {
    nomor_addendum: string | null;
    attachment_nomor: Partial<Record<string, string>>;
} {
    const bersih = (numbers ?? []).map((nomor) => nomor?.trim() ?? '');
    const attachment_nomor: Partial<Record<string, string>> = {};
    Object.keys(ADDENDUM_ATTACHMENT_TYPES).forEach((tipe, indeks) => {
        const nomor = bersih[indeks + 1];
        if (nomor) attachment_nomor[tipe] = nomor;
    });
    return { nomor_addendum: bersih[0] || null, attachment_nomor };
}

/**
 * Angka addendum dari server: nilai kontrak berupa number, angka item berupa
 * string. Kembalikan number atau null, jangan pernah menghitung string mentah
 * (penjumlahan string menghasilkan konkatenasi).
 */
export function angkaAddendum(value?: number | string | null): number | null {
    if (value === null || value === undefined || value === '') return null;
    const angka = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(angka) ? angka : null;
}

/** Nilai null/kosong tampil "—", bukan Rp0. Nilai 0 yang nyata tetap Rp0. */
export function formatRupiahAddendum(value?: number | string | null): string {
    const angka = angkaAddendum(value);
    if (angka === null) return '—';
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 20,
    }).format(angka);
}

/** Tanggal Indonesia dd/mm/yyyy dari tanggal ISO (tanpa geser zona waktu). */
export function formatTanggalAddendum(value?: string | null): string {
    if (!value) return '—';
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Tanggal panjang Indonesia, mis. 18 Desember 2026. */
export function formatTanggalPanjangAddendum(value?: string | null): string {
    if (!value) return '—';
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    const date = iso
        ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
        : new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatWaktuAddendum(value?: string | null): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export type DeltaNilai = {
    selisih: number | null;
    persen: number | null;
    tidakBerubah: boolean;
};

export function deltaNilaiAddendum(
    sebelumMentah?: number | string | null,
    sesudahMentah?: number | string | null,
): DeltaNilai {
    const sebelum = angkaAddendum(sebelumMentah);
    const sesudah = angkaAddendum(sesudahMentah);
    if (sebelum === null || sesudah === null) {
        return { selisih: null, persen: null, tidakBerubah: false };
    }
    const selisih = sesudah - sebelum;
    return {
        selisih,
        persen: sebelum !== 0 ? (selisih / Math.abs(sebelum)) * 100 : null,
        tidakBerubah: selisih === 0,
    };
}

export function formatDeltaNilai(delta: DeltaNilai): string {
    if (delta.selisih === null) return '—';
    if (delta.tidakBerubah) return 'Tidak berubah';
    const tanda = delta.selisih > 0 ? '+' : '−';
    const rupiah = formatRupiahAddendum(Math.abs(delta.selisih));
    const persen = delta.persen === null
        ? ''
        : ` (${tanda}${Math.abs(delta.persen).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%)`;
    return `${tanda}${rupiah}${persen}`;
}

/** Selisih hari tanggal selesai sesudah dikurangi sebelum. */
export function deltaHariAddendum(
    sebelum?: string | null,
    sesudah?: string | null,
): number | null {
    if (!sebelum || !sesudah) return null;
    const a = Date.parse(`${sebelum.slice(0, 10)}T00:00:00Z`);
    const b = Date.parse(`${sesudah.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(a) || Number.isNaN(b)) return null;
    return Math.round((b - a) / 86_400_000);
}

export function formatDeltaHari(delta: number | null): string {
    if (delta === null) return '—';
    if (delta === 0) return 'Tidak berubah';
    return delta > 0 ? `+${delta} hari` : `−${Math.abs(delta)} hari`;
}

export type KesalahanFormAddendum = Partial<Record<
    | 'addendum_ke'
    | 'tanggal_addendum'
    | 'jenis_addendum'
    | 'alasan'
    | 'nilai_kontrak_sebelum'
    | 'nilai_kontrak_sesudah'
    | 'tgl_selesai_sebelum'
    | 'tgl_selesai_sesudah'
    | 'tgl_mulai'
    | 'items',
    string
>>;

export type FormAddendum = KontrakAddendumPayload & {
    /** Tanggal mulai pekerjaan bila form menyediakannya; mulai harus <= selesai. */
    tgl_mulai?: string | null;
};

/**
 * Validasi bersama form addendum (buat, edit, dan dari register-gap).
 * Mengembalikan kesalahan per field; kosong berarti lolos.
 */
export function validasiFormAddendum(form: FormAddendum): KesalahanFormAddendum {
    const errors: KesalahanFormAddendum = {};

    if (!Number.isInteger(form.addendum_ke) || form.addendum_ke < 1) {
        errors.addendum_ke = 'Addendum ke harus bilangan bulat minimal 1.';
    }
    if (!form.tanggal_addendum?.trim()) {
        errors.tanggal_addendum = 'Tanggal addendum wajib diisi.';
    }
    if (!form.jenis_addendum) {
        errors.jenis_addendum = 'Jenis addendum wajib dipilih.';
    }
    if (!form.alasan?.trim()) {
        errors.alasan = 'Alasan addendum wajib diisi.';
    }

    const sebelum = form.nilai_kontrak_sebelum;
    const sesudah = form.nilai_kontrak_sesudah;
    if (sebelum !== null && sebelum !== undefined && sebelum < 0) {
        errors.nilai_kontrak_sebelum = 'Nilai sebelum tidak boleh negatif.';
    }
    if (sesudah !== null && sesudah !== undefined && sesudah < 0) {
        errors.nilai_kontrak_sesudah = 'Nilai sesudah tidak boleh negatif.';
    }
    const jenisBiaya = form.jenis_addendum === 'biaya' || form.jenis_addendum === 'teknis_biaya';
    if (jenisBiaya) {
        if (sebelum === null || sebelum === undefined || sesudah === null || sesudah === undefined) {
            errors.nilai_kontrak_sesudah = 'Jenis biaya wajib mengisi nilai sebelum dan sesudah.';
        } else if (sebelum === sesudah) {
            errors.nilai_kontrak_sesudah = 'Jenis biaya wajib mengubah nilai kontrak (nilai sesudah sama dengan nilai sebelum).';
        }
    }

    const selesaiSebelum = form.tgl_selesai_sebelum?.slice(0, 10) || '';
    const selesaiSesudah = form.tgl_selesai_sesudah?.slice(0, 10) || '';
    if (selesaiSebelum && selesaiSesudah && selesaiSesudah < selesaiSebelum) {
        errors.tgl_selesai_sesudah = 'Tanggal selesai sesudah tidak boleh lebih awal dari tanggal selesai sebelum.';
    }
    const mulai = form.tgl_mulai?.slice(0, 10) || '';
    const selesaiAkhir = selesaiSesudah || selesaiSebelum;
    if (mulai && selesaiAkhir && mulai > selesaiAkhir) {
        errors.tgl_mulai = 'Tanggal mulai tidak boleh sesudah tanggal selesai.';
    }

    if (form.items && form.items.length > 0) {
        const itemBermasalah = form.items.some((item) => {
            const angka = [
                item.volume_sebelum, item.volume_sesudah,
                item.harga_sebelum, item.harga_sesudah,
            ];
            return !item.nama_item?.trim()
                || angka.some((nilai) => {
                    const terurai = angkaAddendum(nilai);
                    return terurai !== null && terurai < 0;
                });
        });
        if (itemBermasalah) {
            errors.items = 'Setiap rincian item wajib bernama dan volume/harga tidak boleh negatif.';
        }
    }

    return errors;
}

export function adaKesalahanForm(errors: KesalahanFormAddendum): boolean {
    return Object.keys(errors).length > 0;
}

/**
 * Aksi workflow kanonik: draft → diajukan → diproses → disetujui;
 * ditolak dari diajukan/diproses; edit addendum ditolak kembali jadi draft
 * (ditegakkan server). Bendera can_* dari server menang bila dikirim;
 * bila belum ada, aturan status ini yang dipakai.
 */
export type AksiAddendum = {
    canSubmit: boolean;
    canEdit: boolean;
    canProcess: boolean;
    canApprove: boolean;
    canReject: boolean;
    canDelete: boolean;
};

export function aksiAddendum(
    addendum: Pick<KontrakAddendum, 'status' | 'can_submit' | 'can_edit' | 'can_process' | 'can_approve' | 'can_reject'>,
    opts: { isAdmin: boolean; isPengawas?: boolean },
): AksiAddendum {
    const { status } = addendum;
    const pengaju = opts.isAdmin || Boolean(opts.isPengawas);
    const dapatDiubah = status === 'draft' || status === 'ditolak';
    return {
        // Backend menerima submit dan hapus dari draft maupun ditolak.
        canSubmit: addendum.can_submit ?? (pengaju && dapatDiubah),
        canEdit: addendum.can_edit ?? (pengaju && dapatDiubah),
        canProcess: addendum.can_process ?? (opts.isAdmin && status === 'diajukan'),
        canApprove: addendum.can_approve ?? (opts.isAdmin && status === 'diproses'),
        canReject: addendum.can_reject ?? (opts.isAdmin && (status === 'diajukan' || status === 'diproses')),
        // Tidak ada can_delete dari server; hak hapus sama dengan hak edit.
        canDelete: addendum.can_edit ?? (pengaju && dapatDiubah),
    };
}

/** Syarat Ajukan menurut backend: bernomor dan berkas 9 tipe lampiran terupload. */
export const TEKS_SYARAT_AJUKAN =
    'Nomor addendum wajib terisi dan berkas 9 tipe lampiran wajib sudah terunggah. Nomor lampiran saja tanpa berkas tidak dihitung lengkap. Syarat berkas dilewati hanya bila override kelengkapan admin aktif.';

/** Teks bantuan override kelengkapan, dipakai konsisten di detail dan panel. */
export const TEKS_BANTUAN_OVERRIDE =
    'Melewati syarat berkas 9 tipe lampiran wajib saat pengajuan (nomor addendum tetap wajib). Hanya admin, dan pemakaiannya tercatat.';

export function toastOverride(aktif: boolean): string {
    return aktif
        ? 'Override kelengkapan diaktifkan: syarat lampiran wajib dilewati dan tercatat.'
        : 'Override kelengkapan dimatikan: syarat lampiran wajib berlaku lagi.';
}

export type PeristiwaTimelineAddendum = {
    kunci: string;
    aksi: string;
    /** Transisi status, mis. "Draft → Diajukan", bila peristiwa mengubah status. */
    transisi: string | null;
    aktor: string | null;
    waktu: string | null;
    alasan: string | null;
};

const LABEL_TRANSISI_TIMELINE: Record<string, string> = {
    draft: 'Dikembalikan ke Draft',
    diajukan: 'Diajukan',
    diproses: 'Diproses',
    disetujui: 'Disetujui',
    ditolak: 'Ditolak',
};

function labelPeristiwaRiwayat(entry: NonNullable<KontrakAddendum['riwayat']>[number]): string {
    if (entry.event === 'created') return 'Dibuat';
    if (entry.event === 'deleted') return 'Dihapus';
    const dari = entry.status_dari ?? null;
    const ke = entry.status_ke ?? null;
    if (ke && ke !== dari) {
        return LABEL_TRANSISI_TIMELINE[ke] ?? labelStatusAddendum(ke);
    }
    const baru = entry.new_values ?? {};
    if (typeof baru.lampiran_type === 'string') {
        const label = ADDENDUM_ATTACHMENT_TYPES[baru.lampiran_type as keyof typeof ADDENDUM_ATTACHMENT_TYPES];
        return label ? `Lampiran diunggah: ${label}` : 'Lampiran diunggah';
    }
    if (typeof baru.kelengkapan_override === 'boolean') {
        return baru.kelengkapan_override
            ? 'Override kelengkapan diaktifkan'
            : 'Override kelengkapan dimatikan';
    }
    if ('nomor_addendum' in baru) return 'Nomor addendum ditetapkan';
    if ('attachment_nomors' in baru) return 'Nomor lampiran diperbarui';
    return 'Diperbarui';
}

/**
 * Timeline audit addendum dari `riwayat` detail server (event, aktor, waktu,
 * status_dari/status_ke, alasan_penolakan). Bila riwayat kosong (mis. data
 * lama tanpa audit), diturunkan dari cap waktu dan aktor pada respons detail;
 * penolakan mengisi approved_by/approved_at di backend.
 */
export function bangunTimelineAddendum(addendum: KontrakAddendum): PeristiwaTimelineAddendum[] {
    const riwayat = addendum.riwayat;
    if (riwayat && riwayat.length > 0) {
        return riwayat.map((entry) => ({
            kunci: String(entry.id),
            aksi: labelPeristiwaRiwayat(entry),
            transisi: entry.status_dari && entry.status_ke && entry.status_dari !== entry.status_ke
                ? `${labelStatusAddendum(entry.status_dari)} → ${labelStatusAddendum(entry.status_ke)}`
                : null,
            aktor: entry.actor?.name ?? null,
            waktu: entry.created_at ?? null,
            alasan: entry.alasan_penolakan ?? null,
        }));
    }
    const peristiwa: PeristiwaTimelineAddendum[] = [{
        kunci: 'dibuat',
        aksi: 'Dibuat sebagai Draft',
        transisi: null,
        aktor: addendum.creator?.name ?? null,
        waktu: addendum.created_at ?? null,
        alasan: null,
    }];
    if (addendum.status === 'disetujui' && addendum.approved_at) {
        peristiwa.push({
            kunci: 'disetujui',
            aksi: 'Disetujui',
            transisi: null,
            aktor: addendum.approver?.name ?? null,
            waktu: addendum.approved_at,
            alasan: null,
        });
    }
    if (addendum.status === 'ditolak') {
        peristiwa.push({
            kunci: 'ditolak',
            aksi: 'Ditolak',
            transisi: null,
            aktor: addendum.approver?.name ?? null,
            waktu: addendum.approved_at ?? null,
            alasan: addendum.alasan_penolakan ?? null,
        });
    }
    if (addendum.kelengkapan_override) {
        peristiwa.push({
            kunci: 'override',
            aksi: 'Override kelengkapan aktif',
            transisi: null,
            aktor: null,
            waktu: null,
            alasan: TEKS_BANTUAN_OVERRIDE,
        });
    }
    if (addendum.updated_at && addendum.updated_at !== addendum.created_at) {
        peristiwa.push({
            kunci: 'diperbarui',
            aksi: `Terakhir diperbarui (status ${labelStatusAddendum(addendum.status)})`,
            transisi: null,
            aktor: null,
            waktu: addendum.updated_at,
            alasan: null,
        });
    }
    return peristiwa;
}

export type RingkasanAddendum = {
    perStatus: Array<{ status: string; label: string; jumlah: number; totalSesudah: number }>;
    perTahun: Array<{ tahun: string; jumlah: number; totalSesudah: number }>;
};

/** Ringkasan rekap addendum per status dan per tahun untuk export/print. */
export function ringkasAddendum(rows: KontrakAddendum[]): RingkasanAddendum {
    const statusMap = new Map<string, { jumlah: number; totalSesudah: number }>();
    const tahunMap = new Map<string, { jumlah: number; totalSesudah: number }>();
    for (const row of rows) {
        const nilai = row.nilai_kontrak_sesudah ?? 0;
        const status = statusMap.get(row.status) ?? { jumlah: 0, totalSesudah: 0 };
        status.jumlah += 1;
        status.totalSesudah += nilai;
        statusMap.set(row.status, status);
        const tahun = row.tanggal_addendum?.slice(0, 4) || '—';
        const perTahun = tahunMap.get(tahun) ?? { jumlah: 0, totalSesudah: 0 };
        perTahun.jumlah += 1;
        perTahun.totalSesudah += nilai;
        tahunMap.set(tahun, perTahun);
    }
    return {
        perStatus: [...statusMap.entries()]
            .map(([status, nilai]) => ({ status, label: labelStatusAddendum(status), ...nilai }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        perTahun: [...tahunMap.entries()]
            .map(([tahun, nilai]) => ({ tahun, ...nilai }))
            .sort((a, b) => a.tahun.localeCompare(b.tahun)),
    };
}

/** Subtotal item CCO dari volume × harga bila subtotal tidak dikirim. */
export function subtotalItemAddendum(
    volume?: number | string | null,
    harga?: number | string | null,
    subtotal?: number | string | null,
): number | null {
    const subtotalAngka = angkaAddendum(subtotal);
    if (subtotalAngka !== null) return subtotalAngka;
    const volumeAngka = angkaAddendum(volume);
    const hargaAngka = angkaAddendum(harga);
    if (volumeAngka === null || hargaAngka === null) return null;
    return volumeAngka * hargaAngka;
}

export function totalItemsAddendum(
    items: KontrakAddendum['items'],
    sisi: 'sebelum' | 'sesudah',
): number | null {
    if (!items || items.length === 0) return null;
    let total = 0;
    let ada = false;
    for (const item of items) {
        const subtotal = sisi === 'sebelum'
            ? subtotalItemAddendum(item.volume_sebelum, item.harga_sebelum, item.subtotal_sebelum)
            : subtotalItemAddendum(item.volume_sesudah, item.harga_sesudah, item.subtotal_sesudah);
        if (subtotal !== null) {
            total += subtotal;
            ada = true;
        }
    }
    return ada ? total : null;
}

/**
 * Nilai `sort` backend daftar addendum. URL FE memakai kolom + direction;
 * backend hanya mengenal empat nilai ini dan mengabaikan nilai lain
 * (jatuh ke tanggal_desc), jadi terjemahan wajib di sini.
 */
export function sortAddendumUntukServer(
    sort?: string,
    direction?: 'asc' | 'desc',
): 'tanggal_asc' | 'tanggal_desc' | 'nilai_asc' | 'nilai_desc' {
    if (sort === 'nilai_kontrak_sesudah') {
        return direction === 'asc' ? 'nilai_asc' : 'nilai_desc';
    }
    return direction === 'asc' ? 'tanggal_asc' : 'tanggal_desc';
}

/**
 * Bentuk payload nomor lampiran backend dari `attachment_nomors` respons:
 * dua objek sejajar `attachment_nomor` dan `attachment_tanggal`. Entri tanpa
 * nomor dibuang karena backend tidak menyimpannya.
 */
export function payloadNomorLampiran(
    attachmentNomors?: KontrakAddendum['attachment_nomors'],
): Pick<KontrakAddendumPayload, 'attachment_nomor' | 'attachment_tanggal'> {
    const attachment_nomor: Record<string, string> = {};
    const attachment_tanggal: Record<string, string | null> = {};
    for (const [tipe, entri] of Object.entries(attachmentNomors ?? {})) {
        const nomor = entri?.nomor?.trim();
        if (!nomor) continue;
        attachment_nomor[tipe] = nomor;
        attachment_tanggal[tipe] = entri?.tanggal ?? null;
    }
    return Object.keys(attachment_nomor).length > 0
        ? { attachment_nomor, attachment_tanggal }
        : {};
}

/**
 * Pisahkan baris export backend menjadi addendum dan register-gap
 * (status perlu_dilengkapi) dalam bentuk yang dipakai export Excel/cetak.
 */
export function petakanBarisExportAddendum(baris: KontrakAddendumExportRow[]): {
    addendums: KontrakAddendum[];
    gaps: KontrakAddendumRegisterGap[];
} {
    const addendums: KontrakAddendum[] = [];
    const gaps: KontrakAddendumRegisterGap[] = [];
    for (const row of baris) {
        const pekerjaans = row.pekerjaans ?? [];
        if (row.status === 'perlu_dilengkapi') {
            gaps.push({
                register_id: row.register_id ?? 0,
                nomor_register: row.nomor_addendum ?? '',
                tanggal_register: row.tanggal_addendum ?? '',
                kontrak_id: row.kontrak_id,
                addendum_count: Math.max(0, row.addendum_ke - 1),
                description: row.alasan,
                nilai: row.nilai_kontrak_sesudah,
                pekerjaan: row.pekerjaan ? { id: 0, nama_paket: row.pekerjaan } : null,
                pekerjaans,
                penyedia: row.penyedia ? { id: 0, nama: row.penyedia } : null,
                pengawas: null,
            });
            continue;
        }
        addendums.push({
            id: row.id ?? 0,
            kontrak_id: row.kontrak_id,
            addendum_ke: row.addendum_ke,
            nomor_addendum: row.nomor_addendum ?? '',
            tanggal_addendum: row.tanggal_addendum ?? '',
            jenis_addendum: (row.jenis_addendum ?? 'lainnya') as KontrakAddendum['jenis_addendum'],
            alasan: row.alasan,
            deskripsi_perubahan: null,
            nilai_kontrak_sebelum: row.nilai_kontrak_sebelum,
            nilai_kontrak_sesudah: row.nilai_kontrak_sesudah,
            tgl_selesai_sebelum: row.tgl_selesai_sebelum,
            tgl_selesai_sesudah: row.tgl_selesai_sesudah,
            status: row.status as KontrakAddendum['status'],
            kelengkapan_override: row.kelengkapan_override,
            alasan_penolakan: row.alasan_penolakan,
            kontrak: {
                id: row.kontrak_id,
                spk: null,
                kode_paket: null,
                nilai_kontrak: null,
                tgl_selesai: null,
                pekerjaan: row.pekerjaan ? { id: 0, nama_paket: row.pekerjaan, kode_rekening: null } : null,
                pekerjaans: pekerjaans.map((p) => ({ ...p, kode_rekening: p.kode_rekening ?? null })),
                penyedia: row.penyedia ? { id: 0, nama: row.penyedia } : null,
            },
            created_at: '',
            updated_at: '',
        });
    }
    return { addendums, gaps };
}
