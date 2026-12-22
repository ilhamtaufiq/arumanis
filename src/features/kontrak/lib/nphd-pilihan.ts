/**
 * Pilihan tombol Buat NPHD pada kartu Dokumen Tersedia detail kontrak.
 *
 * NPHD dibuat per pekerjaan (nomor register per paket), jadi kontrak
 * konsolidasi tidak boleh diam-diam memakai pekerjaan pertama: setiap
 * pekerjaan menjadi pilihan sendiri berlabel nama paketnya. Satu
 * pekerjaan cukup satu tombol "Buat NPHD" langsung. Tanpa pekerjaan
 * atau bukan admin, tidak ada pilihan.
 */
export type PilihanNphd = {
    pekerjaanId: number
    label: string
    namaPaket: string
}

type PekerjaanRingkas = {
    id: number
    nama_paket?: string | null
}

export function pilihanNphd(
    pekerjaans: readonly PekerjaanRingkas[] | null | undefined,
    isAdmin: boolean,
): PilihanNphd[] {
    if (!isAdmin || !pekerjaans || pekerjaans.length === 0) return []

    const tunggal = pekerjaans.length === 1
    return pekerjaans.map((p) => {
        const namaPaket = p.nama_paket?.trim() || `Pekerjaan #${p.id}`
        return {
            pekerjaanId: p.id,
            namaPaket,
            label: tunggal ? 'Buat NPHD' : `Buat NPHD — ${namaPaket}`,
        }
    })
}
