import { normalisasiBidangs } from '@/lib/user-bidang'
import type { BidangUser } from '@/lib/user-bidang'
import { BIDANG_RESMI_LIST } from '@/features/plus/format'

/**
 * Logika murni Pengaturan Bidang arumanis+ (khusus admin).
 *
 * Katalog bidang beserta id-nya tidak ditebak di frontend: id datang dari
 * sesi admin (admin menerima ketiga bidang) digabung penugasan user yang
 * terlihat di daftar. Tanpa katalog dari API, centang dinonaktifkan —
 * pola yang sama dengan form user klasik.
 */

type RoleLike = string | { name: string }

export function userAdalahAdmin(roles?: RoleLike[] | null): boolean {
    if (!roles?.length) return false
    return roles.some((role) => (typeof role === 'string' ? role : role.name) === 'admin')
}

/** Katalog bidang (id + kode + nama) dari sesi admin + penugasan daftar user. */
export function katalogBidangPengaturan(
    bidangsSesi: BidangUser[] | null | undefined,
    bidangsUserTerlihat: (BidangUser[] | null | undefined)[],
): BidangUser[] {
    const perId = new Map<number, BidangUser>()
    for (const daftar of [bidangsSesi, ...bidangsUserTerlihat]) {
        for (const b of normalisasiBidangs(daftar) ?? []) {
            if (!perId.has(b.id)) perId.set(b.id, b)
        }
    }
    const urutan = BIDANG_RESMI_LIST.map((b) => b.kode)
    return [...perId.values()].sort((a, b) => {
        const ia = urutan.indexOf(a.kode)
        const ib = urutan.indexOf(b.kode)
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
        return a.kode.localeCompare(b.kode)
    })
}

/**
 * Apakah pilihan bidang sekarang berbeda dari penugasan awal?
 * `awal === null` berarti field `bidangs` absen (API lama, penugasan
 * tidak diketahui): hanya pilihan tidak kosong yang dianggap perubahan,
 * agar menyimpan tanpa memilih tidak mencabut penugasan yang tak terlihat.
 */
export function penugasanBerubah(awal: number[] | null, sekarang: number[]): boolean {
    if (awal === null) return sekarang.length > 0
    const a = [...awal].sort((x, y) => x - y)
    const b = [...sekarang].sort((x, y) => x - y)
    return a.length !== b.length || a.some((id, i) => id !== b[i])
}

export type RingkasanPenugasan = {
    total: number
    admin: number
    /** Non-admin dengan bidangs [] eksplisit: terkunci dari arumanis+. */
    belumDitugaskan: number
    /** Non-admin yang field bidangs-nya absen (API lama). */
    tidakDiketahui: number
}

/** Ringkasan penugasan dari daftar user yang sedang terlihat (satu halaman). */
export function ringkasanPenugasan(
    users: { roles?: RoleLike[] | null; bidangs?: BidangUser[] | null }[],
): RingkasanPenugasan {
    const hasil: RingkasanPenugasan = { total: users.length, admin: 0, belumDitugaskan: 0, tidakDiketahui: 0 }
    for (const user of users) {
        if (userAdalahAdmin(user.roles)) {
            hasil.admin += 1
        } else if (user.bidangs === undefined || user.bidangs === null) {
            hasil.tidakDiketahui += 1
        } else if (user.bidangs.length === 0) {
            hasil.belumDitugaskan += 1
        }
    }
    return hasil
}
