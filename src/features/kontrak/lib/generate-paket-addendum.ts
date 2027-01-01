/**
 * Tipe dan pemetaan murni form generate paket addendum.
 *
 * Kontrak backend (apiamis):
 * - GET /kontrak-addendums/{id}/generate-paket/prefill mengembalikan nilai
 *   otomatis; field kosong bernilai null dan tanggal berformat YYYY-MM-DD.
 * - POST /kontrak-addendums/{id}/generate-paket menerima override opsional.
 *   Field yang tidak dikirim/null memakai nilai sistem, sedangkan string
 *   kosong ("") mengosongkan nilai sistem pada berkas hasil generate.
 *   Override tidak mengubah data addendum, penomoran lampiran, ledger,
 *   maupun pengaturan.
 */

export interface GeneratePaketDokumenPrefill {
    permohonan: { nomor: string | null; tanggal: string | null };
    undangan: { nomor: string | null; tanggal: string | null };
    ba_negosiasi: {
        nomor: string | null;
        tanggal: string | null;
        tempat: string | null;
        dasar: string | null;
    };
    risalah: { tanggal: string | null; jam: string | null; tempat: string | null };
    ba_penelitian: { nomor: string | null; tanggal: string | null };
    ba_cco: { nomor: string | null; tanggal: string | null };
    adendum: { nomor: string | null; tanggal: string | null };
    perintah: { nomor: string | null; tanggal: string | null };
}

export interface GeneratePaketPejabatPrefill {
    nama_ppk: string | null;
    nip_ppk: string | null;
    jabatan_ppk: string | null;
    alamat_ppk: string | null;
    dasar_sk_ppk: string | null;
    nama_pptk: string | null;
    nama_pengawas: string | null;
    ketua_tim: string | null;
    anggota_tim_1: string | null;
    anggota_tim_2: string | null;
    anggota_tim_3: string | null;
    sk_tim_peneliti: string | null;
    dasar_sk_tim: string | null;
}

export interface GeneratePaketPenyediaPrefill {
    nama: string | null;
    alamat: string | null;
    direktur: string | null;
    pelaksana: string | null;
    akta: string | null;
}

export interface GeneratePaketPrefill {
    addendum_id: number;
    kontrak_id: number;
    model: number | null;
    model_terdeteksi: boolean;
    catatan_model: string | null;
    addendum_ke: number | null;
    alasan_perubahan: string | null;
    kontrak: {
        kegiatan: string | null;
        sub_kegiatan: string | null;
        pekerjaan: string | null;
        lokasi: string | null;
        tahun_anggaran: string | number | null;
        bidang: string | null;
        nomor_kontrak_awal: string | null;
        tanggal_kontrak_awal: string | null;
        waktu_awal: string | number | null;
        tanggal_selesai_awal: string | null;
        nilai_awal: string | number | null;
        nilai_awal_terbilang: string | null;
        nilai_akhir: string | number | null;
        nilai_akhir_terbilang: string | null;
        tanggal_selesai_baru: string | null;
        waktu_baru: string | number | null;
    };
    dokumen: GeneratePaketDokumenPrefill;
    pejabat: GeneratePaketPejabatPrefill;
    penyedia: GeneratePaketPenyediaPrefill;
    ringkasan_cco: {
        nilai_awal: string | number | null;
        total_tambah: string | number | null;
        total_kurang: string | number | null;
        nilai_akhir: string | number | null;
        jumlah_item: number | null;
    };
}

export type GeneratePaketDokumenPayload = {
    [K in keyof GeneratePaketDokumenPrefill]: {
        [F in keyof GeneratePaketDokumenPrefill[K]]: string;
    };
};

export type GeneratePaketPejabatPayload = {
    [K in keyof GeneratePaketPejabatPrefill]: string;
};

export type GeneratePaketPenyediaPayload = {
    [K in keyof GeneratePaketPenyediaPrefill]: string;
};

export interface GeneratePaketPayload {
    model?: number;
    addendum_ke?: number;
    alasan_perubahan: string;
    dokumen: GeneratePaketDokumenPayload;
    pejabat: GeneratePaketPejabatPayload;
    penyedia: GeneratePaketPenyediaPayload;
}

/** State form: semua field teks, null dari prefill menjadi string kosong. */
export interface GeneratePaketForm {
    model: string;
    addendum_ke: string;
    alasan_perubahan: string;
    dokumen: GeneratePaketDokumenPayload;
    pejabat: GeneratePaketPejabatPayload;
    penyedia: GeneratePaketPenyediaPayload;
}

