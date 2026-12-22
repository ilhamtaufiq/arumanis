import type {
    SipdPenunjangRealisasi,
    SipdPenunjangRingkasan,
    SipdRenjaItem,
    SipdRincianRow,
} from '@/features/sipd-renja/types'
import { kategoriRincian, KATEGORI_PENUNJANG } from '@/features/sipd-renja/lib/rincian-view'

/** Kunci agregat satu baris rincian lintas sub kegiatan. */
export function kunciRealisasi(idSubBl: number, idRinciSubBl: number): string {
    return `${idSubBl}:${idRinciSubBl}`
}

export type AgregatRealisasi = {
    total: number
    jumlahEntri: number
    tanggalTerakhir: string | null
}

const AGREGAT_KOSONG: AgregatRealisasi = { total: 0, jumlahEntri: 0, tanggalTerakhir: null }

/** Agregat per baris dari daftar entri satu sub kegiatan. */
export function agregasiEntriRealisasi(
    entri: SipdPenunjangRealisasi[],
): Map<string, AgregatRealisasi> {
    const peta = new Map<string, AgregatRealisasi>()
    for (const e of entri) {
        const kunci = kunciRealisasi(e.id_sub_bl, e.id_rinci_sub_bl)
        const ada = peta.get(kunci) ?? { ...AGREGAT_KOSONG }
        ada.total += Number(e.nominal || 0) || 0
        ada.jumlahEntri += 1
        if (!ada.tanggalTerakhir || e.tanggal > ada.tanggalTerakhir) {
            ada.tanggalTerakhir = e.tanggal
        }
        peta.set(kunci, ada)
    }
    return peta
}

/** Agregat per baris dari endpoint ringkasan lintas sub kegiatan. */
export function agregasiRingkasanRealisasi(
    ringkasan: SipdPenunjangRingkasan[],
): Map<string, AgregatRealisasi> {
    const peta = new Map<string, AgregatRealisasi>()
    for (const r of ringkasan) {
        peta.set(kunciRealisasi(r.id_sub_bl, r.id_rinci_sub_bl), {
            total: Number(r.total_nominal || 0) || 0,
            jumlahEntri: Number(r.jumlah_entri || 0) || 0,
            tanggalTerakhir: r.tanggal_terakhir,
        })
    }
    return peta
}

export type StatusRealisasi = 'belum' | 'sebagian' | 'tuntas'

export const LABEL_STATUS_REALISASI: Record<StatusRealisasi, string> = {
    belum: 'Belum terealisasi',
    sebagian: 'Sebagian',
    tuntas: 'Tuntas',
}

/**
 * Status realisasi terhadap pagu rincian saat ini. Realisasi boleh melewati
 * pagu (perubahan anggaran): >=100% tetap "Tuntas", ditandai terpisah di UI.
 */
export function statusRealisasi(pagu: number, totalRealisasi: number): StatusRealisasi {
    if (totalRealisasi <= 0) return 'belum'
    if (pagu > 0 && totalRealisasi < pagu) return 'sebagian'
    return 'tuntas'
}

/** Persentase realisasi terhadap pagu; null bila pagu kosong/nol. */
export function persenRealisasi(pagu: number, totalRealisasi: number): number | null {
    if (!(pagu > 0)) return null
    return (totalRealisasi / pagu) * 100
}

export type RingkasanPenunjang = {
    pagu: number
    realisasi: number
    sisa: number
    persen: number | null
    jumlahItem: number
}

/**
 * Ringkasan penunjang satu sub kegiatan dari baris yang saat ini
 * terklasifikasi Penunjang. Entri yatim (rincian hilang/berubah kategori)
 * tidak ikut dihitung agar angka cocok dengan baris yang tampil.
 */
export function ringkasPenunjangSubKegiatan(
    idSubBl: number,
    rows: SipdRincianRow[],
    agregat: Map<string, AgregatRealisasi>,
): RingkasanPenunjang {
    let pagu = 0
    let realisasi = 0
    let jumlahItem = 0
    for (const row of rows) {
        if (kategoriRincian(row) !== KATEGORI_PENUNJANG) continue
        jumlahItem += 1
        pagu += Number(row.total_harga || 0) || 0
        realisasi += agregat.get(kunciRealisasi(idSubBl, Number(row.id_rinci_sub_bl)))?.total ?? 0
    }
    return {
        pagu,
        realisasi,
        sisa: pagu - realisasi,
        persen: persenRealisasi(pagu, realisasi),
        jumlahItem,
    }
}

