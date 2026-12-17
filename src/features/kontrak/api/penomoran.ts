import api from '@/lib/api-client';

/**
 * Ambil nomor lewat penomoran satu pintu (ledger apiamis), pengganti
 * POST /surat untuk tombol Buat nomor di form kontrak. Nomor yang diambil
 * adalah reservasi: batalkan lewat batalkanNomor bila form tidak jadi
 * disimpan, supaya nomornya tercatat batal dan tidak dipakai ulang.
 */
export interface AmbilNomorParams {
    /** Kode jenis dokumen persis seperti di master, mis. SPK atau SPK-PL. */
    code: string;
    tanggal?: string | null;
    pekerjaan_id?: number | null;
    /** Diisi bila kontrak sudah ada (mode edit); kosong untuk kontrak baru. */
    kontrak_id?: number | null;
    perihal?: string | null;
    modul: 'kontrak';
}

export interface ReservasiNomor {
    ledger_id: number;
    nomor: string;
    sequence_number?: number | null;
    tahun_anggaran?: number | null;
}

type ReservasiMentah = {
    ledger_id?: number | null;
    id?: number | null;
    nomor?: string | null;
    sequence_number?: number | null;
    tahun_anggaran?: number | null;
};

/** Respons apiamis umumnya terbungkus `data`; terima juga bentuk rata. */
function normalisasiReservasi(respons: unknown): ReservasiNomor {
    const mentah = (
        respons && typeof respons === 'object' && 'data' in respons
            && respons.data && typeof respons.data === 'object'
            ? respons.data
            : respons
    ) as ReservasiMentah | null;
    const ledgerId = mentah?.ledger_id ?? mentah?.id;
    const nomor = mentah?.nomor?.trim();
    if (!ledgerId || !nomor) {
        throw new Error('Respons penomoran tidak memuat nomor dan ledger_id.');
    }
    return {
        ledger_id: ledgerId,
        nomor,
        sequence_number: mentah?.sequence_number ?? null,
        tahun_anggaran: mentah?.tahun_anggaran ?? null,
    };
}

export const ambilNomor = async (params: AmbilNomorParams): Promise<ReservasiNomor> => {
    const payload: Record<string, string | number> = {
        code: params.code.trim(),
        modul: params.modul,
    };
    if (params.tanggal?.trim()) payload.tanggal = params.tanggal.trim();
    if (params.pekerjaan_id) payload.pekerjaan_id = params.pekerjaan_id;
    if (params.kontrak_id) payload.kontrak_id = params.kontrak_id;
    if (params.perihal?.trim()) payload.perihal = params.perihal.trim();

    const respons = await api.post<unknown>('/penomoran/ambil', payload);
    return normalisasiReservasi(respons);
};

const pembatalanBerjalan = new Map<number, Promise<void>>();

/**
 * Tandai reservasi batal. Nomor batal tidak dihapus dan tidak dipakai ulang.
 * Panggilan bersamaan untuk ledger yang sama (mis. kolom dikosongkan lalu form
 * langsung dibatalkan) digabung jadi satu permintaan.
 */
export const batalkanNomor = (ledgerId: number, alasan?: string): Promise<void> => {
    const berjalan = pembatalanBerjalan.get(ledgerId);
    if (berjalan) return berjalan;
    const permintaan = api
        .post(`/penomoran/${ledgerId}/batal`, alasan?.trim() ? { alasan: alasan.trim() } : {})
        .then(() => undefined)
        .finally(() => pembatalanBerjalan.delete(ledgerId));
    pembatalanBerjalan.set(ledgerId, permintaan);
    return permintaan;
};
