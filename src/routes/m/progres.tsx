import { createFileRoute } from '@tanstack/react-router'
import { ProgresScreen, type KelompokProgres } from '@/features/mobile/screens/ProgresScreen'

const FILTER_VALID: KelompokProgres[] = ['semua', 'tertinggal', 'sesuai', 'selesai']

export const Route = createFileRoute('/m/progres')({
    // Tautan dari Beranda (Status paket) membuka filter Tertinggal langsung.
    validateSearch: (search: Record<string, unknown>): { filter?: KelompokProgres } => ({
        filter: FILTER_VALID.includes(search.filter as KelompokProgres)
            ? (search.filter as KelompokProgres)
            : undefined,
    }),
    component: function ProgresRoute() {
        const { filter } = Route.useSearch()
        return <ProgresScreen filterAwal={filter} />
    },
})
