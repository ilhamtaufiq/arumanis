import { inferSubBidang, normalizeSyncText } from '@/features/sipd-renja/lib/kegiatan-sync'
import type { SipdRenjaItem } from '@/features/sipd-renja/types'
import type { AksesBidang } from '@/lib/user-bidang'

/**
 * Pemetaan baris SIPD → bidang pengampu arumanis+, mengikuti aturan
 * apiamis `bidang.rs` (konservatif, tidak menebak):
 * - kode sub kegiatan `1.04…` (urusan Perumahan dan Kawasan Permukiman) → PKP
 * - kode `2.10…` (urusan Pertanahan) → BANGTAH
 * - kode `1.03…` (Pekerjaan Umum) hanya → AMS bila sub bidangnya jelas
 *   Air Minum/Sanitasi; PU lain (jalan/gedung) dibiarkan belum terpetakan.
 * Selain itu `null` = "Belum terpetakan" (hanya admin yang melihatnya).
 */
export type KodeBidangSipd = 'AMS' | 'PKP' | 'BANGTAH'

export function bidangDariKodeSipd(input: {
    kode_sub_giat?: string | null
    sub_bidang?: string | null
    nama_bidang_urusan?: string | null
}): KodeBidangSipd | null {
    const kode = (input.kode_sub_giat ?? '').trim()
    if (kode.startsWith('1.04')) return 'PKP'
    if (kode.startsWith('2.10')) return 'BANGTAH'
    if (kode.startsWith('1.03')) {
        const sub = normalizeSyncText(input.sub_bidang)
        if (sub === 'air minum' || sub === 'sanitasi') return 'AMS'
        // Cache SIPD tidak mengirim sub_bidang Arumanis; sinyal yang ada
        // adalah nama bidang urusan induknya (dipakai juga inferSubBidang
        // pada sync klasik untuk mengisi sub_bidang kegiatan baru).
        if (inferSubBidang(input.nama_bidang_urusan)) return 'AMS'
    }
    return null
}

export function bidangItemSipd(item: SipdRenjaItem): KodeBidangSipd | null {
    return bidangDariKodeSipd({
        kode_sub_giat: item.kode_sub_giat,
        nama_bidang_urusan: item.nama_bidang_urusan,
    })
}

/**
 * Bolehkah user melihat/menerapkan baris SIPD berkode bidang ini?
 * Admin (mode 'semua', termasuk kompatibilitas API lama) melihat semua,
 * termasuk yang belum terpetakan. User terbatas hanya bidangnya;
 * baris belum terpetakan (`null`) hanya untuk admin.
 */
export function bolehLihatBarisSipd(akses: AksesBidang, kode: KodeBidangSipd | null): boolean {
    if (akses.mode === 'semua') return true
    if (akses.mode === 'belum-ditugaskan') return false
    if (!kode) return false
    return (akses.kodeDiizinkan ?? []).includes(kode)
}

/** Saring item SIPD ke lingkup bidang user + filter bidang aktif (bila ada). */
export function saringItemSipd(
    items: SipdRenjaItem[],
    akses: AksesBidang,
    aktif?: string | null,
): SipdRenjaItem[] {
    return items.filter((item) => {
        const kode = bidangItemSipd(item)
        if (!bolehLihatBarisSipd(akses, kode)) return false
        if (aktif && kode !== aktif.toUpperCase()) return false
        return true
    })
}

/** Hitungan baris SIPD per bidang (untuk sidebar/panel), hanya lingkup user. */
export function hitungItemPerBidang(
    items: SipdRenjaItem[],
    akses: AksesBidang,
): Record<KodeBidangSipd, number> {
    const hasil: Record<KodeBidangSipd, number> = { AMS: 0, PKP: 0, BANGTAH: 0 }
    for (const item of items) {
        const kode = bidangItemSipd(item)
        if (kode && bolehLihatBarisSipd(akses, kode)) hasil[kode] += 1
    }
    return hasil
}
