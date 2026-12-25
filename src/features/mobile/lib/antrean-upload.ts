import { ApiError } from '@/lib/api-client.types'
import { createFoto } from '@/features/foto/api'

/**
 * Antrean upload persisten untuk layar /m (foto pekerjaan). Item
 * disimpan di IndexedDB beserta berkas siap kirim
 * (sudah terkompres bila pengguna memilih kompres) dan metadata
 * koordinatnya, jadi antrean selamat dari tutup aplikasi / muat ulang.
 *
 * Anti dobel kirim:
 * - Item hanya dihapus dari antrean SESUDAH server menerima kiriman.
 * - Item ditandai `mengirim` (dan tanda itu ikut tersimpan) sebelum
 *   dikirim; proses antrean yang berjalan bersamaan memakai janji yang
 *   sama, dan item `mengirim` tidak pernah diambil lagi oleh proses lain.
 * - Item yang tertinggal berstatus `mengirim` dari sesi sebelumnya
 *   (aplikasi tertutup di tengah kirim) tidak dikirim ulang otomatis,
 *   karena server mungkin sudah menerimanya; pengguna memutuskan lewat
 *   tombol Kirim ulang atau Hapus.
 */

export type JenisAntrean = 'foto-pekerjaan'
export type StatusAntrean = 'menunggu' | 'mengirim' | 'gagal'

export interface ItemAntrean {
    id: string
    jenis: JenisAntrean
    /** Keterangan singkat untuk ditampilkan ke pengguna. */
    label: string
    dibuatPada: number
    status: StatusAntrean
    percobaan: number
    galatTerakhir?: string
    /** True bila pengiriman sesi sebelumnya terputus; tunggu keputusan pengguna. */
    perluKonfirmasi?: boolean
    /** Berkas siap kirim (sudah terkompres bila dipilih). */
    berkas: Blob
    namaBerkas: string
    tipeBerkas: string
    /** Field formulir selain berkas, termasuk koordinat. */
    fields: Record<string, string>
}

export interface ItemAntreanBaru {
    jenis: JenisAntrean
    label: string
    berkas: Blob
    namaBerkas: string
    tipeBerkas: string
    fields: Record<string, string>
}

export interface PenyimpananAntrean {
    simpan(item: ItemAntrean): Promise<void>
    ambilSemua(): Promise<ItemAntrean[]>
    hapus(id: string): Promise<void>
}

/** Penyimpanan IndexedDB (persisten antar sesi). */
export function buatPenyimpananIndexedDB(
    namaDb = 'arumanis-antrean-upload',
    namaStore = 'antrean',
): PenyimpananAntrean {
    const bukaDb = (): Promise<IDBDatabase> =>
        new Promise((resolve, reject) => {
            const permintaan = indexedDB.open(namaDb, 1)
            permintaan.onupgradeneeded = () => {
                if (!permintaan.result.objectStoreNames.contains(namaStore)) {
                    permintaan.result.createObjectStore(namaStore, { keyPath: 'id' })
                }
            }
            permintaan.onsuccess = () => resolve(permintaan.result)
            permintaan.onerror = () => reject(permintaan.error ?? new Error('IndexedDB gagal dibuka'))
        })

    const jalankan = async <T>(
        mode: IDBTransactionMode,
        operasi: (store: IDBObjectStore) => IDBRequest<T>,
    ): Promise<T> => {
        const db = await bukaDb()
        try {
            return await new Promise<T>((resolve, reject) => {
                const tx = db.transaction(namaStore, mode)
                const permintaan = operasi(tx.objectStore(namaStore))
                permintaan.onsuccess = () => resolve(permintaan.result)
                permintaan.onerror = () => reject(permintaan.error ?? new Error('Operasi IndexedDB gagal'))
                tx.onerror = () => reject(tx.error ?? new Error('Transaksi IndexedDB gagal'))
            })
        } finally {
            db.close()
        }
    }

    return {
        simpan: (item) => jalankan('readwrite', (store) => store.put(item)).then(() => undefined),
        ambilSemua: () => jalankan('readonly', (store) => store.getAll() as IDBRequest<ItemAntrean[]>),
        hapus: (id) => jalankan('readwrite', (store) => store.delete(id)).then(() => undefined),
    }
}

/** Penyimpanan memori: untuk test dan cadangan bila IndexedDB tidak ada. */
export function buatPenyimpananMemori(): PenyimpananAntrean {
    const data = new Map<string, ItemAntrean>()
    return {
        simpan: async (item) => { data.set(item.id, { ...item }) },
        ambilSemua: async () => [...data.values()].map((item) => ({ ...item })),
        hapus: async (id) => { data.delete(id) },
    }
}

export interface AntreanUpload {
    daftar(): Promise<ItemAntrean[]>
    tambah(item: ItemAntreanBaru): Promise<ItemAntrean>
    hapus(id: string): Promise<void>
    /** Kirim semua item menunggu/gagal (selain yang perlu konfirmasi). */
    proses(): Promise<void>
    /** Kirim ulang satu item secara manual, termasuk yang perlu konfirmasi. */
    kirimUlang(id: string): Promise<void>
    /** Tandai item `mengirim` sisa sesi sebelumnya sebagai perlu konfirmasi. */
    pulihkan(): Promise<void>
    berlangganan(pendengar: (items: ItemAntrean[]) => void): () => void
    saatSukses(pendengar: (item: ItemAntrean) => void): () => void
}

