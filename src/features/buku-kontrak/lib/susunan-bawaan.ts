import { getBerkasList } from '@/features/berkas/api'
import type { Berkas } from '@/features/berkas/types'
import { susunOtomatis } from './susun-otomatis'

/**
 * Susunan bawaan buku kontrak satu kontrak: semua berkas hasil susunan
 * otomatis tercentang, sama seperti tampilan awal panel susunan detail.
 * Dipakai tombol Generate dan Preview per baris tabel, yang tidak
 * membuka panel detail dulu.
 */
export type SusunanBawaan = {
    /** Id berkas urut kategori Cover sampai Uji Kualitas, untuk manifest server. */
    berkasIds: number[]
    /** Label kategori yang belum ada berkasnya, untuk keterangan toast. */
    tidakAda: string[]
    lengkap: number
    totalKategori: number
}

/**
 * Semua berkas agregat satu kontrak: berkas shared kontrak + berkas
 * semua pekerjaan anggota, tanpa duplikat dari server. Semua halaman
 * diambil, bukan hanya halaman pertama.
 */
export async function ambilBerkasKontrak(kontrakId: number): Promise<Berkas[]> {
    const semua: Berkas[] = []
    let page = 1
    let lastPage = 1
    do {
        const res = await getBerkasList({ kontrak_id: kontrakId, page, per_page: 100 })
        semua.push(...res.data)
        lastPage = res.meta?.last_page ?? page
        page += 1
    } while (page <= lastPage)
    return semua
}

/** Muat agregat kontrak lalu susun bawaan semua berkas kategorinya. */
export async function ambilSusunanBawaan(
    kontrakId: number,
    anggotaIds: number[],
): Promise<SusunanBawaan> {
    const berkasList = await ambilBerkasKontrak(kontrakId)
    const susunan = susunOtomatis(berkasList, anggotaIds)
    return {
        berkasIds: susunan.kategori.flatMap((k) => k.berkas.map((b) => b.id)),
        tidakAda: susunan.tidakAda,
        lengkap: susunan.lengkap,
        totalKategori: susunan.totalKategori,
    }
}
