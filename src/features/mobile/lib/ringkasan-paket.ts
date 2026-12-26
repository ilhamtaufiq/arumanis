/**
 * Hitungan ringkasan paket untuk Beranda dan Progres Fisik /m.
 * Murni dari data pekerjaan yang sudah dimuat (endpoint existing);
 * tidak ada angka contoh di sini.
 */

export type StatusPaket = 'selesai' | 'sesuai' | 'tertinggal'

export interface PaketRingkas {
    /** Realisasi fisik persen. */
    fisik: number
    /** Deviasi fisik terhadap rencana (poin persen, negatif = tertinggal). */
    deviasi: number
    /** Serapan keuangan persen. */
    keuangan: number
    /** Pagu paket (rupiah), bila ada. */
    pagu?: number | null
    /** Nilai serapan keuangan (rupiah), bila endpoint menyediakannya. */
    keuanganNilai?: number | null
}

/**
 * Status satu paket, saling lepas: selesai (fisik 100%) menang atas
 * deviasi, lalu tertinggal bila deviasi negatif, selain itu sesuai target.
 */
export function statusPaket(p: Pick<PaketRingkas, 'fisik' | 'deviasi'>): StatusPaket {
    if (p.fisik >= 100) return 'selesai'
    if (p.deviasi < 0) return 'tertinggal'
    return 'sesuai'
}

export interface RingkasanPaket {
    total: number
    selesai: number
    sesuai: number
    tertinggal: number
    /** Rata-rata realisasi fisik (persen). */
    rataFisik: number
    /** Rata-rata rencana saat ini (fisik - deviasi). */
    rataRencana: number
    /** Rata-rata deviasi fisik (poin persen). */
    deviasiRata: number
    /** Rata-rata serapan keuangan (persen, tak tertimbang). */
    rataKeuangan: number
    /** Jumlah pagu paket yang dimuat (rupiah). */
    paguDimuat: number
    /** Jumlah nilai serapan paket yang dimuat (rupiah). */
    terserapDimuat: number
    /**
     * Serapan keuangan persen tertimbang pagu bila pagu tersedia,
     * selain itu rata-rata persen keuangan.
     */
    serapanPersen: number
    /** Selisih rata-rata fisik terhadap serapan keuangan (poin). */
    selisihFisikKeuangan: number
}

const rata = (nilai: number[]) => (nilai.length ? nilai.reduce((a, b) => a + b, 0) / nilai.length : 0)

export function hitungRingkasanPaket(paket: PaketRingkas[]): RingkasanPaket {
    const status = paket.map(statusPaket)
    const rataFisik = rata(paket.map((p) => p.fisik))
    const rataRencana = rata(paket.map((p) => p.fisik - p.deviasi))
    const rataKeuangan = rata(paket.map((p) => p.keuangan))
    const paguDimuat = paket.reduce((a, p) => a + (p.pagu ?? 0), 0)
    // Nilai serapan: pakai nilai rupiah dari endpoint bila ada, selain
    // itu turunkan dari persen keuangan x pagu paket yang sama.
    const terserapDimuat = paket.reduce(
        (a, p) => a + (p.keuanganNilai ?? ((p.pagu ?? 0) * p.keuangan) / 100),
        0,
    )
    const serapanPersen = paguDimuat > 0 ? (terserapDimuat / paguDimuat) * 100 : rataKeuangan
    return {
        total: paket.length,
        selesai: status.filter((s) => s === 'selesai').length,
        sesuai: status.filter((s) => s === 'sesuai').length,
        tertinggal: status.filter((s) => s === 'tertinggal').length,
        rataFisik,
        rataRencana,
        deviasiRata: rataFisik - rataRencana,
        rataKeuangan,
        paguDimuat,
        terserapDimuat,
        serapanPersen,
        selisihFisikKeuangan: rataFisik - serapanPersen,
    }
}
