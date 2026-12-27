export interface SubKegiatanStat {
    name: string
    count: number
    /** Pagu dalam jutaan rupiah. */
    paguM: number
    /** Rata-rata progres fisik (%). */
    progress: number
    hasProgress: boolean
    /** Total SP2D realisasi keuangan (rupiah asli). */
    sp2dTotal: number
    /** Total nilai kontrak (rupiah asli). */
    kontrakTotal: number
    batal: number
    belumBerkontrak: number
    tags?: string[]
}

export interface KegiatanStats {
    totalKegiatan: number;
    totalPagu: number;
    kegiatanPerTahun: ChartData[];
    kegiatanPerSumberDana: ChartData[];
    paguPerTahun: ChartData[];
    availableYears: string[];
    /** Paket aktif (exclude canceled). Sama dengan pekerjaanAktif. */
    totalPekerjaan: number;
    totalPaguPekerjaan: number;
    /** Pagu paket aktif fisik (non-konsultan). */
    totalPaguPekerjaanFisik?: number;
    /** Pagu paket aktif konsultan. */
    totalPaguPekerjaanKonsultan?: number;
    /** Rekap status paket (TA filter). */
    pekerjaanAktif?: number;
    pekerjaanBatal?: number;
    pekerjaanBerkontrak?: number;
    pekerjaanBelumBerkontrak?: number;
    /** Paket aktif fisik (is_konsultan false/null). */
    pekerjaanFisik?: number;
    /** Paket aktif konsultan. */
    pekerjaanKonsultan?: number;
    pekerjaanFisikBerkontrak?: number;
    pekerjaanFisikBelumBerkontrak?: number;
    pekerjaanPerKecamatan: ChartData[];
    pekerjaanPerDesa: ChartData[];
    paguPekerjaanPerKecamatan: ChartData[];
    totalKontrak: number;
    totalNilaiKontrak: number;
    kontrakPerPenyedia: ChartData[];
    nilaiKontrakPerPenyedia: ChartData[];
    subKegiatanStats?: SubKegiatanStat[];
    totalOutput: number;
    outputPerKomponen: ChartData[];
    totalPenerima: number;
    totalJiwa: number;
    penerimaKomunalVsIndividu: ChartData[];
}

export interface AnalyticsStats {
    trend: Array<{
        week: string;
        rencana: number;
        realisasi: number;
    }>;
    regions: ChartData[];
    categories: ChartData[];
}

export interface DataQualityStats {
    no_coordinates: number;
    no_photos: number;
    started_no_photos: number;
    no_contracts: number;
    total_jobs: number;
}

export interface ChartData {
    name: string;
    value: number;
    label?: string;
    [key: string]: string | number | undefined;
}

export interface DashboardResponse {
    data: KegiatanStats;
}

export interface AnalyticsResponse {
    data: AnalyticsStats;
}

/** Satu baris kegiatan pada halaman Program (`GET /dashboard/program`). */
export interface ProgramKegiatan {
    id: number;
    nama_program: string | null;
    nama_kegiatan: string | null;
    nama_sub_kegiatan: string | null;
    sumber_dana: string | null;
    tahun_anggaran: string | null;
    pagu_kegiatan: number;
    pekerjaan_aktif: number;
    pekerjaan_batal: number;
    belum_berkontrak: number;
    berjalan: number;
    selesai: number;
    output: number;
    penerima: number;
    jiwa: number;
    penerima_individu: number;
    penerima_komunal: number;
    /** Rata-rata realisasi fisik estimasi terbaru per paket aktif tercatat; null bila belum ada. */
    progres_fisik_rata: number | null;
    progres_paket_tercatat: number;
    nilai_kontrak: number;
    sp2d_total: number;
    pagu_pekerjaan_aktif: number;
    output_teratas: ChartData[];
    per_kecamatan: ProgramWilayah[];
}

export interface ProgramWilayah {
    name: string;
    pekerjaan: number;
    output: number;
}

export type ProgramStatusKey = 'belum_berkontrak' | 'berjalan' | 'selesai' | 'batal';

/** Ringkasan halaman Program. Paket batal dikeluarkan dari progres, SP2D, output, dan penerima. */
export interface ProgramStats {
    tahun: string | null;
    diperbarui_pada: string;
    ringkasan: {
        total_kegiatan: number;
        total_pekerjaan_aktif: number;
        total_pekerjaan_batal: number;
        total_output: number;
        total_penerima: number;
        total_jiwa: number;
        progres_fisik_rata: number | null;
        progres_paket_tercatat: number;
        total_nilai_kontrak: number;
        total_sp2d: number;
        total_pagu_pekerjaan_aktif: number;
    };
    status: Record<ProgramStatusKey, number>;
    kegiatan: ProgramKegiatan[];
    per_kecamatan: ProgramWilayah[];
    output_per_komponen: ChartData[];
    penerima: {
        individu: number;
        komunal: number;
    };
}
