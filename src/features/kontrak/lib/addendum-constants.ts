import type { KontrakAddendum, KontrakAddendumAttachment } from '../types';

export const ADDENDUM_ATTACHMENT_TYPES = {
    cco: 'CCO',
    dokumen_nego_addendum: 'Dokumen Nego Addendum',
    surat_permohonan_pembahasan: 'Surat Permohonan Pembahasan Addendum (Penyedia)',
    surat_undangan_pembahasan: 'Surat Undangan Pembahasan (PPK)',
    berita_acara_negosiasi_harga: 'Berita Acara Negosiasi Harga Item Pekerjaan Baru',
    risalah_rapat_pembahasan: 'Risalah Rapat Pembahasan Addendum',
    berita_acara_penelitian: 'Berita Acara Penelitian',
    ba_cco_addendum: 'BA CCO & Addendum Kontrak',
    surat_perintah_pelaksanaan: 'Surat Perintah Pelaksanaan (PPK)',
} as const;

export type AddendumAttachmentType = keyof typeof ADDENDUM_ATTACHMENT_TYPES;

export function buildAttachmentChecklist(
    attachments?: KontrakAddendumAttachment[],
    attachmentNomors?: KontrakAddendum['attachment_nomors'],
) {
    return Object.entries(ADDENDUM_ATTACHMENT_TYPES).map(([type, label]) => {
        // Lampiran duplikat per tipe ditampilkan semua, bukan hanya yang pertama.
        const files = (attachments ?? []).filter((attachment) => attachment.document_type === type);
        const file = files[0];
        // Nomor dari media terupload, fallback ke attachment_nomors (generate tanpa file).
        const nomor = files.find((f) => f.nomor)?.nomor || attachmentNomors?.[type]?.nomor || null;
        const tanggal = files.find((f) => f.tanggal)?.tanggal || attachmentNomors?.[type]?.tanggal || null;
        return {
            type: type as AddendumAttachmentType,
            label,
            file,
            files,
            uploaded: files.length > 0,
            nomor,
            tanggal,
            // Definisi lengkap backend: berkas terupload untuk tipe ini.
            // Nomor saja tanpa berkas tidak lengkap; berkas tanpa nomor
            // tetap lengkap untuk syarat Ajukan (nomor ditampilkan terpisah).
            complete: files.length > 0,
        };
    });
}