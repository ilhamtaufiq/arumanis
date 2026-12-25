import api from '@/lib/api-client'

/**
 * Kontrak untuk tabel buku kontrak: semua kontrak yang punya minimal
 * satu pekerjaan anggota (termasuk satu pekerjaan), beserta jumlah
 * berkas SPK-nya, kelengkapan sembilan kategori buku kontrak, dan
 * status buku kontrak shared yang sudah tersimpan. Berkas SPK dan
 * kelengkapan dihitung server dari berkas shared kontrak maupun berkas
 * pekerjaan anggotanya. Buku kontrak disusun dari berkas kontrak +
 * semua anggota dan disimpan shared satu file untuk kontrak ini,
 * bukan per paket pekerjaan.
 */
export type PekerjaanAnggota = {
    id: number
    nama_paket: string | null
    kode_rekening: string | null
}

/** Satu kategori kelengkapan buku kontrak, urutan Cover sampai Uji Kualitas. */
export type KategoriKelengkapan = {
    /** Kunci kategori server: cover, spk, nego, spse, penawaran, gambar, nphd, suket_desa, uji_kualitas. */
    kunci: string
    label: string
    /** Jumlah berkas kategori ini di agregat kontrak + anggota. */
    jumlah: number
    ada: boolean
}

export type KelengkapanBukuKontrak = {
    /** Jumlah kategori yang ada berkasnya. */
    skor: number
    total: number
    kategori: KategoriKelengkapan[]
}

/**
 * Buku kontrak shared yang sudah tersimpan untuk kontrak ini. Hanya
 * berkas shared (kontrak_id terisi) yang dihitung; buku kontrak lama
 * per pekerjaan tidak dianggap ada. Belum ada berarti `ada` false dan
 * field lain null.
 */
export type StatusBukuKontrak = {
    ada: boolean
    berkas_id: number | null
    tanggal: string | null
    ukuran_byte: number | null
}

export type KontrakBukuKontrak = {
    id: number
    kode_paket: string | null
    kode_rup: string | null
    /** Nomor SPK kontrak, bila sudah tercatat. */
    spk: string | null
    tgl_spk: string | null
    penyedia_nama: string | null
    jumlah_paket: number
    jumlah_berkas_spk: number
    ada_berkas_spk: boolean
    pekerjaans: PekerjaanAnggota[]
    kelengkapan: KelengkapanBukuKontrak
    buku_kontrak: StatusBukuKontrak
}

/**
 * Satu halaman daftar kontrak buku kontrak dari apiamis. `total`
 * adalah total kontrak yang cocok dengan filter pada semua halaman;
 * `total_pages` jumlah halamannya pada `per_page` baris per halaman.
 */
export type DaftarKontrakBukuKontrak = {
    data: KontrakBukuKontrak[]
    total: number
    page: number
    per_page: number
    total_pages: number
}

/**
 * Bentuk mentah respons server sebelum dinormalisasi. Paginasi bisa
 * datang di tingkat atas (`total`/`page`/`per_page`/`total_pages`)
 * atau di dalam `meta` seperti respons lama (`meta.total`/`meta.limit`),
 * jadi keduanya diterima dan diseragamkan di sini.
 */
type DaftarKontrakMentah = {
    data: KontrakBukuKontrak[]
    total?: number
    page?: number
    per_page?: number
    total_pages?: number
    meta?: {
        total?: number
        limit?: number
        page?: number
        per_page?: number
        total_pages?: number
    }
}

export type ParamsKontrakBukuKontrak = {
    tahun: string
    search?: string
    /** Default true: hanya kontrak yang sudah ada berkas SPK. */
    hanyaSpk?: boolean
    /** Hanya kontrak kumplit sembilan kategori. Default false. */
    hanyaKumplit?: boolean
    /** Hanya kontrak yang belum ada buku kontrak shared-nya. Default false. */
    hanyaBelumBuku?: boolean
    /** Halaman yang diminta, mulai 1. Default 1. */
    page?: number
    /** Baris per halaman, maks 100 di server. Default 20. */
    perPage?: number
}

/** Seragamkan respons daftar kontrak menjadi bentuk paginasi di atas. */
export function normalisasiDaftarKontrak(
    mentah: DaftarKontrakMentah,
    params: ParamsKontrakBukuKontrak,
): DaftarKontrakBukuKontrak {
    const data = mentah.data ?? []
    const perPage =
        mentah.per_page ?? mentah.meta?.per_page ?? mentah.meta?.limit ?? params.perPage ?? 20
    const total = mentah.total ?? mentah.meta?.total ?? data.length
    const page = mentah.page ?? mentah.meta?.page ?? params.page ?? 1
    const totalPages =
        mentah.total_pages ??
        mentah.meta?.total_pages ??
        (total > 0 && perPage > 0 ? Math.ceil(total / perPage) : 0)
    return { data, total, page, per_page: perPage, total_pages: totalPages }
}

