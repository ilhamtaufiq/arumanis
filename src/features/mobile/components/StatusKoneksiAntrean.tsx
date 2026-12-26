import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CloudOff, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { toast } from 'sonner'
import { clearStaleError, readStaleError } from '@/lib/app-cache'
import { antreanUpload, type ItemAntrean } from '../lib/antrean-upload'
import { useOnline } from '../lib/koneksi'
import { MOBILE_CONTAINER_CLASS } from './MobileShell'

function teksStatus(item: ItemAntrean, online: boolean): string {
    if (item.status === 'mengirim') return 'Sedang mengirim…'
    if (item.perluKonfirmasi) return 'Pengiriman terputus, perlu diperiksa'
    if (item.status === 'gagal') return 'Gagal terkirim, akan dicoba lagi saat online'
    return online ? 'Menunggu dikirim' : 'Menunggu koneksi'
}

/**
 * Banner offline + daftar antrean upload untuk seluruh layar /m.
 * Saat koneksi kembali, antrean dikirim otomatis; pengguna juga bisa
 * mengirim ulang atau menghapus item secara manual.
 */
export function StatusKoneksiAntrean() {
    const online = useOnline()
    const qc = useQueryClient()
    const [items, setItems] = useState<ItemAntrean[]>([])
    const [staleError, setStaleError] = useState(() => readStaleError())

    useEffect(() => {
        const antrean = antreanUpload()
        let aktif = true
        const berhentiDaftar = antrean.berlangganan((daftar) => {
            if (aktif) setItems(daftar)
        })
        const berhentiSukses = antrean.saatSukses((item) => {
            toast.success(`Terkirim dari antrean: ${item.label}`)
            void qc.invalidateQueries({ queryKey: ['mobile-proyek-detail'] })
            void qc.invalidateQueries({ queryKey: ['foto'] })
        })
        void (async () => {
            await antrean.pulihkan()
            if (aktif) setItems(await antrean.daftar())
            if (navigator.onLine) await antrean.proses()
        })()
        return () => {
            aktif = false
            berhentiDaftar()
            berhentiSukses()
        }
    }, [qc])

    // Retry otomatis begitu koneksi kembali.
    useEffect(() => {
        if (online) void antreanUpload().proses()
    }, [online])

    if (online && items.length === 0 && !staleError) return null

    return (
        <div className={`${MOBILE_CONTAINER_CLASS} flex flex-col gap-2 px-4 pt-3`}>
            {staleError ? (
                <p
                    role="status"
                    className="flex items-start justify-between gap-2 rounded-[22px] bg-card px-4 py-3 text-sm shadow-[0_3px_12px_rgba(20,20,20,0.06)]"
                >
                    <span>
                        <strong>Diagnostik pemulihan:</strong>{' '}
                        <span className="break-all">{staleError.message}</span>
                    </span>
                    <button
                        type="button"
                        aria-label="Tutup diagnostik pemulihan"
                        className="shrink-0 font-bold text-muted-foreground"
                        onClick={() => {
                            clearStaleError()
                            setStaleError(null)
                        }}
                    >
                        Tutup
                    </button>
                </p>
            ) : null}
            {!online ? (
                <p
                    role="status"
                    className="flex items-start gap-2 rounded-[22px] bg-card px-4 py-3 text-sm shadow-[0_3px_12px_rgba(20,20,20,0.06)]"
                >
                    <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span>
                        <strong>Anda sedang offline.</strong> Foto pekerjaan yang disimpan akan
                        masuk antrean dan terkirim otomatis saat online lagi.
                    </span>
                </p>
            ) : null}

            {items.length > 0 ? (
                <section aria-label="Antrean upload" className="rounded-[22px] bg-card px-4 py-3 shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
                    <h2 className="flex items-center gap-2 text-sm font-bold">
                        <UploadCloud className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        Antrean upload ({items.length})
                    </h2>
                    <ul className="mt-2 flex flex-col divide-y divide-border">
                        {items.map((item) => (
                            <li key={item.id} className="flex flex-col gap-1 py-2.5">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium">{item.label}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {teksStatus(item, online)}
                                            {item.percobaan > 0 ? ` · percobaan ke-${item.percobaan}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={!online || item.status === 'mengirim'}
                                            onClick={() => void antreanUpload().kirimUlang(item.id)}
                                            className="flex min-h-10 items-center gap-1 rounded-full bg-primary-container px-3.5 text-xs font-bold text-on-primary-container disabled:opacity-40"
                                        >
                                            {item.status === 'mengirim' ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                            ) : (
                                                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                                            )}
                                            Kirim ulang
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Hapus dari antrean: ${item.label}`}
                                            disabled={item.status === 'mengirim'}
                                            onClick={() => {
                                                if (window.confirm(`Hapus "${item.label}" dari antrean? Isinya tidak akan terkirim.`)) {
                                                    void antreanUpload().hapus(item.id)
                                                }
                                            }}
                                            className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground disabled:opacity-40"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden />
                                        </button>
                                    </div>
                                </div>
                                {item.galatTerakhir && item.status !== 'mengirim' ? (
                                    <p className="text-xs text-error">{item.galatTerakhir}</p>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}
        </div>
    )
}
