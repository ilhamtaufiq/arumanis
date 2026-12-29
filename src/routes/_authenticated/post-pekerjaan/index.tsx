import { createFileRoute, redirect } from '@tanstack/react-router'
import { REDIRECT_POST_PEKERJAAN } from '@/features/checklist/lib/checklist-tab'

/** Alamat lama diarahkan ke tab Post Pekerjaan pada menu Checklist Pekerjaan. */
export const Route = createFileRoute('/_authenticated/post-pekerjaan/')({
    beforeLoad: () => {
        throw redirect({
            to: REDIRECT_POST_PEKERJAAN.to,
            search: { ...REDIRECT_POST_PEKERJAAN.search },
        })
    },
})
