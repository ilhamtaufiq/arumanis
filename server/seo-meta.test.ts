import { describe, expect, it } from 'bun:test'
import { buildMetaTags } from './seo-meta.ts'

const meta = {
  title: 'Judul',
  description: 'Deskripsi',
  image: 'https://arumanis.cianjur.space/cover.jpg',
  url: 'https://arumanis.cianjur.space/',
}

describe('buildMetaTags twitter', () => {
  it('memakai atribut name agar dibaca crawler X', () => {
    const tags = buildMetaTags(meta)

    expect(tags).toContain('<meta name="twitter:card"')
    expect(tags).toContain('<meta name="twitter:title" content="Judul"')
    expect(tags).not.toContain('property="twitter:')
  })

  it('mencantumkan akun @arumanis_space sebagai twitter:site dan twitter:creator', () => {
    const tags = buildMetaTags(meta)

    expect(tags).toContain('<meta name="twitter:site" content="@arumanis_space"')
    expect(tags).toContain('<meta name="twitter:creator" content="@arumanis_space"')
  })
})

describe('filter publikasi publik untuk OG/SEO', () => {
  it('hanya artikel terbit non-internal yang publik', async () => {
    const { isPublicBlogPost } = await import('./seo-meta.ts')

    expect(isPublicBlogPost({ is_published: true, is_internal: false })).toBe(true)
    expect(isPublicBlogPost({ is_published: true, is_internal: true })).toBe(false)
    expect(isPublicBlogPost({ is_published: false, is_internal: false })).toBe(false)
    expect(isPublicBlogPost({})).toBe(false)
    expect(isPublicBlogPost(null)).toBe(false)
    expect(isPublicBlogPost(undefined)).toBe(false)
  })

  it('meta artikel internal/draft tidak memuat judul, ringkasan, atau cover', async () => {
    const { buildPublikasiHtml } = await import('./seo-meta.ts')
    const indexHtml = '<html><head><title>arumanis</title></head><body></body></html>'
    const asli = globalThis.fetch
    try {
      for (const post of [
        { is_published: true, is_internal: true },
        { is_published: false, is_internal: false },
      ]) {
        globalThis.fetch = (async () =>
          new Response(
            JSON.stringify({
              data: {
                ...post,
                title: 'Judul Rahasia Internal',
                content: '<p>Ringkasan rahasia</p>',
                cover_image: '/storage/9/cover-rahasia.jpg',
              },
            }),
            { headers: { 'Content-Type': 'application/json' } },
          )) as typeof fetch

        const html = await buildPublikasiHtml('artikel-rahasia', '/publikasi/artikel-rahasia', indexHtml)
        expect(html).not.toContain('Judul Rahasia Internal')
        expect(html).not.toContain('Ringkasan rahasia')
        expect(html).not.toContain('cover-rahasia')
        expect(html).toContain('noindex, nofollow')
      }

      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            data: {
              is_published: true,
              is_internal: false,
              title: 'Judul Publik',
              content: '<p>Ringkasan publik</p>',
              cover_image: '/storage/9/cover-publik.jpg',
            },
          }),
          { headers: { 'Content-Type': 'application/json' } },
        )) as typeof fetch

      const html = await buildPublikasiHtml('artikel-publik', '/publikasi/artikel-publik', indexHtml)
      expect(html).toContain('Judul Publik')
      expect(html).toContain('cover-publik')
    } finally {
      globalThis.fetch = asli
    }
  })
})
