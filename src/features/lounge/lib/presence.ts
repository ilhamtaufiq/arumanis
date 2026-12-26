import type { PresenceUser } from '../api/lounge'

/**
 * Pengelompokan dan label presence Lounge: pengguna online dan yang
 * terakhir terlihat, urutan dari server dipertahankan apa adanya.
 */
export function kelompokkanPresence(users: PresenceUser[]): {
    online: PresenceUser[]
    terakhir: PresenceUser[]
} {
    return {
        online: users.filter((u) => u.is_online),
        terakhir: users.filter((u) => !u.is_online),
    }
}

/** Label role untuk ditampilkan: "konsultan_pengawas" menjadi "Konsultan pengawas". */
export function labelRolePresence(role?: string | null): string {
    const bersih = role?.trim()
    if (!bersih) return 'Pengguna'
    const teks = bersih.replace(/_/g, ' ')
    return teks.charAt(0).toUpperCase() + teks.slice(1)
}

function jamMenit(tanggal: Date): string {
    return tanggal.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    })
}

function awalHari(tanggal: Date): number {
    return new Date(
        tanggal.getFullYear(),
        tanggal.getMonth(),
        tanggal.getDate(),
    ).getTime()
}

/**
 * Label "terakhir terlihat" Bahasa Indonesia: "baru saja", "5 menit lalu",
 * "2 jam lalu", "kemarin 21.30", lalu tanggal dan jam untuk yang lebih lama.
 * Waktu persisnya ditampilkan terpisah lewat `waktuLengkap` (title/tooltip).
 */
export function formatTerakhirTerlihat(
    iso?: string | null,
    sekarang: Date = new Date(),
): string {
    if (!iso) return ''
    const tanggal = new Date(iso)
    if (Number.isNaN(tanggal.getTime())) return ''

    const selisihDetik = Math.floor(
        (sekarang.getTime() - tanggal.getTime()) / 1000,
    )
    if (selisihDetik < 60) return 'baru saja'
    const menit = Math.floor(selisihDetik / 60)
    if (menit < 60) return `${menit} menit lalu`
    const jam = Math.floor(menit / 60)
    const bedaHari = Math.round(
        (awalHari(sekarang) - awalHari(tanggal)) / 86_400_000,
    )
    // Kurang dari sehari dan belum melewati tengah malam kemarin:
    // "2 jam lalu" lebih enak dibaca daripada "kemarin 23.30" untuk
    // selisih singkat yang kebetulan melewati tengah malam.
    if (jam < 24 && bedaHari <= 1 && (bedaHari === 0 || jam < 12)) {
        return `${jam} jam lalu`
    }
    if (bedaHari === 1) return `kemarin ${jamMenit(tanggal)}`
    const tanggalTeks = tanggal.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        ...(tanggal.getFullYear() !== sekarang.getFullYear()
            ? { year: 'numeric' }
            : {}),
    })
    return `${tanggalTeks} ${jamMenit(tanggal)}`
}
