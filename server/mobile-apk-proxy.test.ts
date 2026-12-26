import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MOBILE_APK_RELEASE_UPSTREAM_URL,
  mobileApkInfoFromRelease,
  pickApkAsset,
  proxyMobileApk,
  resetMobileApkCache,
  type MobileApkInfo,
} from './mobile-apk-proxy.ts'

const RELEASE = {
  tag_name: 'v1.2.0',
  draft: false,
  prerelease: false,
  published_at: '2026-12-26T05:00:00Z',
  html_url: 'https://github.com/ilhamtaufiq/arumanis/releases/tag/v1.2.0',
  assets: [
    {
      name: 'arumanis-1.2.0-armeabi-v7a.apk',
      browser_download_url:
        'https://github.com/ilhamtaufiq/arumanis/releases/download/v1.2.0/arumanis-1.2.0-armeabi-v7a.apk',
      size: 8_000_000,
      state: 'uploaded',
    },
    {
      name: 'arumanis-1.2.0-universal.apk',
      browser_download_url:
        'https://github.com/ilhamtaufiq/arumanis/releases/download/v1.2.0/arumanis-1.2.0-universal.apk',
      size: 12_500_000,
      state: 'uploaded',
    },
    {
      name: 'checksums.txt',
      browser_download_url:
        'https://github.com/ilhamtaufiq/arumanis/releases/download/v1.2.0/checksums.txt',
      size: 128,
      state: 'uploaded',
    },
  ],
}

function appWith(fetchImpl: typeof fetch, now?: () => number) {
  const app = new Hono()
  app.get('/bff/mobile-apk', (c) => proxyMobileApk(c, { fetchImpl, now }))
  return app
}

describe('mobile-apk-proxy', () => {
  beforeEach(() => resetMobileApkCache())

  it('memilih APK universal di atas varian arsitektur lain', () => {
    const asset = pickApkAsset(RELEASE.assets)
    expect(asset?.name).toBe('arumanis-1.2.0-universal.apk')
    expect(asset?.sizeBytes).toBe(12_500_000)
  })

  it('memilih arm64 di atas armeabi dan debug paling akhir', () => {
    const asset = pickApkAsset([
      { name: 'app-debug.apk', browser_download_url: 'https://x.test/a.apk' },
      { name: 'app-armeabi-v7a.apk', browser_download_url: 'https://x.test/b.apk' },
      { name: 'app-arm64-v8a.apk', browser_download_url: 'https://x.test/c.apk' },
    ])
    expect(asset?.name).toBe('app-arm64-v8a.apk')
  })

  it('menolak asset bukan APK dan URL bukan https', () => {
    expect(
      pickApkAsset([
        { name: 'arumanis.zip', browser_download_url: 'https://x.test/a.zip' },
        { name: 'arumanis.apk', browser_download_url: 'http://x.test/a.apk' },
      ]),
    ).toBeNull()
  })

  it('rilis tanpa APK, draft, dan prerelease berarti belum tersedia', () => {
    expect(mobileApkInfoFromRelease({ ...RELEASE, assets: [] }).available).toBe(false)
    expect(mobileApkInfoFromRelease({ ...RELEASE, draft: true }).available).toBe(false)
    expect(mobileApkInfoFromRelease({ ...RELEASE, prerelease: true }).available).toBe(false)
    expect(mobileApkInfoFromRelease(null).available).toBe(false)
  })

  it('mengembalikan versi, ukuran, dan URL unduh dari rilis terbaru', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify(RELEASE), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    )
    const res = await appWith(fetchImpl as typeof fetch).request('/bff/mobile-apk')
    expect(res.status).toBe(200)
    const body = (await res.json()) as MobileApkInfo
    expect(body.available).toBe(true)
    expect(body.source).toBe('github-release')
    expect(body.version).toBe('v1.2.0')
    expect(body.download_url).toContain('arumanis-1.2.0-universal.apk')
    expect(body.size_bytes).toBe(12_500_000)
    const [url] = fetchImpl.mock.calls[0] as unknown as [string]
    expect(url).toBe(MOBILE_APK_RELEASE_UPSTREAM_URL)
  })

  it('404 belum ada rilis dijawab available:false agar halaman memakai cadangan', async () => {
    const fetchImpl = vi.fn(async () => new Response('Not Found', { status: 404 }))
    const res = await appWith(fetchImpl as typeof fetch).request('/bff/mobile-apk')
    expect(res.status).toBe(200)
    expect(((await res.json()) as MobileApkInfo).available).toBe(false)
  })

  it('GitHub tidak terjangkau dijawab available:false, bukan 502', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('network down')
    })
    const res = await appWith(fetchImpl as typeof fetch).request('/bff/mobile-apk')
    expect(res.status).toBe(200)
    expect(((await res.json()) as MobileApkInfo).available).toBe(false)
  })

  it('memakai cache 15 menit', async () => {
    const fetchImpl = vi.fn(
      async () => new Response(JSON.stringify(RELEASE), { status: 200 }),
    )
    let now = 1_000_000
    const app = appWith(fetchImpl as typeof fetch, () => now)
    await app.request('/bff/mobile-apk')
    now += 10 * 60 * 1000
    const res = await app.request('/bff/mobile-apk')
    expect(res.headers.get('x-mobile-apk-cache')).toBe('hit')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})
