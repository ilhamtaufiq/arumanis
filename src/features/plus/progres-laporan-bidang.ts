import type { AksesBidang } from '@/lib/user-bidang'
import type { RekapPekerjaanItem } from '@/features/progress/lib/rekap-progress'
import { isCanceledRekapItem, summarizeGroupMoney } from '@/features/progress/lib/rekap-progress'
import type { MasaPemeliharaanRow } from '@/features/laporan/api/masa-pemeliharaan'

/**
 * Logika lingkup bidang + agregasi untuk halaman Progres, Laporan/Rekap,
 * dan SP2D & Keuangan di arumanis+ (paket B), dipisah murni agar bisa diuji.
 *
 * Kenyataan API klasik (endpoint yang sama dipakai halaman klasik):
 * - `GET /pekerjaan?bidang=<kode>&summary=1&per_page=-1` menyaring paket per
 *   bidang di server dan membawa estimasi fisik/keuangan + nilai SP2D
 *   kumulatif (`progress_estimasi_keuangan_nilai`) per paket. Ini sumber
 *   utama ketiga halaman: daftar paket yang bisa diinput progresnya, rekap
 *   laporan, dan rincian SP2D per paket semuanya baris yang sama.
 * - User terbatas multi-bidang tanpa filter aktif: ambil per kode bidangnya
 *   lalu gabungkan (dedupe id) — tidak pernah mengambil seluruh bidang.
 * - `GET /dashboard/stats` (realisasi per sub kegiatan, program, paket per
 *   sub kegiatan) tidak punya dimensi bidang dan di klasik hanya untuk
 *   admin/manager; di plus bagian itu tetap admin/manager + badge
 *   "Seluruh bidang" bila lingkup user bukan seluruh bidang.
 * - Ekspor checklist/post dari server juga tanpa parameter bidang: sama,
 *   admin/manager + badge jujur.
 * - Penegakan bidang server-side untuk endpoint klasik ini belum ada
 *   (follow-up backend); frontend tidak menampilkan/mengekspor baris di luar
 *   bidang user, tetapi API-nya sendiri masih bisa dipanggil langsung.
 */

/** Baris paket ringkas untuk halaman plus (superset baris rekap klasik). */
export type PaketRingkasPlus = RekapPekerjaanItem & {
    is_konsultan?: boolean
    /** Nilai rupiah kumulatif realisasi keuangan (bruto SP2D) per paket. */
    progress_estimasi_keuangan_nilai?: number | null
    deviasi_estimasi_keuangan?: number | null
}

/**
 * Kode bidang yang harus diambil untuk lingkup halaman:
 * - `null` = tanpa filter bidang (admin/API lama, gabungan seluruh bidang);
 * - `[kode]` = filter bidang aktif (siapa pun) / user satu bidang;
 * - `[...kode user]` = user terbatas multi-bidang tanpa filter aktif;
 * - `[]` = belum ditugaskan (halaman menampilkan gerbang, tidak mengambil data).
 */
export function kodeLingkupPaket(akses: AksesBidang, aktif: string | null): string[] | null {
    if (akses.mode === 'belum-ditugaskan') return []
    if (aktif) return [aktif]
    if (akses.mode === 'terbatas') return [...(akses.kodeDiizinkan ?? [])]
    return null
}

/** Gabungkan hasil ambil per bidang, dedupe per id paket (urutan pertama menang). */
export function gabungPaketBidang(daftarPerBidang: PaketRingkasPlus[][]): PaketRingkasPlus[] {
    const terlihat = new Set<number>()
    const hasil: PaketRingkasPlus[] = []
    for (const daftar of daftarPerBidang) {
        for (const paket of daftar) {
            if (terlihat.has(paket.id)) continue
            terlihat.add(paket.id)
            hasil.push(paket)
        }
    }
    return hasil
}

export type StatusPaketFilter = 'semua' | 'active' | 'canceled'

