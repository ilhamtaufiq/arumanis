/**
 * Komponen output bawaan per bidang pengampu.
 *
 * Daftar lama (Sambungan Rumah, MCK, Pipa, Tangki Septik, dst.) adalah
 * komponen Bidang Air Minum dan Sanitasi (AMS), jadi dipertahankan persis
 * sebagai daftar AMS. PKP dan Bangtah punya daftarnya sendiri; paket yang
 * bidangnya belum terpetakan memakai daftar AMS lama agar perilaku lama
 * tidak berubah. Daftar ini hanya pilihan bawaan di form — komponen lain
 * tetap bisa ditambah manual.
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
            'Sambungan Rumah', 'MCK', 'MCK Individu', 'MCK Komunal', 'Pipa', 'Kran Umum',
            'Hidran Umum', 'Broncaptering', 'Reservoir', 'Tangki Septik Individu',
            'Tangki Septik Komunal', 'Sumur Bor', 'Pompa',
        ],
        satuan: SATUAN_UMUM,
        penjelasan:
            'Output AMS adalah komponen air minum dan sanitasi yang dibangun paket ini, ' +
            'misalnya sambungan rumah, MCK, pipa, atau tangki septik beserta volumenya.',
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
