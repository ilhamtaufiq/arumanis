import type { SipdRincianRow } from '@/features/sipd-renja/types'
import { normalisasiNama, type HasilLokasi } from '@/features/sipd-renja/lib/lokasi-wilayah'

export const KATEGORI_FISIK = 'Kegiatan Fisik'
export const KATEGORI_KONSULTAN = 'Kegiatan Konsultan'
export const KATEGORI_PENUNJANG = 'Penunjang'

export type KategoriRincian = typeof KATEGORI_FISIK | typeof KATEGORI_KONSULTAN | typeof KATEGORI_PENUNJANG
export type FilterKategori = 'semua' | 'fisik' | 'konsultan' | 'penunjang'
export type UrutRincian = 'urutan' | 'rekening' | 'total-desc' | 'total-asc' | 'desa' | 'uraian'

/** Warna badge per kategori, terbaca di mode terang dan gelap. */
export const KATEGORI_BADGE_CLASS: Record<KategoriRincian, string> = {
    [KATEGORI_FISIK]:
        'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
    [KATEGORI_KONSULTAN]:
        'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200',
    [KATEGORI_PENUNJANG]:
        'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
}

/** Segmen kode akun tanpa spasi: "5.1.02.02.08" -> ["5","1","02","02","08"]. */
function segmenKode(kodeAkun: string | null | undefined): string[] {
    return (kodeAkun ?? '')
        .replace(/\s+/g, '')
        .split('.')
        .filter(Boolean)
}

/** Cocok prefix per segmen, bukan substring: 5.2.03 tidak cocok dengan 5.2.030. */
function kodeBerawalan(segmen: string[], prefix: string): boolean {
    const target = prefix.split('.')
    return target.every((seg, i) => segmen[i] === seg)
}

const NAMA_BARANG_DISERAHKAN = new Set([
    'belanja barang untuk dijual diserahkan kepada masyarakat',
    'belanja barang untuk dijual diserahkan kepada pihak ketiga pihak lain',
    'belanja barang untuk dijual diserahkan kepada pihak ketiga',
])

/**
 * Belanja Barang untuk Dijual/Diserahkan, kedua variannya: kepada Masyarakat
 * (kode berakhiran 0039/00039) dan kepada Pihak Ketiga/Pihak Lain (0040/00040),
 * di bawah 5.1.02.01. Keduanya output utama kegiatan, jadi Fisik. Ini sengaja
 * terpisah dari adalahAkunLokasi: pengisian desa/kecamatan tetap hanya untuk
 * varian Masyarakat.
 */
function adalahBarangDiserahkan(segmen: string[], namaAkun: string | null | undefined): boolean {
    if (namaAkun && NAMA_BARANG_DISERAHKAN.has(normalisasiNama(namaAkun))) return true
    if (segmen.length < 6 || !kodeBerawalan(segmen, '5.1.02.01')) return false
    const ekor = segmen[segmen.length - 1].replace(/^0+(?=\d)/, '')
    return ekor === '39' || ekor === '40'
}

const KATA_SARANA = [
    'pompa',
    'panel',
    'genset',
    'generator',
    'reservoir',
    'tandon',
    'bronkaptering',
    'instalasi pengolahan',
    'sumur',
    'pemboran',
    'menara air',
    'bak penampung',
]

export type BarisKategori = {
    kode_akun?: string | null
    nama_akun?: string | null
    subs_bl_teks?: string | null
    ket_bl_teks?: string | null
    nama_standar_harga?: string | null
    spek?: string | null
}

/**
 * Klasifikasi baris rincian SIPD menjadi Fisik, Konsultan, atau Penunjang.
 *
 * Urutan cek: Konsultan dulu (jasa konsultansi konstruksi 5.1.02.02.08 dan
 * non konstruksi 5.1.02.02.09), lalu Fisik (modal gedung/bangunan 5.2.03,
 * modal jalan/jaringan/irigasi 5.2.04, pemeliharaan gedung/jaringan
 * 5.1.02.03.03/.04, belanja barang untuk dijual/diserahkan kepada masyarakat
 * maupun pihak ketiga/pihak lain, dan
 * modal peralatan/mesin 5.2.02 hanya bila nama akun/uraian menyebut sarana
 * terpasang seperti pompa/panel/reservoir/sumur pemboran). Sisanya Penunjang, termasuk modal tanah
 * 5.2.01, komputer/kendaraan kantor, ATK, makan minum, honor, sewa, dan
 * perjalanan dinas. Bila kode akun kosong, nama akun modal dipakai sebagai
 * cadangan.
 */
