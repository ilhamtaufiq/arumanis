import type { AksesBidang } from '@/lib/user-bidang'
import type { Tiket } from '@/features/tiket/types'
import type { PenilaianPaket } from '@/features/penilaian-penyedia/api/penilaian-penyedia'
import type {
    ChecklistHistoryItem,
    PekerjaanChecklist,
} from '@/features/checklist/types'

/**
 * Logika lingkup bidang untuk fitur Lapangan + Penilaian di arumanis+
 * (paket C), dipisah murni agar bisa diuji.
 *
 * Kenyataan API klasik (endpoint yang sama dipakai halaman klasik):
 * - Tiket (`GET /tiket`): non-admin menerima tiketnya sendiri, admin semua.
 *   Baris membawa `pekerjaan_id` (boleh kosong untuk laporan umum) tetapi
 *   tidak membawa bidang. Lingkup bidang ditegakkan lewat irisan id paket
 *   bidang user (`GET /pekerjaan?bidang=<kode>`, pola paket A/B): tiket
 *   terkait paket di luar lingkup disembunyikan; tiket umum tanpa paket
 *   tetap tampil karena itu laporan milik user sendiri (atau, untuk admin
 *   dengan filter bidang aktif, disembunyikan agar filter jujur).
 * - Usulan Kegiatan: `sub_bidang` hanya "air minum"/"sanitasi" — keduanya
 *   sub-bidang AMS. Jadi fitur ini milik Bidang AMS; user bidang lain tidak
 *   diberi daftar/form-nya di plus.
 * - Penilaian Penyedia (`GET /penilaian-penyedia`): baris per paket tanpa
 *   bidang; disaring irisan id paket lingkup, ringkasan dihitung ulang dari
 *   baris tersaring. Agregat "hanya di INAPROC"/"cocok via kode" dari server
 *   tidak punya dimensi bidang → badge "Seluruh bidang".
 * - Checklist (`GET /pekerjaan-checklist`, riwayatnya): baris per paket
 *   tanpa bidang; sama, irisan id paket lingkup. Kolom checklist bersifat
 *   global (satu definisi untuk semua paket) dan ekspor server tanpa
 *   parameter bidang — keduanya khusus admin/manager di plus.
 * - Jurnal Kegiatan (`/skp/*`): data SKP pribadi per akun, tidak ada dimensi
 *   bidang sama sekali; lingkupnya adalah akun sendiri.
 * - Sync SPSE & Buku Kontrak: khusus admin di plus (lihat halaman masing-
 *   masing) — sync SPSE global dan tidak bisa disaring per bidang dari
 *   frontend, buku kontrak klasiknya pun route khusus admin.
 * - Penegakan bidang server-side untuk endpoint klasik ini belum ada
 *   (follow-up backend); frontend tidak menampilkan/mengubah baris di luar
 *   bidang user, tetapi API-nya sendiri masih bisa dipanggil langsung.
 */

/** Id paket dalam lingkup; `null` = tanpa saringan (seluruh bidang). */
export type IdLingkup = ReadonlySet<number> | null

/**
 * Saring tiket ke lingkup bidang.
 * - `idLingkup = null` (admin gabungan/API lama): semua tampil.
 * - Tiket terkait paket: tampil hanya bila paketnya dalam lingkup.
 * - Tiket umum (`pekerjaan_id` kosong): tampil bila `sertakanUmum` — untuk
 *   user terbatas itu laporannya sendiri; admin yang memfilter satu bidang
 *   tidak menyertakannya agar daftar benar-benar milik bidang itu.
 */
export function saringTiketBidang(
    rows: Tiket[],
    idLingkup: IdLingkup,
    sertakanUmum: boolean,
): Tiket[] {
    if (!idLingkup) return rows
    return rows.filter((t) =>
        t.pekerjaan_id == null ? sertakanUmum : idLingkup.has(t.pekerjaan_id),
    )
}

export type RingkasTiket = {
    total: number
    open: number
    pending: number
    closed: number
    prioritasTinggiAktif: number
}

