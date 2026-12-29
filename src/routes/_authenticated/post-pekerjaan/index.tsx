import { createFileRoute, redirect } from '@tanstack/react-router'
import { REDIRECT_POST_PEKERJAAN } from '@/features/checklist/lib/checklist-gabungan'

/** Alamat lama diarahkan ke tabel gabungan pada menu Checklist Pekerjaan. */
export const Route = createFileRoute('/_authenticated/post-pekerjaan/')({
    beforeLoad: () => {
        throw redirect({ to: REDIRECT_POST_PEKERJAAN.to })
    },
})
