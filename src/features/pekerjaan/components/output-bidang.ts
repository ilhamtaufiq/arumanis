/**
 * Komponen output bawaan per bidang pengampu.
 *
 * Daftar AMS adalah komponen Bidang Air Minum dan Sanitasi (AMS). Label
 * generik "MCK" sengaja tidak ada lagi sebagai pilihan: data existing
 * diarahkan ke MCK Individu/MCK Komunal, dan pilihan generik hanya
 * menumbuhkan varian baru. Jamban, Bilik Toilet, dan IPAL adalah komponen
 * sah yang sudah ada di data, jadi masuk daftar baku AMS. PKP dan Bangtah
 * punya daftarnya sendiri; paket yang bidangnya belum terpetakan memakai
 * daftar AMS agar perilaku lama tidak berubah. Daftar ini hanya pilihan
 * bawaan di form — komponen lain tetap bisa ditambah manual.
 */

export interface OutputBidang {
    komponen: string[]
    satuan: string[]
    /** Penjelasan singkat output bidang ini untuk ditampilkan di tab Output. */
    penjelasan: string
}

const SATUAN_UMUM = ['Unit', 'Meter', 'Meter Persegi', 'Meter Kubik']

export const OUTPUT_PER_BIDANG: Record<string, OutputBidang> = {
    AMS: {
        komponen: [
            'Sambungan Rumah', 'MCK Individu', 'MCK Komunal', 'Jamban', 'Bilik Toilet',
            'IPAL', 'Pipa', 'Kran Umum', 'Hidran Umum', 'Broncaptering', 'Reservoir',
            'Tangki Septik Individu', 'Tangki Septik Komunal', 'Sumur Bor', 'Pompa',
        ],
        // SR (sambungan rumah) dan Liter/Detik (debit bronkaptering) adalah
        // satuan khas AMS yang sudah dipakai di data existing, jadi hanya
        // ditambahkan di sini, bukan ke PKP/Bangtah.
        satuan: [...SATUAN_UMUM, 'SR', 'Liter/Detik'],
        penjelasan:
            'Output AMS adalah komponen air minum dan sanitasi yang dibangun paket ini, ' +
            'misalnya sambungan rumah, MCK individu/komunal, jamban, pipa, atau tangki ' +
            'septik beserta volumenya.',
    },
    PKP: {
        komponen: [
            'Rumah Layak Huni', 'Rehabilitasi Rumah', 'Jalan Lingkungan', 'Drainase Lingkungan',
            'Jembatan Lingkungan', 'Tembok Penahan Tanah', 'Ruang Terbuka Hijau',
            'Sarana Air Bersih Lingkungan', 'MCK Lingkungan', 'Penerangan Jalan Lingkungan',
        ],
        satuan: [...SATUAN_UMUM, 'Kilometer'],
        penjelasan:
            'Output PKP adalah komponen perumahan dan permukiman yang dibangun paket ini, ' +
            'misalnya rumah layak huni, jalan lingkungan, atau drainase beserta volumenya.',
    },
    BANGTAH: {
        komponen: [
            'Bangunan Gedung', 'Rehabilitasi Bangunan Gedung', 'Sertifikat Tanah',
            'Pengukuran Bidang Tanah', 'Patok Batas Tanah', 'Dokumen Perizinan Bangunan',
            'Prasarana Bangunan Gedung',
        ],
        satuan: [...SATUAN_UMUM, 'Bidang', 'Dokumen'],
        penjelasan:
            'Output Bangtah adalah komponen bangunan gedung dan pertanahan paket ini, ' +
            'misalnya bangunan gedung yang dibangun/direhabilitasi atau bidang tanah ' +
            'yang disertifikasi beserta volumenya.',
    },
}

/** Daftar output untuk kode bidang paket; tak dikenal/absen = AMS (perilaku lama). */
export function outputUntukBidang(kodeBidang?: string | null): OutputBidang {
    const kode = kodeBidang?.trim().toUpperCase()
    return (kode && OUTPUT_PER_BIDANG[kode]) || OUTPUT_PER_BIDANG.AMS
}

/**
 * Kode bidang paket dari kegiatan induknya, mengikuti pemetaan konservatif
 * yang sama dengan arumanis+ (apiamis `bidang.rs`): kode sub kegiatan
 * `1.04…` → PKP, `2.10…` → BANGTAH, sub bidang Air Minum/Sanitasi → AMS.
 * Di luar itu `null` = belum terpetakan (form memakai daftar AMS lama).
 */
export function kodeBidangDariKegiatan(
    kegiatan?: { kode_sub_giat?: string | null; sub_bidang?: string | null } | null,
): string | null {
    if (!kegiatan) return null
    const kode = (kegiatan.kode_sub_giat ?? '').trim()
    if (kode.startsWith('1.04')) return 'PKP'
    if (kode.startsWith('2.10')) return 'BANGTAH'
    const sub = (kegiatan.sub_bidang ?? '').trim().toLowerCase().replace(/[\s_]+/g, ' ')
    if (sub === 'air minum' || sub === 'sanitasi') return 'AMS'
    return null
}
