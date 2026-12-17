import { createFileRoute } from '@tanstack/react-router'
import PenomoranPage from '@/features/penomoran/components/PenomoranPage'
import { parseModulPenomoran, parseTabPenomoran } from '@/features/penomoran/lib/penomoran'

export const Route = createFileRoute('/_authenticated/penomoran')({
    validateSearch: (search: Record<string, unknown>) => ({
        tab:
            parseTabPenomoran(search.tab) === 'daftar'
                ? undefined
                : (parseTabPenomoran(search.tab) as 'jenis' | 'pengaturan'),
        modul: parseModulPenomoran(search.modul),
    }),
    component: PenomoranPage,
})
