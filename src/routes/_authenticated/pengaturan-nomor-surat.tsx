import { createFileRoute, redirect } from '@tanstack/react-router'
import { REDIRECT_PENGATURAN_NOMOR_SURAT } from '@/features/penomoran/lib/penomoran'

/** Menu lama diarahkan ke tab Jenis Dokumen pada menu Penomoran gabungan. */
export const Route = createFileRoute('/_authenticated/pengaturan-nomor-surat')({
    beforeLoad: () => {
        throw redirect({
            to: REDIRECT_PENGATURAN_NOMOR_SURAT.to,
            search: { ...REDIRECT_PENGATURAN_NOMOR_SURAT.search },
        })
    },
})