export function ringkasTiket(rows: Tiket[]): RingkasTiket {
    return {
        total: rows.length,
        open: rows.filter((t) => t.status === 'open').length,
        pending: rows.filter((t) => t.status === 'pending').length,
        closed: rows.filter((t) => t.status === 'closed').length,
        prioritasTinggiAktif: rows.filter(
            (t) => t.prioritas === 'high' && t.status !== 'closed',
        ).length,
    }
}

/**
 * Usulan Kegiatan hanya untuk Bidang AMS (sub-bidang air minum & sanitasi).
 * Admin dan mode kompatibilitas API lama (`semua`) boleh; user terbatas
 * hanya bila AMS termasuk bidangnya.
 */
export function bolehUsulanKegiatan(akses: AksesBidang): boolean {
    if (akses.mode === 'semua') return true
    if (akses.mode === 'belum-ditugaskan') return false
    return (akses.kodeDiizinkan ?? []).includes('AMS')
}

/** Saring baris penilaian penyedia ke paket dalam lingkup. */
export function saringPenilaianBidang(
    rows: PenilaianPaket[],
    idLingkup: IdLingkup,
): PenilaianPaket[] {
    if (!idLingkup) return rows
    return rows.filter((r) => idLingkup.has(r.pekerjaan_id))
}

export type RingkasPenilaian = {
    total: number
    belum: number
    sudah: number
    tidakDitemukan: number
    rataSkor: number | null
}

/** Ringkasan penilaian dari baris yang sudah tersaring lingkup. */
export function ringkasPenilaian(rows: PenilaianPaket[]): RingkasPenilaian {
    const skor = rows
        .map((r) => r.skor)
        .filter((s): s is number => typeof s === 'number')
    return {
        total: rows.length,
        belum: rows.filter((r) => r.status === 'belum_dinilai').length,
        sudah: rows.filter((r) => r.status === 'sudah_dinilai').length,
        tidakDitemukan: rows.filter((r) => r.status === 'tidak_ditemukan').length,
        rataSkor: skor.length ? skor.reduce((a, b) => a + b, 0) / skor.length : null,
    }
}

/** Gabungkan hasil penilaian per status filter, dedupe per paket. */
export function gabungPenilaian(daftarPerStatus: PenilaianPaket[][]): PenilaianPaket[] {
    const terlihat = new Set<number>()
    const hasil: PenilaianPaket[] = []
    for (const daftar of daftarPerStatus) {
        for (const row of daftar) {
            if (terlihat.has(row.pekerjaan_id)) continue
            terlihat.add(row.pekerjaan_id)
            hasil.push(row)
        }
    }
    return hasil
}

/** Saring baris checklist per paket ke lingkup bidang. */
export function saringChecklistBidang(
    rows: PekerjaanChecklist[],
    idLingkup: IdLingkup,
): PekerjaanChecklist[] {
    if (!idLingkup) return rows
    return rows.filter((r) => idLingkup.has(r.id))
}

/** Saring riwayat checklist ke paket dalam lingkup. */
export function saringRiwayatChecklist(
    rows: ChecklistHistoryItem[],
    idLingkup: IdLingkup,
): ChecklistHistoryItem[] {
    if (!idLingkup) return rows
    return rows.filter((r) => idLingkup.has(r.pekerjaan_id))
}

export type RingkasChecklist = {
    paket: number
    /** Paket dengan seluruh kolom terlihat tercentang. */
    lengkap: number
    /** Paket belum ada satu pun centang. */
    belumMulai: number
    persenSel: number
}

/** Ringkasan checklist atas kolom yang sedang terlihat. */
export function ringkasChecklist(
    rows: PekerjaanChecklist[],
    kolomIds: number[],
): RingkasChecklist {
    if (rows.length === 0 || kolomIds.length === 0) {
        return { paket: rows.length, lengkap: 0, belumMulai: rows.length, persenSel: 0 }
    }
    let selTercentang = 0
    let lengkap = 0
    let belumMulai = 0
    for (const row of rows) {
        const tercentang = kolomIds.filter((id) => row.checklist[id]?.is_checked).length
        selTercentang += tercentang
        if (tercentang === kolomIds.length) lengkap += 1
        if (tercentang === 0) belumMulai += 1
    }
    return {
        paket: rows.length,
        lengkap,
        belumMulai,
        persenSel: (selTercentang / (rows.length * kolomIds.length)) * 100,
    }
}
