import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusJurnal } from '@/features/plus/PlusJurnal'
import type { PlusJurnalSearch } from '@/features/plus/PlusJurnal'

/** Jurnal Kegiatan di arumanis+ (SKP pribadi); periode dan tampilan di URL. */
export const Route = createFileRoute('/plus_/jurnal-kegiatan')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusJurnalSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        tahun: typeof search.tahun === 'number' && search.tahun > 2000 ? search.tahun : undefined,
        bulan:
            typeof search.bulan === 'number' && search.bulan >= 1 && search.bulan <= 12
                ? search.bulan
                : undefined,
        view: search.view === 'list' || search.view === 'calendar' ? search.view : undefined,
    }),
    component: PlusJurnalRoute,
})

function PlusJurnalRoute() {
    const search = Route.useSearch()
    return <PlusJurnal search={search} />
}
