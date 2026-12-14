import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { updatePekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { PekerjaanTagSelect } from '@/features/pekerjaan/components/PekerjaanTagSelect'
import type { Tag } from '@/features/pekerjaan/types'
import { gayaPillTag, pisahPillTag, toggleFilterTag, useDaftarTagPlus } from '@/features/plus/tags-plus'

/**
 * Tags pekerjaan arumanis+: model sama dengan klasik (daftar tag global
 * GET /tags, melekat lewat PUT /pekerjaan/:id { tag_ids }). Daftar tag
 * tidak punya dimensi bidang, jadi pemilih/filter diberi badge
 * "Seluruh bidang"; paket yang ditampilkan/diedit tetap ter-scope bidang
 * oleh halaman daftar dan gerbang detail.
 */

/** Pill tag baca-saja untuk baris daftar paket. */
export function PlusTagPills({ tags }: { tags?: Tag[] | null }) {
    if (!tags || tags.length === 0) return null
    const { tampil, sisa } = pisahPillTag(tags)
    return (
        <span className='plus-tag-pills' aria-label={`Tag: ${tags.map((t) => t.name).join(', ')}`}>
            {tampil.map((tag) => (
                <span key={tag.id} className='plus-tag-pill' style={gayaPillTag(tag)}>
                    {tag.name}
                </span>
            ))}
            {sisa > 0 ? (
                <span className='plus-tag-pill plus-tag-pill-sisa' title={tags.slice(tampil.length).map((t) => t.name).join(', ')}>
                    +{sisa}
                </span>
            ) : null}
        </span>
    )
}

/** Baris filter tag tunggal, terintegrasi dengan filter bar daftar. */
export function PlusFilterTag({
    aktif,
    onUbah,
}: {
    aktif: number | undefined
    onUbah: (tagId: number | undefined) => void
}) {
    const { data, isLoading, isError } = useDaftarTagPlus()
    const daftar = data?.data ?? []
    if (isLoading) {
        return (
            <div className='plus-list-bar plus-list-bar-tag'>
                <span className='plus-filter-label'>Tag</span>
                <span className='plus-chip muted'>Memuat tag…</span>
            </div>
        )
    }
    if (isError || daftar.length === 0) return null
    return (
        <div className='plus-list-bar plus-list-bar-tag'>
            <span className='plus-filter-label'>
                Tag <span className='plus-chip muted' title='Daftar tag dipakai bersama semua bidang'>Seluruh bidang</span>
            </span>
            <div className='plus-filter-chips' role='group' aria-label='Filter tag pekerjaan'>
                {daftar.map((tag) => (
                    <button
                        type='button'
                        key={tag.id}
                        onClick={() => onUbah(toggleFilterTag(aktif, tag.id))}
                        className={`plus-chip plus-chip-btn${aktif === tag.id ? ' ok' : ''}`}
                        aria-pressed={aktif === tag.id}
                        title={aktif === tag.id ? `Lepas filter tag ${tag.name}` : `Hanya paket bertag ${tag.name}`}
                    >
                        <span
                            className='plus-tag-dot'
                            style={{ backgroundColor: tag.color || '#6B7280' }}
                            aria-hidden='true'
                        />
                        {tag.name}
                    </button>
                ))}
            </div>
        </div>
    )
}

/**
 * Editor tag di detail paket: memakai pemilih klasik yang sama
 * (pilih/buat tag baru), disimpan lewat PUT /pekerjaan/:id { tag_ids }.
 * Hanya dirender setelah gerbang bidang detail lolos.
 */
export function PlusTagEditor({
    pekerjaanId,
    selectedTags,
}: {
    pekerjaanId: number
    selectedTags: Tag[]
}) {
    const queryClient = useQueryClient()
    const simpan = useMutation({
        mutationFn: (tags: Tag[]) =>
            updatePekerjaan(pekerjaanId, { tag_ids: tags.map((tag) => tag.id) }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['pekerjaan', String(pekerjaanId)] })
            void queryClient.invalidateQueries({ queryKey: ['plus-pekerjaan-list'] })
            toast.success('Tags pekerjaan diperbarui')
        },
        onError: (e: Error) => toast.error(e.message || 'Tags gagal diperbarui'),
    })

    return (
        <section className='plus-card'>
            <h2>
                Tags pekerjaan{' '}
                <span className='plus-chip muted' title='Daftar tag dipakai bersama semua bidang'>
                    Seluruh bidang
                </span>
            </h2>
            <p className='plus-hint'>
                Label bebas untuk mengelompokkan paket, sama seperti di Arumanis klasik. Klik + Tag
                untuk memilih tag yang ada atau membuat tag baru; perubahan langsung tersimpan.
            </p>
            <PekerjaanTagSelect
                selectedTags={selectedTags}
                disabled={simpan.isPending}
                onChange={(tags) => simpan.mutate(tags)}
            />
            {selectedTags.length === 0 ? (
                <p className='plus-hint'>Paket ini belum memiliki tag.</p>
            ) : null}
        </section>
    )
}
