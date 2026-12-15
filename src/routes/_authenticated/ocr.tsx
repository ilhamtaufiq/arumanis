import { createFileRoute } from '@tanstack/react-router'
import OcrPage from '@/features/ocr/OcrPage'

export const Route = createFileRoute('/_authenticated/ocr')({
    component: OcrPage,
})
