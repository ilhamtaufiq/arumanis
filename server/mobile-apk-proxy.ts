import type { Context } from 'hono'

/**
 * Info APK Android terbaru dari GitHub Release repo arumanis.
 *
 * Halaman /mobile memakai ini sebagai sumber utama tombol unduh, supaya
 * rilis APK baru cukup dilampirkan sebagai asset GitHub Release tanpa
 * mengubah pengaturan. URL upstream tetap satu konstanta ini — tidak
 * pernah dari query, untuk menghindari SSRF. Hasil (termasuk "belum ada
 * rilis") di-cache agar tidak menabrak rate limit API GitHub tanpa token.
 *
 * Syarat rilis: APK dilampirkan sebagai asset release, dan release bukan
 * draft/prerelease (endpoint `releases/latest` GitHub memang hanya
 * mengembalikan rilis stabil terbaru).
 */
export const MOBILE_APK_RELEASE_UPSTREAM_URL =
  'https://api.github.com/repos/ilhamtaufiq/arumanis/releases/latest'

const CACHE_MS = 15 * 60 * 1000
const TIMEOUT_MS = 10_000

export interface MobileApkInfo {
  available: boolean
  source: 'github-release' | null
  version: string | null
  file_name: string | null
  download_url: string | null
  size_bytes: number | null
  published_at: string | null
  release_url: string | null
}

const UNAVAILABLE: MobileApkInfo = {
  available: false,
  source: null,
  version: null,
  file_name: null,
  download_url: null,
  size_bytes: null,
  published_at: null,
  release_url: null,
}

interface GithubReleaseAsset {
  name?: unknown
  browser_download_url?: unknown
  size?: unknown
  state?: unknown
}

/**
 * Skor asset APK: universal paling diutamakan, lalu arm64, lalu APK
 * tanpa penanda arsitektur. Varian armeabi/x86 dan build debug
 * diturunkan prioritasnya, bukan dibuang — bila hanya itu yang ada,
 * tetap dipakai.
 */
function apkAssetScore(name: string): number {
  const lower = name.toLowerCase()
  let score = 0
  if (lower.includes('arumanis')) score += 4
  if (lower.includes('universal')) score += 8
  else if (lower.includes('arm64')) score += 6
  else if (lower.includes('armeabi') || lower.includes('x86')) score -= 6
  if (lower.includes('release')) score += 2
  if (lower.includes('debug')) score -= 8
  return score
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

/** Pilih asset .apk terbaik dari daftar asset sebuah GitHub Release. */
export function pickApkAsset(
  assets: unknown,
): { name: string; downloadUrl: string; sizeBytes: number | null } | null {
  if (!Array.isArray(assets)) return null
  const candidates = (assets as GithubReleaseAsset[])
    .filter(
      (asset) =>
        typeof asset?.name === 'string' &&
        asset.name.toLowerCase().endsWith('.apk') &&
        isHttpsUrl(asset.browser_download_url) &&
        asset.state !== 'starter',
    )
    .map((asset) => ({
      name: asset.name as string,
      downloadUrl: asset.browser_download_url as string,
      sizeBytes:
        typeof asset.size === 'number' && asset.size > 0 ? asset.size : null,
      score: apkAssetScore(asset.name as string),
    }))
    .sort((a, b) => b.score - a.score)
  const best = candidates[0]
  if (!best) return null
  return { name: best.name, downloadUrl: best.downloadUrl, sizeBytes: best.sizeBytes }
}

/** Ubah payload `releases/latest` GitHub menjadi info APK halaman /mobile. */
export function mobileApkInfoFromRelease(payload: unknown): MobileApkInfo {
  if (!payload || typeof payload !== 'object') return UNAVAILABLE
  const release = payload as Record<string, unknown>
  if (release.draft === true || release.prerelease === true) return UNAVAILABLE
  const asset = pickApkAsset(release.assets)
  if (!asset) return UNAVAILABLE
  return {
    available: true,
    source: 'github-release',
    version: typeof release.tag_name === 'string' ? release.tag_name : null,
    file_name: asset.name,
    download_url: asset.downloadUrl,
    size_bytes: asset.sizeBytes,
    published_at:
      typeof release.published_at === 'string' ? release.published_at : null,
    release_url: isHttpsUrl(release.html_url) ? release.html_url : null,
  }
}

let cache: { info: MobileApkInfo; fetchedAt: number } | null = null

export function resetMobileApkCache(): void {
  cache = null
}

export async function proxyMobileApk(
  c: Context,
  options?: { fetchImpl?: typeof fetch; now?: () => number },
): Promise<Response> {
  const now = options?.now ?? Date.now
  if (cache && now() - cache.fetchedAt < CACHE_MS) {
    return c.json(cache.info, 200, {
      'Cache-Control': 'public, max-age=900',
      'X-Mobile-Apk-Cache': 'hit',
    })
  }

  let info: MobileApkInfo = UNAVAILABLE
  try {
    const fetchImpl = options?.fetchImpl ?? fetch
    const response = await fetchImpl(MOBILE_APK_RELEASE_UPSTREAM_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent':
          'arumanis-mobile/1.0 (+https://arumanis.cianjur.space/mobile)',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.ok) {
      info = mobileApkInfoFromRelease(await response.json())
    } else if (response.status !== 404) {
      // 404 = belum ada rilis stabil, keadaan normal sebelum rilis pertama.
      console.error('[BFF] GitHub Release upstream status:', response.status)
    }
  } catch (error) {
    // Halaman /mobile jatuh ke URL cadangan di pengaturan bila ini gagal,
    // jadi kegagalan upstream dijawab available:false, bukan 502.
    console.error('[BFF] GitHub Release fetch failed:', error)
  }

  cache = { info, fetchedAt: now() }
  return c.json(info, 200, {
    'Cache-Control': 'public, max-age=900',
    'X-Mobile-Apk-Cache': 'miss',
  })
}
