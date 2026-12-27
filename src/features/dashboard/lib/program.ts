import type { ProgramKegiatan, ProgramStatusKey } from '../types'

export type UrutanProgram = 'pekerjaan' | 'nama' | 'progres' | 'serapan'

export interface SerapanProgram {
    /** Persentase SP2D terhadap basis; null bila basis belum ada. */
    percent: number | null
    /** Basis pembanding: nilai kontrak bila ada, selain itu pagu pekerjaan aktif. */
    basis: 'kontrak' | 'pagu' | null
    basisValue: number
}

/**
 * Serapan SP2D satu kegiatan, definisi sama dengan panel realisasi sub kegiatan:
 * terhadap nilai kontrak, atau pagu pekerjaan aktif bila belum ada nilai kontrak.
 */
export function hitungSerapanProgram(item: Pick<ProgramKegiatan, 'sp2d_total' | 'nilai_kontrak' | 'pagu_pekerjaan_aktif'>): SerapanProgram {
    const basis: SerapanProgram['basis'] =
        item.nilai_kontrak > 0 ? 'kontrak' : item.pagu_pekerjaan_aktif > 0 ? 'pagu' : null
    const basisValue = basis === 'kontrak' ? item.nilai_kontrak : item.pagu_pekerjaan_aktif
    if (basis === null) return { percent: null, basis, basisValue: 0 }
    return { percent: (item.sp2d_total / basisValue) * 100, basis, basisValue }
}

/** Label status ringkas satu kegiatan dari partisi status paketnya. */
export function statusKegiatan(item: ProgramKegiatan): string {
    if (item.pekerjaan_aktif === 0) return 'Tanpa pekerjaan aktif'
    if (item.selesai === item.pekerjaan_aktif) return 'Selesai'
    if (item.belum_berkontrak === item.pekerjaan_aktif) return 'Belum berkontrak'
    return 'Berjalan'
}

export function namaKegiatan(item: ProgramKegiatan): string {
    return item.nama_sub_kegiatan?.trim() || item.nama_kegiatan?.trim() || item.nama_program?.trim() || `Kegiatan #${item.id}`
}

function jumlahStatus(item: ProgramKegiatan, status: ProgramStatusKey): number {
    return status === 'batal' ? item.pekerjaan_batal : item[status]
}

export interface FilterProgram {
    cari: string
    sumberDana: string
    status: ProgramStatusKey | null
    urutan: UrutanProgram
}

/** Saring dan urutkan kegiatan halaman Program; item tanpa data pembanding selalu di belakang. */
export function saringKegiatan(items: ProgramKegiatan[], filter: FilterProgram): ProgramKegiatan[] {
    const kata = filter.cari.trim().toLowerCase()
    const hasil = items.filter((item) => {
        if (filter.sumberDana !== 'semua' && (item.sumber_dana ?? '') !== filter.sumberDana) return false
        if (filter.status !== null && jumlahStatus(item, filter.status) === 0) return false
        if (kata) {
            const teks = [item.nama_program, item.nama_kegiatan, item.nama_sub_kegiatan, item.sumber_dana]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
            if (!teks.includes(kata)) return false
        }
        return true
    })

    const urutTurun = (a: number | null, b: number | null) => {
        if (a === null && b === null) return 0
        if (a === null) return 1
        if (b === null) return -1
        return b - a
    }

    hasil.sort((a, b) => {
        switch (filter.urutan) {
            case 'nama':
                return namaKegiatan(a).localeCompare(namaKegiatan(b), 'id-ID')
            case 'progres':
                return urutTurun(a.progres_fisik_rata, b.progres_fisik_rata)
            case 'serapan':
                return urutTurun(hitungSerapanProgram(a).percent, hitungSerapanProgram(b).percent)
            default:
                return b.pekerjaan_aktif - a.pekerjaan_aktif || namaKegiatan(a).localeCompare(namaKegiatan(b), 'id-ID')
        }
    })
    return hasil
}

function selCsv(value: string | number | null): string {
    const teks = value === null ? '' : String(value)
    return /[";\n]/.test(teks) ? `"${teks.replaceAll('"', '""')}"` : teks
}

/** CSV tabel kegiatan yang sedang tampil (pemisah titik koma agar langsung terbaca Excel Indonesia). */
export function kegiatanKeCsv(items: ProgramKegiatan[]): string {
    const header = [
        'Kegiatan',
        'Program',
        'Sumber dana',
        'Pekerjaan aktif',
        'Belum berkontrak',
        'Berjalan',
        'Selesai',
        'Batal',
        'Output',
        'Penerima',
        'Jiwa',
        'Progres fisik rata-rata (%)',
        'Nilai kontrak (Rp)',
        'SP2D (Rp)',
        'Serapan (%)',
        'Basis serapan',
    ]
    const baris = items.map((item) => {
        const serapan = hitungSerapanProgram(item)
        return [
            namaKegiatan(item),
            item.nama_program ?? '',
            item.sumber_dana ?? '',
            item.pekerjaan_aktif,
            item.belum_berkontrak,
            item.berjalan,
            item.selesai,
            item.pekerjaan_batal,
            item.output,
            item.penerima,
            item.jiwa,
            item.progres_fisik_rata === null ? null : item.progres_fisik_rata.toFixed(1).replace('.', ','),
            Math.round(item.nilai_kontrak),
            Math.round(item.sp2d_total),
            serapan.percent === null ? null : serapan.percent.toFixed(1).replace('.', ','),
            serapan.basis ?? '',
        ]
            .map(selCsv)
            .join(';')
    })
    return ['\uFEFF' + header.join(';'), ...baris].join('\n')
}
