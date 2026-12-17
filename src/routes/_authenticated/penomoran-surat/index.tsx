import { createFileRoute, redirect } from '@tanstack/react-router'
import { REDIRECT_PENOMORAN_SURAT } from '@/features/penomoran/lib/penomoran'

/** Menu lama diarahkan ke menu Penomoran gabungan, terfilter modul surat. */
export const Route = createFileRoute('/_authenticated/penomoran-surat/')({
    beforeLoad: () => {
        throw redirect({
            to: REDIRECT_PENOMORAN_SURAT.to,
            search: { ...REDIRECT_PENOMORAN_SURAT.search },
        })
    },
})
