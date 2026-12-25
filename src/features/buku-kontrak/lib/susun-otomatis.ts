import type { Berkas } from '@/features/berkas/types'

/**
 * Susunan otomatis buku kontrak dari berkas kontrak dan anggotanya.
 *
 * Urutan kategori tetap: Cover, SPK, Nego, SPSE, Penawaran, Gambar, NPHD,
 * Suket Desa, Uji Kualitas. Pencocokan dua tahap agar tipe berkas
 * (`jenis_dokumen`) menang atas nama file:
 *
 * - Tahap A: `jenis_dokumen` persis salah satu jenis kategori.
 * - Tahap B: berkas yang belum terambil dicari dari kata yang terkandung di
 *   jenis atau nama file, dengan prioritas urutan kategori. Nama file sering
 *   berbeda-beda, terutama NPHD, Suket Desa, dan Uji Kualitas.
 *
 * SPSE dan Penawaran hanya dari tipe berkas (tahap A), sesuai aturan
 * "tipe berkas SPSE/Penawaran". Jadi berkas jenis SPSE bernama
 * "Berita Acara Negosiasi" tetap masuk SPSE, bukan Nego.
 *
 * Berkas hasil gabungan lama (jenis "Buku Kontrak") tidak ikut lagi.
 * Semua file dalam satu kategori ikut dan satu berkas hanya masuk satu
 * kategori. Berkas ganda (id sama, mis. mirror kontrak) diambil sekali.
 * Urutan dalam kategori: urutan pekerjaan anggota kontrak bila
 * diberikan, lalu id menaik (urutan masuk berkas).
 */

export type KunciKategori =
    | 'cover'
    | 'spk'
    | 'nego'
    | 'spse'
    | 'penawaran'
    | 'gambar'
    | 'nphd'
    | 'suket-desa'
    | 'uji-kualitas'

export type KategoriBukuKontrak = {
    kunci: KunciKategori
    label: string
    /** Jenis dokumen persis (tahap A), sudah ternormalisasi. */
    jenis: string[]
    /** Kata yang dicari terkandung di jenis/nama (tahap B), ternormalisasi. */
    mengandung: string[]
}

export const KATEGORI_BUKU_KONTRAK: KategoriBukuKontrak[] = [
    { kunci: 'cover', label: 'Cover', jenis: ['cover kontrak', 'cover'], mengandung: ['cover'] },
    { kunci: 'spk', label: 'SPK', jenis: ['spk'], mengandung: ['spk', 'surat perjanjian'] },
    { kunci: 'nego', label: 'Nego', jenis: ['nego', 'hasil negosiasi'], mengandung: ['nego'] },
    { kunci: 'spse', label: 'SPSE', jenis: ['spse'], mengandung: [] },
    { kunci: 'penawaran', label: 'Penawaran', jenis: ['penawaran'], mengandung: [] },
    { kunci: 'gambar', label: 'Gambar', jenis: ['gambar'], mengandung: ['gambar'] },
    { kunci: 'nphd', label: 'NPHD', jenis: [], mengandung: ['nphd', 'naskah perjanjian hibah'] },
    { kunci: 'suket-desa', label: 'Suket Desa', jenis: [], mengandung: ['suket', 'keterangan desa'] },
    { kunci: 'uji-kualitas', label: 'Uji Kualitas', jenis: [], mengandung: ['uji kualitas', 'uji mutu'] },
]

/** Jenis dokumen hasil gabungan fitur ini; tidak boleh ikut disusun lagi. */
const JENIS_BUKU_KONTRAK = 'buku kontrak'

export type HasilKategori = {
    kunci: KunciKategori
    label: string
    berkas: Berkas[]
    ada: boolean
}

export type SusunanOtomatis = {
    kategori: HasilKategori[]
    /** Jumlah kategori yang ada berkasnya. */
    lengkap: number
    totalKategori: number
    /** Label kategori yang tidak ada berkasnya, sesuai urutan. */
    tidakAda: string[]
}

/** Huruf kecil, tanda baca jadi spasi, spasi diringkas. */
export function normalisasiTeks(teks: string | null | undefined): string {
    return (teks ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')
}

/** Nama tampil berkas: nama asli saat upload, lalu nama file tersimpan. */
export function namaBerkas(berkas: Berkas): string {
    return berkas.original_name || berkas.file_name || `berkas_${berkas.id}`
}

/** Nama pekerjaan asal berkas, untuk label susunan gabungan kontrak. */
export function labelAsalBerkas(
    berkas: Berkas,
    anggota: { id: number; nama: string }[],
): string {
    const pemilik = anggota.find((a) => a.id === berkas.pekerjaan_id)
    if (pemilik) return pemilik.nama
    if (berkas.pekerjaan?.nama_paket) return berkas.pekerjaan.nama_paket
    if (berkas.dari_kontrak || berkas.kontrak_id) return 'berkas kontrak bersama'
    return `Pekerjaan #${berkas.pekerjaan_id}`
}

/**
 * Susun berkas ke sembilan kategori buku kontrak. `urutanPekerjaanIds`
 * adalah urutan anggota kontrak; berkas dari pekerjaan yang lebih
 * awal tampil lebih dulu dalam kategorinya.
 */
export function susunOtomatis(
    daftar: Berkas[],
    urutanPekerjaanIds: number[] = [],
): SusunanOtomatis {
    const unik = [...new Map(daftar.map((b) => [b.id, b])).values()]
    const layak = unik.filter((b) => normalisasiTeks(b.jenis_dokumen) !== JENIS_BUKU_KONTRAK)
    const urutanAnggota = (berkas: Berkas) => {
        const i = urutanPekerjaanIds.indexOf(berkas.pekerjaan_id)
        return i === -1 ? urutanPekerjaanIds.length : i
    }
    const terambil = new Map<number, KunciKategori>()

    // Tahap A: tipe berkas persis.
    for (const berkas of layak) {
        const jenis = normalisasiTeks(berkas.jenis_dokumen)
        const kategori = KATEGORI_BUKU_KONTRAK.find((k) => k.jenis.includes(jenis))
        if (kategori) terambil.set(berkas.id, kategori.kunci)
    }

    // Tahap B: mengandung kata, prioritas urutan kategori.
    for (const berkas of layak) {
        if (terambil.has(berkas.id)) continue
        const teks = normalisasiTeks(
            [berkas.jenis_dokumen, berkas.original_name, berkas.file_name].filter(Boolean).join(' '),
        )
        const kategori = KATEGORI_BUKU_KONTRAK.find((k) =>
            k.mengandung.some((kata) => teks.includes(kata)),
        )
        if (kategori) terambil.set(berkas.id, kategori.kunci)
    }

    const kategori = KATEGORI_BUKU_KONTRAK.map((k) => {
        const berkas = layak
            .filter((b) => terambil.get(b.id) === k.kunci)
            .sort((a, b) => urutanAnggota(a) - urutanAnggota(b) || a.id - b.id)
        return { kunci: k.kunci, label: k.label, berkas, ada: berkas.length > 0 }
    })

    return {
        kategori,
        lengkap: kategori.filter((k) => k.ada).length,
        totalKategori: kategori.length,
        tidakAda: kategori.filter((k) => !k.ada).map((k) => k.label),
    }
}
