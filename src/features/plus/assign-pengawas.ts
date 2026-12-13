import type { BidangUser } from '@/lib/user-bidang'
import { normalisasiKodeBidang } from '@/lib/user-bidang'
import type {
    AvailableUser,
    UserPekerjaanAssignment,
} from '@/features/user-pekerjaan/api/user-pekerjaan'

/**
 * Logika murni memilih pengawas lapangan (assign pekerjaan) di detail
 * paket arumanis+.
 *
 * Sumber data endpoint admin existing:
 * - `GET /user-pekerjaan` memuat id assignment (untuk cabut) + user +
 *   pekerjaan + created_at, disaring ke paket ini di klien. Endpoint
 *   `GET /user-pekerjaan/pekerjaan/:id` tidak memuat id assignment,
 *   jadi tidak dipakai untuk daftar yang bisa dicabut.
 * - `GET /user-pekerjaan/available-users?search=` user non-admin.
 *
 * Penugasan pengawas (user ↔ paket, panel pengawasan) dan penugasan
 * bidang (user ↔ bidang, arumanis+) adalah dua mekanisme berbeda:
 * user yang belum ditugaskan ke bidang paket ini hanya diberi
 * peringatan lunak, bukan penghalang.
 */

/** Assignment untuk satu paket, terbaru dulu. */
export function assignmentUntukPaket(
    semua: UserPekerjaanAssignment[],
    pekerjaanId: number,
): UserPekerjaanAssignment[] {
    return semua
        .filter((a) => a.pekerjaan_id === pekerjaanId)
        .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '') || b.id - a.id)
}

export type KandidatPengawas = AvailableUser & {
    sudahDitugaskan: boolean
    /**
     * true = bidangs user diketahui dan bidang paket tidak termasuk;
     * false = termasuk; null = tidak diketahui (bidangs absen/kode
     * paket tidak diketahui), jangan tampilkan peringatan.
     */
    diLuarBidangPaket: boolean | null
}

/** Apakah user (dari bidangs-nya) berada di luar bidang paket ini? */
export function diLuarBidangPaket(
    bidangs: BidangUser[] | null | undefined,
    kodeBidangPaket: string | null | undefined,
): boolean | null {
    const kode = normalisasiKodeBidang(kodeBidangPaket)
    if (!kode || kode === '-' || !Array.isArray(bidangs)) return null
    return !bidangs.some((b) => normalisasiKodeBidang(b.kode) === kode)
}

/**
 * Tandai kandidat pemilih: yang sudah ter-assign tidak bisa dipilih
 * dobel, dan yang bidangs-nya diketahui di luar bidang paket diberi
 * peringatan lunak. Urutan asli server dipertahankan, yang sudah
 * ter-assign digeser ke bawah agar kandidat bebas terlihat dulu.
 */
export function tandaiKandidatPengawas(
    kandidat: AvailableUser[],
    assignmentPaket: UserPekerjaanAssignment[],
    kodeBidangPaket: string | null | undefined,
    bidangsPerUser: ReadonlyMap<number, BidangUser[] | null | undefined>,
): KandidatPengawas[] {
    const terassign = new Set(assignmentPaket.map((a) => a.user_id))
    return kandidat
        .map((u) => ({
            ...u,
            sudahDitugaskan: terassign.has(u.id),
            diLuarBidangPaket: diLuarBidangPaket(bidangsPerUser.get(u.id), kodeBidangPaket),
        }))
        .sort((a, b) => Number(a.sudahDitugaskan) - Number(b.sudahDitugaskan))
}