function idBaru(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function urut(items: ItemAntrean[]): ItemAntrean[] {
    return [...items].sort((a, b) => a.dibuatPada - b.dibuatPada)
}

export function buatAntreanUpload(deps: {
    penyimpanan: PenyimpananAntrean
    kirim: (item: ItemAntrean) => Promise<void>
}): AntreanUpload {
    const { penyimpanan, kirim } = deps
    const pendengarDaftar = new Set<(items: ItemAntrean[]) => void>()
    const pendengarSukses = new Set<(item: ItemAntrean) => void>()
    // Satu proses berjalan pada satu waktu; pemanggil bersamaan
    // (mis. peristiwa online + tombol manual) berbagi janji yang sama.
    let prosesBerjalan: Promise<void> | null = null

    const daftar = async () => urut(await penyimpanan.ambilSemua())

    const kabari = async () => {
        if (pendengarDaftar.size === 0) return
        const items = await daftar()
        pendengarDaftar.forEach((p) => p(items))
    }

    const kirimSatu = async (item: ItemAntrean): Promise<boolean> => {
        const mengirim: ItemAntrean = {
            ...item,
            status: 'mengirim',
            perluKonfirmasi: false,
            percobaan: item.percobaan + 1,
        }
        await penyimpanan.simpan(mengirim)
        await kabari()
        try {
            await kirim(mengirim)
        } catch (e) {
            await penyimpanan.simpan({
                ...mengirim,
                status: 'gagal',
                galatTerakhir: e instanceof Error ? e.message : 'Pengiriman gagal.',
            })
            await kabari()
            return false
        }
        // Hapus hanya sesudah server menerima.
        await penyimpanan.hapus(item.id)
        await kabari()
        pendengarSukses.forEach((p) => p(mengirim))
        return true
    }

    const jalankanProses = async (hanyaId?: string) => {
        const items = await daftar()
        for (const item of items) {
            if (hanyaId !== undefined && item.id !== hanyaId) continue
            if (item.status === 'mengirim') continue
            if (hanyaId === undefined && item.perluKonfirmasi) continue
            await kirimSatu(item)
        }
    }

    const proses = (hanyaId?: string): Promise<void> => {
        if (prosesBerjalan) {
            // Jangan jalan bersamaan (anti dobel kirim): jalankan lagi
            // sesudah proses sekarang selesai. Item yang sudah terkirim
            // dan terhapus tidak akan ditemukan lagi pada putaran berikut.
            return prosesBerjalan.then(() => proses(hanyaId))
        }
        prosesBerjalan = jalankanProses(hanyaId).finally(() => {
            prosesBerjalan = null
        })
        return prosesBerjalan
    }

    return {
        daftar,
        tambah: async (baru) => {
            const item: ItemAntrean = {
                ...baru,
                id: idBaru(),
                dibuatPada: Date.now(),
                status: 'menunggu',
                percobaan: 0,
            }
            await penyimpanan.simpan(item)
            await kabari()
            return item
        },
        hapus: async (id) => {
            await penyimpanan.hapus(id)
            await kabari()
        },
        proses: () => proses(),
        kirimUlang: (id) => proses(id),
        pulihkan: async () => {
            const items = await daftar()
            for (const item of items) {
                if (item.status !== 'mengirim') continue
                await penyimpanan.simpan({
                    ...item,
                    status: 'gagal',
                    perluKonfirmasi: true,
                    galatTerakhir:
                        'Pengiriman terputus sebelum ada kepastian dari server. ' +
                        'Periksa dulu apakah sudah terkirim; bila belum, ketuk Kirim ulang.',
                })
            }
            await kabari()
        },
        berlangganan: (pendengar) => {
            pendengarDaftar.add(pendengar)
            return () => { pendengarDaftar.delete(pendengar) }
        },
        saatSukses: (pendengar) => {
            pendengarSukses.add(pendengar)
            return () => { pendengarSukses.delete(pendengar) }
        },
    }
}

/** Bangun FormData dari item antrean dan kirim ke endpoint asalnya. */
export async function kirimItemAntrean(item: ItemAntrean): Promise<void> {
    const fd = new FormData()
    for (const [kunci, nilai] of Object.entries(item.fields)) {
        fd.append(kunci, nilai)
    }
    fd.append('file', new File([item.berkas], item.namaBerkas, { type: item.tipeBerkas }))
    // Item antrean lama dari fitur yang sudah dihapus tidak boleh
    // terkirim ke endpoint foto; gagalkan dengan pesan jelas agar
    // pengguna menghapusnya dari antrean.
    if (item.jenis !== 'foto-pekerjaan') {
        throw new Error('Item antrean ini berasal dari fitur yang sudah dihapus. Hapus item ini dari antrean.')
    }
    await createFoto(fd)
}

/**
 * Galat yang layak diantrekan untuk dicoba lagi: jaringan putus
 * (fetch gagal tanpa respons), server bermasalah (5xx), atau sesi
 * kedaluwarsa (401, terkirim sesudah masuk lagi). Penolakan 4xx lain
 * adalah masalah isi formulir; tampilkan ke pengguna agar diperbaiki,
 * bukan diantrekan untuk gagal berulang.
 */
export function layakDiantrekan(e: unknown): boolean {
    if (e instanceof ApiError) return e.status >= 500 || e.status === 401
    return true
}

let antreanBersama: AntreanUpload | null = null

/** Antrean bersama untuk seluruh layar /m. */
export function antreanUpload(): AntreanUpload {
    if (!antreanBersama) {
        const penyimpanan =
            typeof indexedDB !== 'undefined'
                ? buatPenyimpananIndexedDB()
                : buatPenyimpananMemori()
        antreanBersama = buatAntreanUpload({ penyimpanan, kirim: kirimItemAntrean })
    }
    return antreanBersama
}