export const MODEL_ADENDUM_OPTIONS: Array<{ value: string; label: string }> = [
    { value: '1', label: 'Model 1 — Nilai dan waktu tetap' },
    { value: '2', label: 'Model 2 — Nilai berubah' },
    { value: '3', label: 'Model 3 — Nilai dan waktu berubah' },
    { value: '4', label: 'Model 4 — Hanya waktu' },
    { value: '5', label: 'Model 5 — Nilai tetap, waktu berubah' },
];

const teks = (value: string | null | undefined): string => value ?? '';

/** Jam dari backend dapat berbentuk HH:mm atau HH:mm:ss; input time memakai HH:mm. */
const jamForm = (value: string | null | undefined): string => {
    const jam = teks(value);
    return /^\d{2}:\d{2}/.test(jam) ? jam.slice(0, 5) : jam;
};

export function prefillKeForm(prefill: GeneratePaketPrefill): GeneratePaketForm {
    const { dokumen, pejabat, penyedia } = prefill;
    return {
        model: prefill.model != null ? String(prefill.model) : '',
        addendum_ke: prefill.addendum_ke != null ? String(prefill.addendum_ke) : '',
        alasan_perubahan: teks(prefill.alasan_perubahan),
        dokumen: {
            permohonan: { nomor: teks(dokumen.permohonan.nomor), tanggal: teks(dokumen.permohonan.tanggal) },
            undangan: { nomor: teks(dokumen.undangan.nomor), tanggal: teks(dokumen.undangan.tanggal) },
            ba_negosiasi: {
                nomor: teks(dokumen.ba_negosiasi.nomor),
                tanggal: teks(dokumen.ba_negosiasi.tanggal),
                tempat: teks(dokumen.ba_negosiasi.tempat),
                dasar: teks(dokumen.ba_negosiasi.dasar),
            },
            risalah: {
                tanggal: teks(dokumen.risalah.tanggal),
                jam: jamForm(dokumen.risalah.jam),
                tempat: teks(dokumen.risalah.tempat),
            },
            ba_penelitian: { nomor: teks(dokumen.ba_penelitian.nomor), tanggal: teks(dokumen.ba_penelitian.tanggal) },
            ba_cco: { nomor: teks(dokumen.ba_cco.nomor), tanggal: teks(dokumen.ba_cco.tanggal) },
            adendum: { nomor: teks(dokumen.adendum.nomor), tanggal: teks(dokumen.adendum.tanggal) },
            perintah: { nomor: teks(dokumen.perintah.nomor), tanggal: teks(dokumen.perintah.tanggal) },
        },
        pejabat: {
            nama_ppk: teks(pejabat.nama_ppk),
            nip_ppk: teks(pejabat.nip_ppk),
            jabatan_ppk: teks(pejabat.jabatan_ppk),
            alamat_ppk: teks(pejabat.alamat_ppk),
            dasar_sk_ppk: teks(pejabat.dasar_sk_ppk),
            nama_pptk: teks(pejabat.nama_pptk),
            nama_pengawas: teks(pejabat.nama_pengawas),
            ketua_tim: teks(pejabat.ketua_tim),
            anggota_tim_1: teks(pejabat.anggota_tim_1),
            anggota_tim_2: teks(pejabat.anggota_tim_2),
            anggota_tim_3: teks(pejabat.anggota_tim_3),
            sk_tim_peneliti: teks(pejabat.sk_tim_peneliti),
            dasar_sk_tim: teks(pejabat.dasar_sk_tim),
        },
        penyedia: {
            nama: teks(penyedia.nama),
            alamat: teks(penyedia.alamat),
            direktur: teks(penyedia.direktur),
            pelaksana: teks(penyedia.pelaksana),
            akta: teks(penyedia.akta),
        },
    };
}

/**
 * Form menjadi payload POST. Field teks dikirim apa adanya, termasuk ""
 * supaya pengguna dapat mengosongkan nilai sistem. Model dan addendum_ke
 * hanya dikirim bila berupa bilangan bulat positif; selain itu backend
 * memakai nilai sistem.
 */
export function formKePayload(form: GeneratePaketForm): GeneratePaketPayload {
    const model = Number.parseInt(form.model, 10);
    const addendumKe = Number.parseInt(form.addendum_ke, 10);
    return {
        ...(Number.isInteger(model) && model >= 1 && model <= 5 ? { model } : {}),
        ...(Number.isInteger(addendumKe) && addendumKe >= 1 ? { addendum_ke: addendumKe } : {}),
        alasan_perubahan: form.alasan_perubahan,
        dokumen: form.dokumen,
        pejabat: form.pejabat,
        penyedia: form.penyedia,
    };
}
