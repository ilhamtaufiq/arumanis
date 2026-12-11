import api from '@/lib/api-client'

export type PlusPekerjaanDetail = {
    id: number
    nama: string
    pagu: number
    status: string
    is_konsultan: boolean
    tahun: string
    sub_kegiatan: string
    sub_bidang: string
    kode_bidang: string
    nama_bidang: string
    kecamatan: string
    desa: string
    pengawas: string
    catatan: string
    kontrak: { nilai: number; penyedia: string; tgl_spk: string | null; tgl_selesai: string | null }
    fisik: number
    rencana: number
    keuangan: number
    terbayar: number
    termin: { nomor: string; tanggal: string | null; nilai: number }[]
    kurva: { bulan: number; tipe: string; nilai: number }[]
    foto: { media_id: number; url: string; keterangan: string | null }[]
    berkas: { jenis: string; jumlah: number }[]
    terkait: { id: number; nama: string; desa: string; kecamatan: string; fisik: number }[]
}

export const getPlusPekerjaanDetail = (id: string) =>
    api.get<PlusPekerjaanDetail>(`/plus/pekerjaan/${id}`)
