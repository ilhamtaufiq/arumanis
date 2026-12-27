import type { OutputRekapBaris, OutputRekapItem, OutputSummaryResponse } from '../api/output'

/**
 * Olahan murni respons `GET /output/summary` untuk halaman Output.
 *
 * Ringkasan membawa rekap per komponen+satuan beserta baris-barisnya
 * (pekerjaan_id + nama_paket). Dari situ halaman bisa menghitung jumlah
 * output per paket dan daftar paket pemilik satu komponen untuk seluruh
 * tahun anggaran, tanpa endpoint baru. Label komponen ditampilkan apa
 * adanya dari API (mis. "Sambungan Rumah" bisa dilabeli ulang per sub
 * bidang oleh backend).
 */

export interface RekapKomponen {
    /** Kunci unik komponen+satuan untuk filter/klik. */
    kunci: string
    komponen: string
    satuan: string
    totalVolume: number
    jumlahPekerjaan: number
    /** Jumlah baris output komponen ini (bukan volume: satuan bisa beda). */
    jumlahBaris: number
    baris: OutputRekapBaris[]
}

export function kunciRekap(komponen: string, satuan: string): string {
    return `${komponen}\u0000${satuan}`
}

/** Baris rekap dari field `pekerjaan`, atau alias `items` bila itu yang dikirim. */
export function barisRekap(item: OutputRekapItem): OutputRekapBaris[] {
    if (Array.isArray(item.pekerjaan) && item.pekerjaan.length > 0) return item.pekerjaan
    if (Array.isArray(item.items)) return item.items
    return Array.isArray(item.pekerjaan) ? item.pekerjaan : []
}

/** Rekap terurut dari baris output terbanyak; seri diurutkan volume lalu nama. */
export function rekapTerurut(summary?: OutputSummaryResponse | null): RekapKomponen[] {
    return (summary?.rekap ?? [])
        .map((item) => {
            const baris = barisRekap(item)
            return {
                kunci: kunciRekap(item.komponen, item.satuan),
                komponen: item.komponen,
                satuan: item.satuan,
                totalVolume: Number(item.total_volume) || 0,
                jumlahPekerjaan: Number(item.jumlah_pekerjaan) || new Set(baris.map((b) => b.pekerjaan_id)).size,
                jumlahBaris: baris.length,
                baris,
            }
        })
        .sort((a, b) =>
            b.jumlahBaris - a.jumlahBaris
            || b.totalVolume - a.totalVolume
            || a.komponen.localeCompare(b.komponen, 'id-ID'),
        )
}

/** Jumlah baris output per pekerjaan_id untuk seluruh tahun ringkasan. */
export function jumlahOutputPerPekerjaan(summary?: OutputSummaryResponse | null): Map<number, number> {
    const hasil = new Map<number, number>()
    for (const item of summary?.rekap ?? []) {
        for (const baris of barisRekap(item)) {
            hasil.set(baris.pekerjaan_id, (hasil.get(baris.pekerjaan_id) ?? 0) + 1)
        }
    }
    return hasil
}

/** Paket unik pemilik satu komponen rekap, terurut nama paket. */
export function paketPemilikKomponen(rekap: RekapKomponen): { id: number; nama_paket: string; sub_bidang: string | null }[] {
    const unik = new Map<number, { id: number; nama_paket: string; sub_bidang: string | null }>()
    for (const baris of rekap.baris) {
        if (!unik.has(baris.pekerjaan_id)) {
            unik.set(baris.pekerjaan_id, {
                id: baris.pekerjaan_id,
                nama_paket: baris.nama_paket,
                sub_bidang: baris.sub_bidang ?? null,
            })
        }
    }
    return [...unik.values()].sort((a, b) => a.nama_paket.localeCompare(b.nama_paket, 'id-ID'))
}

/** Paket unik yang sudah punya output menurut ringkasan, terurut nama paket. */
export function paketSudahAdaOutput(
    summary?: OutputSummaryResponse | null,
): { id: number; nama_paket: string; sub_bidang: string | null }[] {
    const unik = new Map<number, { id: number; nama_paket: string; sub_bidang: string | null }>()
    for (const item of summary?.rekap ?? []) {
        for (const baris of barisRekap(item)) {
            if (!unik.has(baris.pekerjaan_id)) {
                unik.set(baris.pekerjaan_id, {
                    id: baris.pekerjaan_id,
                    nama_paket: baris.nama_paket,
                    sub_bidang: baris.sub_bidang ?? null,
                })
            }
        }
    }
    return [...unik.values()].sort((a, b) => a.nama_paket.localeCompare(b.nama_paket, 'id-ID'))
}
