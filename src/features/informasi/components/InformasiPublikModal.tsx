import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarRange, ChevronLeft, ChevronRight, Globe, Megaphone } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { PublikasiContent } from '@/features/publikasi/components/PublikasiContent'
import { getInformasiPublik } from '../api'
import { isiToHtml, kategoriInfo, kunciModalPublik, rentangTampil } from '../lib/informasi-helpers'

const KUNCI_STORAGE = 'arumanis-informasi-publik-ditutup'

function bacaDitutup(): Set<string> {
    try {
        const mentah = window.localStorage.getItem(KUNCI_STORAGE)
        const daftar = mentah ? (JSON.parse(mentah) as unknown) : []
        return new Set(Array.isArray(daftar) ? daftar.filter((v): v is string => typeof v === 'string') : [])
    } catch {
        return new Set()
    }
}

function simpanDitutup(kunci: Set<string>) {
    try {
        // Batasi ingatan agar tidak tumbuh tanpa akhir.
        window.localStorage.setItem(KUNCI_STORAGE, JSON.stringify([...kunci].slice(-50)))
    } catch {
        // Penyimpanan tidak tersedia (mode privat dsb.): modal tetap bisa ditutup sesi ini.
    }
}

/**
 * Modal informasi publik di halaman depan. Hanya menampilkan informasi yang
 * admin tandai tampil publik, terbit, dan dalam rentang tampil (disaring
 * server). Yang sudah ditutup diingat per id+updated_at, jadi tidak muncul
 * berulang, tetapi informasi baru atau yang disunting muncul lagi.
 */
export function InformasiPublikModal() {
    const { data } = useQuery({
        queryKey: ['informasi-publik'],
        queryFn: getInformasiPublik,
        staleTime: 5 * 60_000,
        retry: 1,
    })
    const [ditutup, setDitutup] = useState<Set<string>>(() => bacaDitutup())
    const [indeks, setIndeks] = useState(0)
    const [selesai, setSelesai] = useState(false)

    const tampil = useMemo(
        () => (data?.data ?? []).filter((item) => !ditutup.has(kunciModalPublik(item))),
        [data, ditutup],
    )
    const item = tampil[Math.min(indeks, Math.max(tampil.length - 1, 0))]

    if (selesai || !item) return null

    const info = kategoriInfo(item.kategori)
    const rentang = rentangTampil(item)

    const tutupSemua = () => {
        const baru = new Set(ditutup)
        for (const t of tampil) baru.add(kunciModalPublik(t))
        setDitutup(baru)
        simpanDitutup(baru)
        setSelesai(true)
    }

    return (
        <Dialog open onOpenChange={(open) => !open && tutupSemua()}>
            <DialogContent className="landing-v2 max-h-[88dvh] overflow-y-auto rounded-3xl border-orange-200/70 bg-[#fdf8f1] text-neutral-800 shadow-2xl sm:max-w-2xl">
                <DialogHeader className="space-y-3 text-left">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge className={info.tone}>{info.label}</Badge>
                        <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700">
                            <Globe className="mr-1 h-3 w-3" aria-hidden />
                            Informasi publik
                        </Badge>
                        {tampil.length > 1 && (
                            <span className="text-xs text-muted-foreground">
                                {Math.min(indeks + 1, tampil.length)} dari {tampil.length}
                            </span>
                        )}
                    </div>
                    <DialogTitle className="flex items-start gap-2 text-xl leading-snug text-neutral-900 sm:text-2xl">
                        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-orange-100 text-orange-600"><Megaphone className="h-5 w-5" aria-hidden /></span>
                        {item.judul}
                    </DialogTitle>
                    {rentang && (
                        <DialogDescription className="flex items-center gap-1.5 text-neutral-500">
                            <CalendarRange className="h-3.5 w-3.5" aria-hidden />
                            {rentang}
                        </DialogDescription>
                    )}
                </DialogHeader>

                <PublikasiContent html={isiToHtml(item.isi)} />

                <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
                    <div className="flex gap-1">
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="rounded-full border-orange-200 bg-white text-neutral-700 hover:bg-orange-50"
                            disabled={indeks <= 0}
                            onClick={() => setIndeks((i) => Math.max(i - 1, 0))}
                            aria-label="Informasi sebelumnya"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="rounded-full border-orange-200 bg-white text-neutral-700 hover:bg-orange-50"
                            disabled={indeks >= tampil.length - 1}
                            onClick={() => setIndeks((i) => Math.min(i + 1, tampil.length - 1))}
                            aria-label="Informasi berikutnya"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                    <Button type="button" onClick={tutupSemua} className="rounded-full bg-orange-600 px-5 text-white hover:bg-orange-700">
                        Mengerti, tutup
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
