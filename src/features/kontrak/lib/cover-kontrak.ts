/**
 * Status simpan cover kontrak sebagai satu file bersama terikat kontrak,
 * dibaca dari header respons `POST /kontrak/{id}/cover`:
 * - `x-cover-berkas-tersimpan: <n>` jumlah pekerjaan anggota yang kini
 *   ter-cover file bersama itu (tampil di berkas tiap anggota)
 * - `x-cover-berkas-gagal: 1` bila simpan gagal
 *
 * Backend lama (belum deploy) tidak mengirim header ini; `tersimpan`
 * menjadi `null` supaya frontend tidak mengklaim jumlah yang tidak diketahui.
 */
export interface CoverSimpanStatus {
    tersimpan: number | null
    gagal: boolean
}

export function parseCoverSimpanHeaders(headers: {
    get: (name: string) => string | null
}): CoverSimpanStatus {
    const raw = headers.get('x-cover-berkas-tersimpan')
    const parsed = raw === null ? Number.NaN : Number.parseInt(raw, 10)
    return {
        tersimpan: Number.isInteger(parsed) && parsed >= 0 ? parsed : null,
        gagal: headers.get('x-cover-berkas-gagal') === '1',
    }
}

export interface CoverToast {
    jenis: 'sukses' | 'peringatan' | 'netral'
    pesan: string
}

/** Pesan toast sesudah generate cover, jujur terhadap status simpan backend. */
export function pesanCoverKontrak(status: CoverSimpanStatus, totalPekerjaan: number): CoverToast {
    if (status.tersimpan === null) {
        return { jenis: 'netral', pesan: 'Cover kontrak dibuat' }
    }
    if (status.gagal || status.tersimpan < totalPekerjaan) {
        return {
            jenis: 'peringatan',
            pesan: `Cover kontrak dibuat dan diunduh, tetapi hanya tampil di berkas ${status.tersimpan} dari ${totalPekerjaan} pekerjaan`,
        }
    }
    return {
        jenis: 'sukses',
        pesan: `Cover kontrak dibuat sebagai satu file bersama dan tampil di berkas ${status.tersimpan} pekerjaan (menimpa cover sebelumnya)`,
    }
}

/** Ringkasan `POST /kontrak/cover/semua`: generate cover semua kontrak satu TA. */
export interface CoverSemuaRingkasan {
    tahun: number | null
    total_kontrak: number
    berhasil: number
    sebagian: number
    gagal: number
    dilewati_tanpa_pekerjaan: number
    total_pekerjaan_tersimpan: number
    errors: Array<{ nama: string; pesan: string }>
    errors_dipotong: number
}

/** Pesan toast sesudah generate cover semua kontrak, sesuai ringkasan backend. */
export function pesanCoverSemua(r: CoverSemuaRingkasan): CoverToast {
    const dasar = `${r.berhasil} dari ${r.total_kontrak} kontrak berhasil, cover bersama tampil di berkas ${r.total_pekerjaan_tersimpan} pekerjaan`
    const masalah: string[] = []
    if (r.sebagian > 0) masalah.push(`${r.sebagian} hanya sebagian`)
    if (r.gagal > 0) masalah.push(`${r.gagal} gagal`)
    if (r.dilewati_tanpa_pekerjaan > 0) {
        masalah.push(`${r.dilewati_tanpa_pekerjaan} dilewati tanpa pekerjaan`)
    }
    if (masalah.length === 0) {
        return { jenis: 'sukses', pesan: `Cover semua kontrak dibuat: ${dasar} (menimpa cover sebelumnya)` }
    }
    return {
        jenis: 'peringatan',
        pesan: `Cover semua kontrak selesai: ${dasar}; ${masalah.join(', ')}`,
    }
}