export function kategoriRincian(row: BarisKategori): KategoriRincian {
    const segmen = segmenKode(row.kode_akun)
    const namaAkun = (row.nama_akun ?? '').toLowerCase()

    if (
        kodeBerawalan(segmen, '5.1.02.02.08') ||
        kodeBerawalan(segmen, '5.1.02.02.09') ||
        namaAkun.includes('jasa konsultansi')
    ) {
        return KATEGORI_KONSULTAN
    }

    if (
        kodeBerawalan(segmen, '5.2.03') ||
        kodeBerawalan(segmen, '5.2.04') ||
        kodeBerawalan(segmen, '5.1.02.03.03') ||
        kodeBerawalan(segmen, '5.1.02.03.04') ||
        adalahBarangDiserahkan(segmen, row.nama_akun)
    ) {
        return KATEGORI_FISIK
    }

    if (kodeBerawalan(segmen, '5.2.02')) {
        // Nama sarana bisa hanya ada di nama akun (mis. Belanja Modal Sumur
        // Pemboran), nama standar harga, atau spek, bukan uraian.
        const uraian =
            `${namaAkun} ${row.subs_bl_teks ?? ''} ${row.ket_bl_teks ?? ''} ${row.nama_standar_harga ?? ''} ${row.spek ?? ''}`.toLowerCase()
        if (KATA_SARANA.some((kata) => uraian.includes(kata))) return KATEGORI_FISIK
        return KATEGORI_PENUNJANG
    }

    if (segmen.length === 0) {
        const namaModal = ['modal gedung', 'modal jaringan', 'modal bangunan', 'modal jalan', 'modal irigasi']
        if (namaModal.some((frasa) => namaAkun.includes(frasa))) return KATEGORI_FISIK
    }

    return KATEGORI_PENUNJANG
}

export type RingkasanKategori = {
    kategori: KategoriRincian
    total: number
    jumlahBaris: number
    /** Persentase terhadap total seluruh rincian; 0 bila total kosong. */
    persen: number
}

/** Breakdown nominal, jumlah baris, dan persentase per kategori dari seluruh rincian. */
export function ringkasKategori(rows: SipdRincianRow[]): RingkasanKategori[] {
    const urutan: KategoriRincian[] = [KATEGORI_FISIK, KATEGORI_KONSULTAN, KATEGORI_PENUNJANG]
    const peta = new Map<KategoriRincian, { total: number; jumlahBaris: number }>(
        urutan.map((k) => [k, { total: 0, jumlahBaris: 0 }]),
    )
    let totalSemua = 0
    for (const row of rows) {
        const nilai = Number(row.total_harga || 0) || 0
        const entri = peta.get(kategoriRincian(row))
        if (entri) {
            entri.total += nilai
            entri.jumlahBaris += 1
        }
        totalSemua += nilai
    }
    return urutan.map((kategori) => {
        const entri = peta.get(kategori) ?? { total: 0, jumlahBaris: 0 }
        return {
            kategori,
            total: entri.total,
            jumlahBaris: entri.jumlahBaris,
            persen: totalSemua > 0 ? (entri.total / totalSemua) * 100 : 0,
        }
    })
}

/** Kode gabungan tanpa label: "1.03.03.2.01.0028.5.1.02.04.001.00001". Bagian yang kosong dilewati. */
export function formatKodeRekening(kodeRincian: string | null | undefined, kodeAkun: string | null | undefined): string {
    return [kodeRincian, kodeAkun]
        .map((k) => (k ?? '').trim())
        .filter(Boolean)
        .join('.')
}

const angka = (v: unknown) => Number(v ?? 0) || 0

const FILTER_KE_KATEGORI: Record<Exclude<FilterKategori, 'semua'>, KategoriRincian> = {
    fisik: KATEGORI_FISIK,
    konsultan: KATEGORI_KONSULTAN,
    penunjang: KATEGORI_PENUNJANG,
}

/**
 * Filter kategori lalu urutkan. Urutan asli dipertahankan bila urut = 'urutan'.
 * Sort desa: baris tanpa desa diletakkan paling akhir.
 */
export function terapkanFilterUrut(
    rows: SipdRincianRow[],
    lokasi: Map<number, HasilLokasi>,
    opsi: { kategori: FilterKategori; urut: UrutRincian },
): SipdRincianRow[] {
    const terfilter = rows.filter((row) => {
        if (opsi.kategori === 'semua') return true
        return kategoriRincian(row) === FILTER_KE_KATEGORI[opsi.kategori]
    })
    if (opsi.urut === 'urutan') return terfilter

    const hasil = [...terfilter]
    const teks = (v: unknown) => String(v ?? '')
    const desaOf = (row: SipdRincianRow) => lokasi.get(Number(row.id_rinci_sub_bl))?.desa ?? ''
    hasil.sort((a, b) => {
        switch (opsi.urut) {
            case 'rekening':
                return teks(a.kode_akun).localeCompare(teks(b.kode_akun), 'id')
            case 'total-desc':
                return angka(b.total_harga) - angka(a.total_harga)
            case 'total-asc':
                return angka(a.total_harga) - angka(b.total_harga)
            case 'desa': {
                const da = desaOf(a)
                const db = desaOf(b)
                if (!da && db) return 1
                if (da && !db) return -1
                return da.localeCompare(db, 'id')
            }
            case 'uraian':
                return teks(a.subs_bl_teks).localeCompare(teks(b.subs_bl_teks), 'id')
            default:
                return 0
        }
    })
    return hasil
}