/** Satu item menu Penunjang: baris rincian Penunjang + sub kegiatan induknya. */
export type ItemPenunjang = {
    idSubBl: number
    idRinciSubBl: number
    kodeSubGiat: string | null
    namaSubGiat: string | null
    row: SipdRincianRow
    pagu: number
    realisasi: number
    sisa: number
    persen: number | null
    status: StatusRealisasi
    jumlahEntri: number
    tanggalTerakhir: string | null
}

/**
 * Daftar penunjang lintas sub kegiatan dari rincian yang berhasil dimuat.
 * Entri ringkasan yatim tidak menghasilkan item (tidak ada baris aktifnya).
 */
export function buatDaftarPenunjang(
    perSubKegiatan: { item: SipdRenjaItem; rows: SipdRincianRow[] }[],
    agregat: Map<string, AgregatRealisasi>,
): ItemPenunjang[] {
    const daftar: ItemPenunjang[] = []
    for (const { item, rows } of perSubKegiatan) {
        for (const row of rows) {
            if (kategoriRincian(row) !== KATEGORI_PENUNJANG) continue
            const idRinciSubBl = Number(row.id_rinci_sub_bl)
            const agg = agregat.get(kunciRealisasi(item.id_sub_bl, idRinciSubBl))
            const pagu = Number(row.total_harga || 0) || 0
            const realisasi = agg?.total ?? 0
            daftar.push({
                idSubBl: item.id_sub_bl,
                idRinciSubBl,
                kodeSubGiat: item.kode_sub_giat,
                namaSubGiat: item.nama_sub_giat,
                row,
                pagu,
                realisasi,
                sisa: pagu - realisasi,
                persen: persenRealisasi(pagu, realisasi),
                status: statusRealisasi(pagu, realisasi),
                jumlahEntri: agg?.jumlahEntri ?? 0,
                tanggalTerakhir: agg?.tanggalTerakhir ?? null,
            })
        }
    }
    return daftar
}

export type UrutPenunjang = 'pagu-desc' | 'sisa-desc' | 'persen-asc' | 'persen-desc' | 'uraian'

/** Filter pencarian/sub kegiatan/status lalu urutkan daftar penunjang. */
export function saringUrutPenunjang(
    daftar: ItemPenunjang[],
    opsi: {
        cari?: string
        idSubBl?: number | null
        status?: StatusRealisasi | 'semua'
        urut?: UrutPenunjang
    },
): ItemPenunjang[] {
    const needle = (opsi.cari ?? '').trim().toLowerCase()
    const hasil = daftar.filter((item) => {
        if (opsi.idSubBl && item.idSubBl !== opsi.idSubBl) return false
        if (opsi.status && opsi.status !== 'semua' && item.status !== opsi.status) return false
        if (!needle) return true
        const haystack = [
            item.row.subs_bl_teks,
            item.row.ket_bl_teks,
            item.row.kode_akun,
            item.row.nama_akun,
            item.row.nama_standar_harga,
            item.kodeSubGiat,
            item.namaSubGiat,
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
        return haystack.includes(needle)
    })
    const persen = (item: ItemPenunjang) => item.persen ?? -1
    switch (opsi.urut ?? 'pagu-desc') {
        case 'sisa-desc':
            hasil.sort((a, b) => b.sisa - a.sisa)
            break
        case 'persen-asc':
            hasil.sort((a, b) => persen(a) - persen(b))
            break
        case 'persen-desc':
            hasil.sort((a, b) => persen(b) - persen(a))
            break
        case 'uraian':
            hasil.sort((a, b) =>
                String(a.row.subs_bl_teks ?? '').localeCompare(String(b.row.subs_bl_teks ?? ''), 'id'),
            )
            break
        default:
            hasil.sort((a, b) => b.pagu - a.pagu)
    }
    return hasil
}

/** Ringkasan atas menu Penunjang dari daftar item aktif. */
export function ringkasDaftarPenunjang(daftar: ItemPenunjang[]): RingkasanPenunjang {
    const pagu = daftar.reduce((sum, item) => sum + item.pagu, 0)
    const realisasi = daftar.reduce((sum, item) => sum + item.realisasi, 0)
    return {
        pagu,
        realisasi,
        sisa: pagu - realisasi,
        persen: persenRealisasi(pagu, realisasi),
        jumlahItem: daftar.length,
    }
}

/** Format persentase satu desimal ala id-ID; null menjadi tanda pisah. */
export function formatPersen(persen: number | null): string {
    if (persen === null || !Number.isFinite(persen)) return '—'
    return `${persen.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
}
