import type { KontrakAddendum, KontrakAddendumPayload } from '../types';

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

/** Nilai null/kosong tampil "—", bukan Rp0. Nilai 0 yang nyata tetap Rp0. */
export function formatRupiahAddendum(value?: number | null): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '—';
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 20,
    }).format(value);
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
    sebelum?: number | null,
    sesudah?: number | null,
): DeltaNilai {
    if (sebelum === null || sebelum === undefined || sesudah === null || sesudah === undefined) {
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
                || angka.some((nilai) => nilai !== null && nilai !== undefined && nilai < 0);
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
    return {
        canSubmit: addendum.can_submit ?? (pengaju && status === 'draft'),
        canEdit: addendum.can_edit ?? (pengaju && (status === 'draft' || status === 'ditolak')),
        canProcess: addendum.can_process ?? (opts.isAdmin && status === 'diajukan'),
        canApprove: addendum.can_approve ?? (opts.isAdmin && status === 'diproses'),
        canReject: addendum.can_reject ?? (opts.isAdmin && (status === 'diajukan' || status === 'diproses')),
        canDelete: pengaju && status === 'draft',
    };
}

/** Teks bantuan override kelengkapan, dipakai konsisten di detail dan panel. */
export const TEKS_BANTUAN_OVERRIDE =
    'Melewati syarat kelengkapan lampiran wajib saat pengajuan. Hanya admin, dan pemakaiannya tercatat.';

export function toastOverride(aktif: boolean): string {
    return aktif
        ? 'Override kelengkapan diaktifkan: syarat lampiran wajib dilewati dan tercatat.'
        : 'Override kelengkapan dimatikan: syarat lampiran wajib berlaku lagi.';
}

export type PeristiwaTimelineAddendum = {
    kunci: string;
    aksi: string;
    aktor: string | null;
    waktu: string | null;
    alasan: string | null;
};

const LABEL_AKSI_TIMELINE: Record<string, string> = {
    created: 'Dibuat',
    create: 'Dibuat',
    updated: 'Diperbarui',
    update: 'Diperbarui',
    submitted: 'Diajukan',
    submit: 'Diajukan',
    processed: 'Diproses',
    process: 'Diproses',
    approved: 'Disetujui',
    approve: 'Disetujui',
    rejected: 'Ditolak',
    reject: 'Ditolak',
    override: 'Override kelengkapan',
    uploaded: 'Dokumen diunggah',
    upload: 'Dokumen diunggah',
};

/**
 * Timeline audit addendum. Memakai riwayat audit server bila dikirim
 * (`audit_trail`/`history`); bila belum ada, diturunkan dari cap waktu dan
 * aktor yang sudah ada pada respons detail.
 */
export function bangunTimelineAddendum(addendum: KontrakAddendum): PeristiwaTimelineAddendum[] {
    const riwayat = addendum.audit_trail ?? addendum.history;
    if (riwayat && riwayat.length > 0) {
        return riwayat.map((entry, index) => {
            const aksiMentah = entry.action ?? entry.aksi ?? entry.status_to ?? '';
            return {
                kunci: String(entry.id ?? index),
                aksi: LABEL_AKSI_TIMELINE[aksiMentah] ?? labelStatusAddendum(aksiMentah),
                aktor: entry.actor?.name ?? entry.user?.name ?? entry.actor_name ?? null,
                waktu: entry.created_at ?? entry.at ?? null,
                alasan: entry.alasan_penolakan ?? entry.alasan ?? entry.reason ?? null,
            };
        });
    }
    const peristiwa: PeristiwaTimelineAddendum[] = [{
        kunci: 'dibuat',
        aksi: 'Dibuat sebagai Draft',
        aktor: addendum.creator?.name ?? null,
        waktu: addendum.created_at ?? null,
        alasan: null,
    }];
    if (addendum.approved_at) {
        peristiwa.push({
            kunci: 'disetujui',
            aksi: 'Disetujui',
            aktor: addendum.approver?.name ?? null,
            waktu: addendum.approved_at,
            alasan: null,
        });
    }
    if (addendum.rejected_at || addendum.status === 'ditolak') {
        peristiwa.push({
            kunci: 'ditolak',
            aksi: 'Ditolak',
            aktor: addendum.rejector?.name ?? null,
            waktu: addendum.rejected_at ?? null,
            alasan: addendum.alasan_penolakan ?? null,
        });
    }
    if (addendum.kelengkapan_override) {
        peristiwa.push({
            kunci: 'override',
            aksi: 'Override kelengkapan aktif',
            aktor: null,
            waktu: null,
            alasan: TEKS_BANTUAN_OVERRIDE,
        });
    }
    if (addendum.updated_at && addendum.updated_at !== addendum.created_at) {
        peristiwa.push({
            kunci: 'diperbarui',
            aksi: `Terakhir diperbarui (status ${labelStatusAddendum(addendum.status)})`,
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
    volume?: number | null,
    harga?: number | null,
    subtotal?: number | null,
): number | null {
    if (subtotal !== null && subtotal !== undefined) return subtotal;
    if (volume === null || volume === undefined || harga === null || harga === undefined) return null;
    return volume * harga;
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
