/**
 * Normalisasi field SPK hasil ekstraksi menjadi search params prefill
 * form kontrak (/kontrak/new?spk=…&tgl_spk=…&nilai_kontrak=…), dan
 * pembacaan params itu di sisi form. Modul murni tanpa impor berat
 * supaya KontrakForm bisa mengimpornya tanpa menarik parser nego/pdfjs.
 *
 * Prefill hanya nilai awal: pengguna tetap meninjau dan melengkapi form
 * (pekerjaan, penyedia, tanggal lain) sebelum menyimpan.
 */

import { parseIndonesianNumber } from '@/features/rab-analyzer/lib/parse-indonesian-number'

const NAMA_BULAN: Record<string, number> = {
    januari: 1, jan: 1,
    februari: 2, feb: 2,
    maret: 3, mar: 3,
    april: 4, apr: 4,
    mei: 5,
    juni: 6, jun: 6,
    juli: 7, jul: 7,
    agustus: 8, agu: 8, ags: 8,
    september: 9, sep: 9, sept: 9,
    oktober: 10, okt: 10,
    november: 11, nov: 11,
    desember: 12, des: 12,
}

function keIso(tahun: number, bulan: number, hari: number): string | null {
    if (bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return null
    // Round-trip UTC menolak tanggal mustahil (31 Februari, 29 Feb non-kabisat).
    const d = new Date(Date.UTC(tahun, bulan - 1, hari))
    if (d.getUTCFullYear() !== tahun || d.getUTCMonth() !== bulan - 1 || d.getUTCDate() !== hari) {
        return null
    }
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${tahun}-${pad(bulan)}-${pad(hari)}`
}

/**
 * Normalisasi tanggal tertulis menjadi YYYY-MM-DD.
 * Menerima "2026-12-12", "12-12-2026", "12/12/2026", "12.12.2026",
 * "12 Desember 2026", "12 Des 2026", dengan awalan hari opsional
 * ("Senin, 12 Desember 2026"). Format lain / tanggal mustahil → null,
 * supaya form tidak terisi tanggal tebakan.
 */
export function parseTanggalKeIso(teks: string | null | undefined): string | null {
    if (!teks) return null
    const bersih = teks.trim().replace(/^[A-Za-z]+,\s*/, '')
    if (!bersih) return null

    let m = bersih.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
    if (m) return keIso(Number(m[1]), Number(m[2]), Number(m[3]))

    m = bersih.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
    if (m) return keIso(Number(m[3]), Number(m[2]), Number(m[1]))

    m = bersih.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s-]+(\d{4})$/)
    if (m) {
        const bulan = NAMA_BULAN[m[2].toLowerCase()]
        return bulan ? keIso(Number(m[3]), bulan, Number(m[1])) : null
    }

    return null
}

/**
 * Parse nilai Rupiah tertulis menjadi angka.
 * Menerima "Rp150.000.000,00", "Rp 150.000.000,-", "150.000.000", "150000000".
 * Menolak teks yang mengandung kata ("150 juta") dan format ribuan koma
 * gaya US ("150,000,000") — lebih baik kosong daripada salah tafsir 1000×.
 */
export function parseNilaiRupiah(teks: string | null | undefined): number | null {
    if (!teks) return null
    const bersih = teks
        .trim()
        .replace(/^rp\.?\s*/i, '')
        .replace(/[.,]-$/, '')
        .replace(/\s+/g, '')
    if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(bersih)) return null
    const nilai = parseIndonesianNumber(bersih)
    return nilai > 0 ? nilai : null
}

export type PrefillKontrak = {
    spk?: string
    tgl_spk?: string
    nilai_kontrak?: string
}

/**
 * Susun search params prefill dari field SPK hasil ekstraksi VLM.
 * Hanya field yang terbaca dan ternormalisasi yang disertakan.
 */
export function buatPrefillKontrak(
    fields: Record<string, string | null> | null | undefined,
): PrefillKontrak {
    const prefill: PrefillKontrak = {}
    if (!fields) return prefill

    const nomorSpk = fields.nomor_spk?.trim()
    if (nomorSpk) prefill.spk = nomorSpk

    const tglSpk = parseTanggalKeIso(fields.tanggal_spk)
    if (tglSpk) prefill.tgl_spk = tglSpk

    const nilai = parseNilaiRupiah(fields.nilai_kontrak)
    if (nilai !== null) prefill.nilai_kontrak = String(Math.round(nilai))

    return prefill
}

/**
 * Baca prefill dari search params di sisi form kontrak.
 * Nilai divalidasi ulang (tanggal harus YYYY-MM-DD nyata, nilai angka > 0)
 * karena params bisa diubah manual di URL.
 */
export function bacaPrefillKontrak(
    searchParams: Record<string, unknown>,
): { spk?: string; tgl_spk?: string; nilai_kontrak?: number } {
    const hasil: { spk?: string; tgl_spk?: string; nilai_kontrak?: number } = {}

    if (typeof searchParams.spk === 'string' && searchParams.spk.trim()) {
        hasil.spk = searchParams.spk.trim()
    }
    if (typeof searchParams.tgl_spk === 'string') {
        // parseTanggalKeIso menerima format lain juga; di sini hanya ISO
        // yang ditulis buatPrefillKontrak, format lain tetap dinormalisasi.
        const iso = parseTanggalKeIso(searchParams.tgl_spk)
        if (iso) hasil.tgl_spk = iso
    }
    const nilaiMentah = searchParams.nilai_kontrak
    const nilai = typeof nilaiMentah === 'number'
        ? nilaiMentah
        : typeof nilaiMentah === 'string'
            ? Number(nilaiMentah)
            : NaN
    if (Number.isFinite(nilai) && nilai > 0) hasil.nilai_kontrak = nilai

    return hasil
}
