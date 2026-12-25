/**
 * Jalankan pekerjaan async dengan konkurensi terbatas, hasil tetap urut
 * seperti urutan masukan berapa pun urutan selesainya.
 *
 * Setiap item menghasilkan status fulfilled/rejected; item yang tidak sempat
 * dijalankan karena `berhentiBilaError` menghasilkan status skipped.
 * Pekerja menarik item berikutnya sesuai urutan masukan, jadi item yang
 * mulai selalu berurutan walaupun yang selesai bisa tidak berurutan.
 */

export type HasilParalelTerbatas<T> =
    | { status: 'fulfilled'; value: T }
    | { status: 'rejected'; reason: unknown }
    | { status: 'skipped' }

export async function mapParalelTerbatas<T, R>(
    items: readonly T[],
    batas: number,
    pekerja: (item: T, index: number) => Promise<R>,
    opsi: {
        /** true: jangan mulai item baru setelah error ini (yang berjalan tetap selesai) */
        berhentiBilaError?: (error: unknown, index: number) => boolean
    } = {},
): Promise<Array<HasilParalelTerbatas<R>>> {
    const hasil: Array<HasilParalelTerbatas<R>> = items.map(() => ({ status: 'skipped' }))
    let berikutnya = 0
    let berhenti = false

    async function jalankanPekerja(): Promise<void> {
        while (!berhenti && berikutnya < items.length) {
            const index = berikutnya
            berikutnya += 1
            try {
                const value = await pekerja(items[index] as T, index)
                hasil[index] = { status: 'fulfilled', value }
            } catch (error) {
                hasil[index] = { status: 'rejected', reason: error }
                if (opsi.berhentiBilaError?.(error, index)) {
                    berhenti = true
                }
            }
        }
    }

    const jumlahPekerja = Math.max(1, Math.min(batas, items.length))
    await Promise.all(Array.from({ length: jumlahPekerja }, () => jalankanPekerja()))
    return hasil
}