/** Ambil satu halaman daftar kontrak buku kontrak dari apiamis (admin, sama seperti endpoint buku kontrak lain). */
export async function getKontrakBukuKontrak(
    params: ParamsKontrakBukuKontrak,
): Promise<DaftarKontrakBukuKontrak> {
    const mentah = await api.get<DaftarKontrakMentah>('/buku-kontrak/kontrak', {
        params: {
            tahun: params.tahun,
            search: params.search || undefined,
            hanya_spk: params.hanyaSpk === false ? 0 : 1,
            // Filter baru hanya dikirim saat aktif, digabung server
            // dengan pencarian dan ceklis SPK.
            hanya_kumplit: params.hanyaKumplit ? 1 : undefined,
            hanya_belum_buku: params.hanyaBelumBuku ? 1 : undefined,
            page: params.page ?? 1,
            per_page: params.perPage ?? 20,
        },
    })
    return normalisasiDaftarKontrak(mentah, params)
}

/** Judul satu kontrak: nomor SPK, lalu kode paket/RUP, lalu id. */
export function judulKontrak(kontrak: KontrakBukuKontrak): string {
    const spk = kontrak.spk?.trim()
    if (spk) return `SPK ${spk}`
    const kode = kontrak.kode_paket?.trim() || kontrak.kode_rup?.trim()
    if (kode) return `Kode paket ${kode}`
    return `Kontrak #${kontrak.id}`
}

/** Keterangan badge berkas SPK dari jumlahnya. */
export function labelJumlahBerkasSpk(jumlah: number): string {
    return jumlah > 0 ? `Ada SPK · ${jumlah} berkas` : 'Belum ada SPK'
}

export function labelBerkasSpk(kontrak: KontrakBukuKontrak): string {
    return labelJumlahBerkasSpk(kontrak.ada_berkas_spk ? kontrak.jumlah_berkas_spk : 0)
}

/** Nama tampil pekerjaan anggota; paket tanpa nama tetap ditampilkan. */
export function namaPekerjaanAnggota(pekerjaan: PekerjaanAnggota): string {
    return pekerjaan.nama_paket?.trim() || `Pekerjaan #${pekerjaan.id}`
}

/**
 * Nama anggota ringkas untuk kolom tabel: nama pertama sampai batas,
 * sisanya disebut jumlahnya. Nama lengkap tetap ada di susunan detail
 * saat baris diklik.
 */
export function ringkasanAnggota(kontrak: KontrakBukuKontrak, maks = 2): string {
    const nama = kontrak.pekerjaans.map(namaPekerjaanAnggota)
    if (nama.length <= maks) return nama.join('; ')
    return `${nama.slice(0, maks).join('; ')}; +${nama.length - maks} paket lainnya`
}

/**
 * Skor kelengkapan untuk ditampilkan, mis. 7 dari 9. Dihitung ulang
 * dari kategori bila server belum mengirim skor/total (apiamis lama),
 * supaya tabel tidak kosong saat urutan deploy terbalik.
 */
export function skorKelengkapan(kontrak: KontrakBukuKontrak): { skor: number; total: number } {
    const kategori = kontrak.kelengkapan?.kategori ?? []
    return {
        skor: kontrak.kelengkapan?.skor ?? kategori.filter((k) => k.ada).length,
        total: kontrak.kelengkapan?.total ?? (kategori.length || 9),
    }
}

/** Label kategori yang belum ada berkasnya, sesuai urutan kategori. */
export function kategoriBelumAda(kontrak: KontrakBukuKontrak): string[] {
    return (kontrak.kelengkapan?.kategori ?? []).filter((k) => !k.ada).map((k) => k.label)
}

/**
 * Tanggal buku kontrak tersimpan untuk ditampilkan, mis. `25 Des 2026`.
 * Bagian tanggal diambil apa adanya dari server (tanpa geser zona
 * waktu); format yang tidak dikenal ditampilkan apa adanya.
 */
export function formatTanggalBukuKontrak(tanggal: string | null | undefined): string | null {
    if (!tanggal) return null
    const cocok = tanggal.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (!cocok) return tanggal
    const d = new Date(Date.UTC(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3])))
    if (Number.isNaN(d.getTime())) return tanggal
    return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    })
}

/**
 * Nama file hasil buku kontrak mengikuti kontraknya: kontrak satu paket
 * memakai nama paketnya, kontrak banyak paket memakai nomor SPK atau
 * kode paketnya. Karakter yang tidak aman untuk nama file diganti `-`.
 */
export function namaFileBukuKontrak(kontrak: KontrakBukuKontrak): string {
    const basis =
        kontrak.pekerjaans.length === 1
            ? namaPekerjaanAnggota(kontrak.pekerjaans[0])
            : judulKontrak(kontrak)
    const bersih = basis.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim()
    return `Buku Kontrak - ${bersih}.pdf`
}
