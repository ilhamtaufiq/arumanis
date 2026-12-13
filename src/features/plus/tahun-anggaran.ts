/**
 * Daftar pilihan dropdown Tahun Anggaran arumanis+.
 *
 * Sumbernya digabung agar jujur dan tetap berguna untuk semua role:
 * tahun yang benar-benar ada datanya (`availableYears` dari statistik
 * dashboard, bila endpoint itu bisa diakses akun ini), tahun terpilih saat
 * ini, tahun pengaturan aplikasi, tahun berjalan, dan rentang ±5 tahun di
 * sekitar tahun berjalan sebagai cadangan. Tahun terpilih selalu termasuk
 * walau di luar rentang, supaya dropdown tidak pernah kehilangan nilainya.
 * Tidak ada opsi "Semua Tahun": endpoint plus menyaring per tahun spesifik.
 */
export function daftarTahunAnggaran({
    terpilih,
    tahunPengaturan,
    tahunBerjalan = new Date().getFullYear(),
    tersedia = [],
}: {
    terpilih?: string | number | null
    tahunPengaturan?: string | number | null
    tahunBerjalan?: number
    tersedia?: readonly (string | number)[]
}): string[] {
    const tahun = new Set<number>()
    const tambah = (nilai: string | number | null | undefined) => {
        const n = Number(nilai)
        if (Number.isInteger(n) && n >= 2000 && n <= 2100) tahun.add(n)
    }
    tersedia.forEach(tambah)
    tambah(terpilih)
    tambah(tahunPengaturan)
    for (let y = tahunBerjalan - 5; y <= tahunBerjalan + 5; y++) tambah(y)
    return [...tahun].sort((a, b) => b - a).map(String)
}
