/**
 * Waktu relatif ringkas ala feed utas: "baru saja", "5 mnt", "3 jam",
 * "2 hari", lalu tanggal singkat untuk yang lebih lama dari seminggu.
 */
export function waktuRelatif(iso?: string | null, sekarang: Date = new Date()): string {
    if (!iso) return ''
    const tanggal = new Date(iso)
    if (Number.isNaN(tanggal.getTime())) return ''

    const selisihDetik = Math.floor((sekarang.getTime() - tanggal.getTime()) / 1000)
    if (selisihDetik < 60) return 'baru saja'
    const menit = Math.floor(selisihDetik / 60)
    if (menit < 60) return `${menit} mnt`
    const jam = Math.floor(menit / 60)
    if (jam < 24) return `${jam} jam`
    const hari = Math.floor(jam / 24)
    if (hari < 7) return `${hari} hari`
    return tanggal.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
}

/** Tanggal-waktu lengkap untuk tooltip/atribut title. */
export function waktuLengkap(iso?: string | null): string {
    if (!iso) return ''
    const tanggal = new Date(iso)
    return Number.isNaN(tanggal.getTime())
        ? ''
        : tanggal.toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
}