/** Saring baris paket: pencarian multi-field + status + fisik saja (non-konsultan). */
export function saringPaket(
    rows: PaketRingkasPlus[],
    opsi: { q?: string; status?: StatusPaketFilter; fisikSaja?: boolean },
): PaketRingkasPlus[] {
    const term = (opsi.q ?? '').trim().toLowerCase()
    return rows.filter((row) => {
        if (opsi.status === 'active' && isCanceledRekapItem(row)) return false
        if (opsi.status === 'canceled' && !isCanceledRekapItem(row)) return false
        if (opsi.fisikSaja && row.is_konsultan) return false
        if (!term) return true
        return [
            row.nama_paket,
            row.kecamatan?.nama_kecamatan,
            row.desa?.nama_desa,
            row.kegiatan?.nama_sub_kegiatan,
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(term)
    })
}

export type RingkasProgres = {
    /** Paket aktif (batal tidak dihitung, sama dengan rekap klasik). */
    aktif: number
    rataFisik: number
    /** Deviasi fisik estimasi < 0. */
    tertinggal: number
    selesai: number
    /** Fisik estimasi masih 0/kosong. */
    belumProgres: number
}

/** Ringkasan progres paket aktif — definisi sama dengan kartu rekap klasik. */
export function ringkasProgres(rows: PaketRingkasPlus[]): RingkasProgres {
    const aktif = rows.filter((p) => !isCanceledRekapItem(p))
    const fisik = aktif.map((p) => Number(p.progress_estimasi_fisik ?? 0))
    return {
        aktif: aktif.length,
        rataFisik: fisik.length ? fisik.reduce((a, b) => a + b, 0) / fisik.length : 0,
        tertinggal: aktif.filter((p) => Number(p.deviasi_estimasi_fisik ?? 0) < 0).length,
        selesai: aktif.filter((p) => Number(p.progress_estimasi_fisik ?? 0) >= 100).length,
        belumProgres: aktif.filter((p) => Number(p.progress_estimasi_fisik ?? 0) <= 0).length,
    }
}

export type StatusSerapan = 'tanpa-kontrak' | 'belum' | 'berjalan' | 'lunas'

/**
 * Status serapan SP2D satu paket terhadap nilai kontraknya.
 * Tanpa kontrak bernilai → 'tanpa-kontrak' (SP2D tidak dibandingkan ke pagu
 * di level paket; basis pagu hanya dipakai agregat sub kegiatan klasik).
 */
export function statusSerapanPaket(row: PaketRingkasPlus): StatusSerapan {
    const { totalKontrak, kontrakCount } = summarizeGroupMoney([row])
    if (kontrakCount === 0 || totalKontrak <= 0) return 'tanpa-kontrak'
    const sp2d = Number(row.progress_estimasi_keuangan_nilai ?? 0)
    if (sp2d <= 0) return 'belum'
    if (sp2d >= totalKontrak) return 'lunas'
    return 'berjalan'
}

export type RingkasKeuangan = {
    aktif: number
    totalPagu: number
    /** Nilai kontrak, kontrak konsolidasi bersama dihitung sekali. */
    totalKontrak: number
    /** Realisasi SP2D kumulatif (bruto) seluruh paket aktif dalam lingkup. */
    totalSp2d: number
    /** SP2D terhadap kontrak; null bila belum ada kontrak bernilai. */
    persenSerapan: number | null
    rataFisik: number
    /** Paket aktif yang % keuangannya melampaui % fisiknya. */
    keuanganMelebihiFisik: number
    belumSerapan: number
}

/** Agregat fisik vs keuangan paket aktif dalam lingkup bidang halaman. */
export function ringkasKeuangan(rows: PaketRingkasPlus[]): RingkasKeuangan {
    const aktif = rows.filter((p) => !isCanceledRekapItem(p))
    const { totalPagu, totalKontrak } = summarizeGroupMoney(aktif)
    const totalSp2d = aktif.reduce(
        (s, p) => s + Number(p.progress_estimasi_keuangan_nilai ?? 0),
        0,
    )
    const progres = ringkasProgres(rows)
    return {
        aktif: aktif.length,
        totalPagu,
        totalKontrak,
        totalSp2d,
        persenSerapan: totalKontrak > 0 ? (totalSp2d / totalKontrak) * 100 : null,
        rataFisik: progres.rataFisik,
        keuanganMelebihiFisik: aktif.filter(
            (p) =>
                Number(p.progress_estimasi_keuangan ?? 0) >
                Number(p.progress_estimasi_fisik ?? 0),
        ).length,
        belumSerapan: aktif.filter((p) => statusSerapanPaket(p) === 'belum').length,
    }
}

/**
 * Saring baris masa pemeliharaan ke paket dalam lingkup bidang.
 * Baris kontrak konsolidasi dipertahankan bila salah satu paketnya dalam
 * lingkup, dan daftar paketnya dipangkas ke yang dalam lingkup saja agar
 * nama paket bidang lain tidak ikut tampil/terekspor.
 * `idDalamLingkup = null` berarti tanpa saringan (seluruh bidang).
 */
export function saringMasaPemeliharaan(
    rows: MasaPemeliharaanRow[],
    idDalamLingkup: ReadonlySet<number> | null,
): MasaPemeliharaanRow[] {
    if (!idDalamLingkup) return rows
    return rows
        .map((row) => ({
            ...row,
            paket: row.paket.filter((p) => idDalamLingkup.has(p.pekerjaan_id)),
        }))
        .filter((row) => row.paket.length > 0)
}

/** Saring daftar belum-BASTP ke paket dalam lingkup (null = tanpa saringan). */
export function saringBelumBastp<T extends { pekerjaan_id: number }>(
    rows: T[],
    idDalamLingkup: ReadonlySet<number> | null,
): T[] {
    if (!idDalamLingkup) return rows
    return rows.filter((row) => idDalamLingkup.has(row.pekerjaan_id))
}

/** Potong daftar untuk halaman tampil (halaman di luar rentang dijepit). */
export function paginasiKlien<T>(rows: T[], halaman: number, perHalaman: number) {
    const totalHalaman = Math.max(1, Math.ceil(rows.length / perHalaman))
    const halamanTampil = Math.min(Math.max(1, halaman), totalHalaman)
    const dari = rows.length === 0 ? 0 : (halamanTampil - 1) * perHalaman + 1
    const sampai = Math.min(halamanTampil * perHalaman, rows.length)
    return {
        halamanTampil,
        totalHalaman,
        dari,
        sampai,
        tampil: rows.slice((halamanTampil - 1) * perHalaman, halamanTampil * perHalaman),
    }
}
