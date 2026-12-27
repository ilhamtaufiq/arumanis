import type { SubKegiatanStat } from '../types'

export type UrutanRealisasi = 'perhatian' | 'serapan' | 'basis'

export interface Serapan {
    /** Persentase SP2D terhadap basis; null bila basis belum ada. */
    percent: number | null
    /** Basis pembanding: nilai kontrak bila ada, selain itu pagu. */
    basis: 'kontrak' | 'pagu' | null
    basisValue: number
}

export function hitungSerapan(item: SubKegiatanStat): Serapan {
    const paguRupiah = item.paguM * 1_000_000
    const basis: Serapan['basis'] = item.kontrakTotal > 0 ? 'kontrak' : paguRupiah > 0 ? 'pagu' : null
    const basisValue = basis === 'kontrak' ? item.kontrakTotal : paguRupiah
    if (basis === null) return { percent: null, basis, basisValue: 0 }
    return { percent: (item.sp2dTotal / basisValue) * 100, basis, basisValue }
}

/** Selisih progres fisik terhadap serapan SP2D (poin persen); null bila salah satu belum ada. */
export function selisihFisikSerapan(item: SubKegiatanStat, serapan: Serapan): number | null {
    if (!item.hasProgress || serapan.percent === null) return null
    return item.progress - serapan.percent
}

function desimalKoma(value: number): string {
    return value.toFixed(1).replace('.', ',')
}

/** Format rupiah ringkas Bahasa Indonesia khusus panel ini: Rp5,4 M, Rp714,8 jt. */
export function formatRupiahRingkas(value: number): string {
    const sign = value < 0 ? '-' : ''
    const abs = Math.abs(value)
    if (abs >= 1_000_000_000) return `${sign}Rp${desimalKoma(abs / 1_000_000_000)} M`
    if (abs >= 1_000_000) return `${sign}Rp${desimalKoma(abs / 1_000_000)} jt`
    if (abs >= 1_000) return `${sign}Rp${desimalKoma(abs / 1_000)} rb`
    return `${sign}Rp${abs.toLocaleString('id-ID')}`
}

/** Persentase satu desimal dengan koma: 75,2%. */
export function formatPersenId(value: number): string {
    return `${desimalKoma(value)}%`
}

export interface BadgeSelisih {
    tone: 'red' | 'amber' | 'green'
    label: string
}

/** Badge perbandingan fisik vs SP2D; null bila progres fisik atau basis belum tersedia. */
export function badgeSelisih(item: SubKegiatanStat, serapan: Serapan): BadgeSelisih | null {
    const gap = selisihFisikSerapan(item, serapan)
    if (gap === null) return null
    const poin = `${desimalKoma(Math.abs(gap))} poin`
    if (gap >= 10) return { tone: 'red', label: `Pembayaran tertinggal ${poin} dari fisik` }
    if (gap >= 3) return { tone: 'amber', label: `Fisik ${poin} di depan SP2D` }
    if (gap <= -3) return { tone: 'amber', label: `SP2D ${poin} di depan fisik` }
    return { tone: 'green', label: 'SP2D dan fisik sejalan' }
}

/** Chip kategori hanya bila akronimnya memang tertulis di nama sub kegiatan. */
export function chipSubKegiatan(name: string): 'SPAM' | 'SPALD' | null {
    if (/\bSPALD\b/i.test(name)) return 'SPALD'
    if (/\bSPAM\b/i.test(name)) return 'SPAM'
    return null
}

export interface RingkasanRealisasi {
    totalSp2d: number
    totalBasis: number
    /** Label basis ringkasan: kontrak, pagu, atau campuran keduanya. */
    basisLabel: 'kontrak' | 'pagu' | 'kontrak/pagu' | null
    /** Serapan keseluruhan dari item yang punya basis; null bila tidak ada basis. */
    serapanPercent: number | null
    /** Sisa basis belum terserap; negatif berarti SP2D melebihi basis. */
    sisa: number
    totalPaket: number
    totalBatal: number
    jumlahSubKegiatan: number
}

/**
 * Ringkasan panel dari item yang tampil. `totalBatal` dari respons stats dipakai bila
 * tersedia, agar paket batal di sub kegiatan tanpa paket berkontrak tetap terhitung;
 * tanpa itu, batal dijumlah dari item tampil.
 */
export function ringkasanRealisasi(items: SubKegiatanStat[], totalBatal?: number | null): RingkasanRealisasi {
    let totalSp2d = 0
    let sp2dBerbasis = 0
    let totalBasis = 0
    let totalPaket = 0
    let totalBatalItem = 0
    let adaKontrak = false
    let adaPagu = false

    for (const item of items) {
        const serapan = hitungSerapan(item)
        totalSp2d += item.sp2dTotal
        totalPaket += item.count
        totalBatalItem += item.batal
        if (serapan.basis !== null) {
            sp2dBerbasis += item.sp2dTotal
            totalBasis += serapan.basisValue
            if (serapan.basis === 'kontrak') adaKontrak = true
            else adaPagu = true
        }
    }

    return {
        totalSp2d,
        totalBasis,
        basisLabel: adaKontrak && adaPagu ? 'kontrak/pagu' : adaKontrak ? 'kontrak' : adaPagu ? 'pagu' : null,
        serapanPercent: totalBasis > 0 ? (sp2dBerbasis / totalBasis) * 100 : null,
        sisa: totalBasis - sp2dBerbasis,
        totalPaket,
        totalBatal: totalBatal ?? totalBatalItem,
        jumlahSubKegiatan: items.length,
    }
}

/** Urutkan salinan item; item tanpa data pembanding selalu di belakang. */
export function urutkanRealisasi(items: SubKegiatanStat[], urutan: UrutanRealisasi): SubKegiatanStat[] {
    const rows = items.map((item) => ({ item, serapan: hitungSerapan(item) }))
    rows.sort((a, b) => {
        if (urutan === 'basis') return b.serapan.basisValue - a.serapan.basisValue
        if (urutan === 'serapan') {
            if (a.serapan.percent === null && b.serapan.percent === null) return 0
            if (a.serapan.percent === null) return 1
            if (b.serapan.percent === null) return -1
            return a.serapan.percent - b.serapan.percent
        }
        const gapA = selisihFisikSerapan(a.item, a.serapan)
        const gapB = selisihFisikSerapan(b.item, b.serapan)
        if (gapA === null && gapB === null) return b.serapan.basisValue - a.serapan.basisValue
        if (gapA === null) return 1
        if (gapB === null) return -1
        return gapB - gapA
    })
    return rows.map((row) => row.item)
}
