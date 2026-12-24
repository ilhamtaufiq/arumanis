/**
 * Status simpan cover kontrak ke berkas pekerjaan, dibaca dari header
 * respons `POST /kontrak/{id}/cover`:
 * - `x-cover-berkas-tersimpan: <n>` jumlah pekerjaan yang berkasnya tersimpan
 * - `x-cover-berkas-gagal: 1` bila simpan gagal atau hanya sebagian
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
            pesan: `Cover kontrak dibuat dan diunduh, tetapi hanya tersimpan di berkas ${status.tersimpan} dari ${totalPekerjaan} pekerjaan`,
        }
    }
    return {
        jenis: 'sukses',
        pesan: `Cover kontrak dibuat dan disimpan di berkas ${status.tersimpan} pekerjaan (menimpa cover sebelumnya)`,
    }
}
