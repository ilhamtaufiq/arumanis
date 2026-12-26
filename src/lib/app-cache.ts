export const BUILD_ID_STORAGE_KEY = 'arumanis-app-build-id'
export const DISMISSED_BUILD_ID_KEY = 'arumanis-dismissed-build-id'
export const RELOAD_PENDING_KEY = 'arumanis-reload-pending'
export const RELOAD_LOCK_KEY = 'arumanis-reload-lock'
export const RELOAD_ATTEMPT_KEY = 'arumanis-reload-attempt'

const RELOAD_LOCK_TTL_MS = 12_000
export const MAX_AUTO_RELOAD_ATTEMPTS = 3

/**
 * Umur maksimum flag reload pending. Flag menyimpan timestamp mulai reload;
 * lewat dari ini flag dianggap sisa reload yang tidak selesai dan dibersihkan,
 * supaya overlay update tidak menutupi aplikasi selamanya di tab yang sama.
 */
export const RELOAD_PENDING_TTL_MS = 15_000

/**
 * Batas menunggu reload pemulihan error benar-benar berpindah halaman.
 * Lewat dari ini halaman error ditampilkan lagi, bukan overlay tanpa akhir.
 */
export const RELOAD_RECOVERY_TIMEOUT_MS = 12_000

/** Halaman dianggap sehat bila berjalan selama ini tanpa error aset. Baru setelah itu penghitung reload direset. */
const HEALTHY_AFTER_MS = 15_000

/** Sudah ada error aset di halaman ini. Penghitung reload tidak boleh direset. */
let staleErrorSeen = false

export type AppBuildInfo = {
    version: string
    buildId: string
    builtAt: string
}

const CHUNK_ERROR_PATTERNS = [
    'failed to fetch dynamically imported module',
    'importing a module script failed',
    'chunkloaderror',
    'loading chunk',
    'loading css chunk',
    'dynamically imported module',
    'unable to preload css',
    'outdated optimize dep',
]

const ASSET_ERROR_PATTERNS = [
    ...CHUNK_ERROR_PATTERNS,
    'mime type',
    'module script',
    'stylesheet',
    'text/html', // server returned HTML instead of JS (stale asset path)
]

export function getEmbeddedBuildInfo(): AppBuildInfo {
    return {
        version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0',
        buildId: typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev',
        builtAt: '',
    }
}

/**
 * Reads the build info that was injected into the served index.html via <meta> tags.
 */
export function getServedBuildInfoFromDOM(): AppBuildInfo | null {
    if (typeof document === 'undefined') return null

    const metaBuildId = document.querySelector<HTMLMetaElement>('meta[name="app-build-id"]')?.content
    if (!metaBuildId) return null

    return {
        version: document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content || '0.0.0',
        buildId: metaBuildId,
        builtAt: document.querySelector<HTMLMetaElement>('meta[name="app-built-at"]')?.content || '',
    }
}

export function isChunkLoadError(error: unknown): boolean {
    return matchesErrorPatterns(error, CHUNK_ERROR_PATTERNS)
}

export function isAssetLoadError(error: unknown): boolean {
    return matchesErrorPatterns(error, ASSET_ERROR_PATTERNS)
}

function matchesErrorPatterns(error: unknown, patterns: string[]): boolean {
    const message = error instanceof Error
        ? `${error.name} ${error.message}`
        : String(error)

    const normalized = message.toLowerCase()
    return patterns.some((pattern) => normalized.includes(pattern))
}

export function isReloadPending(): boolean {
    if (typeof sessionStorage === 'undefined') {
        return false
    }

    const value = sessionStorage.getItem(RELOAD_PENDING_KEY)
    if (!value) {
        return false
    }

    // Format lama bernilai persis '1' tanpa timestamp. Nilai itu terbaca
    // sebagai timestamp yang sangat lama, jadi ikut kedaluwarsa di bawah dan
    // tab yang sudah nyangkut overlay-nya sembuh pada muatan berikutnya.
    const startedAt = Number(value)
    const age = Date.now() - startedAt
    if (!Number.isFinite(startedAt) || startedAt <= 0 || age < 0 || age > RELOAD_PENDING_TTL_MS) {
        clearReloadPending()
        return false
    }

    return true
}

export function markReloadPending(): void {
    sessionStorage.setItem(RELOAD_PENDING_KEY, String(Date.now()))
}

export function clearReloadPending(): void {
    sessionStorage.removeItem(RELOAD_PENDING_KEY)
}

/**
 * Dipanggil saat aplikasi berhasil termuat. Flag pending hanya untuk masa
 * transisi reload, jadi langsung dihapus agar versi baru langsung terlihat.
 * Penghitung attempt dan lock sengaja tidak disentuh di sini; keduanya baru
 * direset setelah halaman sehat, supaya perlindungan loop reload tetap utuh.
 */
export function clearReloadPendingOnBoot(): void {
    clearReloadPending()
}

export function getReloadAttemptCount(): number {
    return Number(sessionStorage.getItem(RELOAD_ATTEMPT_KEY) || '0')
}

export function incrementReloadAttempt(): number {
    const next = getReloadAttemptCount() + 1
    sessionStorage.setItem(RELOAD_ATTEMPT_KEY, String(next))
    return next
}

export function clearReloadAttemptState(): void {
    sessionStorage.removeItem(RELOAD_ATTEMPT_KEY)
    sessionStorage.removeItem(RELOAD_LOCK_KEY)
    clearReloadPending()
}

export function beginHardReload(): boolean {
    const lockValue = sessionStorage.getItem(RELOAD_LOCK_KEY)
    if (lockValue) {
        const lockTime = Number(lockValue)
        if (Number.isFinite(lockTime) && Date.now() - lockTime < RELOAD_LOCK_TTL_MS) {
            return false
        }
    }

    sessionStorage.setItem(RELOAD_LOCK_KEY, String(Date.now()))
    return true
}

export async function fetchRemoteBuildInfo(): Promise<AppBuildInfo | null> {
    try {
        const url = `/version.json?_=${Date.now()}&v=${getEmbeddedBuildInfo().buildId}`
        const response = await fetch(url, {
            cache: 'reload',
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                Pragma: 'no-cache',
            },
        })

        if (!response.ok) {
            return null
        }

        const data = await response.json() as Partial<AppBuildInfo>
        if (!data.buildId) {
            return null
        }

        return {
            version: data.version || '0.0.0',
            buildId: data.buildId,
            builtAt: data.builtAt || '',
        }
    } catch {
        return null
    }
}

export function hasNewBuildAvailable(
    embedded: AppBuildInfo,
    remote: AppBuildInfo,
): boolean {
    if (import.meta.env.DEV) {
        return false
    }

    if (!remote.buildId || remote.buildId === 'dev') {
        return false
    }

    return embedded.buildId !== remote.buildId
}

/**
 * Keputusan murni menampilkan action Refresh: hanya bila build remote benar-benar
 * baru dan build itu belum pernah ditunda pengguna lewat tombol Nanti. Deploy
 * berikutnya memakai buildId lain, jadi action muncul lagi.
 */
export function shouldShowBuildUpdate(
    embedded: AppBuildInfo,
    remote: AppBuildInfo,
    dismissedBuildId: string | null,
): boolean {
    return hasNewBuildAvailable(embedded, remote) && dismissedBuildId !== remote.buildId
}

export function getDismissedBuildId(): string | null {
    return localStorage.getItem(DISMISSED_BUILD_ID_KEY)
}

export function isValidBuildId(buildId: string | undefined | null): buildId is string {
    return Boolean(buildId && buildId !== 'dev')
}

export function rememberBuildId(buildId: string): void {
    if (!isValidBuildId(buildId)) {
        return
    }

    localStorage.setItem(BUILD_ID_STORAGE_KEY, buildId)
}

export function dismissBuildUpdate(buildId: string): void {
    localStorage.setItem(DISMISSED_BUILD_ID_KEY, buildId)
}

export function isBuildUpdateDismissed(buildId: string): boolean {
    return getDismissedBuildId() === buildId
}

export async function clearBrowserCaches(): Promise<void> {
    if ('caches' in window) {
        const cacheNames = await caches.keys()
        await Promise.all(cacheNames.map((name) => caches.delete(name)))
    }

    if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        await Promise.all(registrations.map((registration) => registration.unregister()))
    }

    Object.keys(sessionStorage).forEach((key) => {
        if (key.startsWith('retry-lazy-refreshed-')) {
            sessionStorage.removeItem(key)
        }
    })
}

/**
 * True hanya di dalam shell Capacitor (aplikasi Android), dibaca dari
 * global yang disuntikkan bridge. Sengaja tidak mengimpor
 * `@capacitor/core` di sini: modul ini masuk bundel utama web, dan
 * deteksi ini cukup membaca globalnya. Di browser biasa global itu
 * tidak ada, atau `isNativePlatform()`-nya false.
 */
function diShellNative(): boolean {
    try {
        const capacitor = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
        return capacitor?.isNativePlatform?.() === true
    } catch {
        return false
    }
}

/**
 * URL tujuan pemulihan reload (chunk/aset basi sesudah deploy).
 *
 * Di browser biasa pemulihan memuat ulang URL saat ini supaya pengguna
 * tetap di halaman yang sama. Di shell Capacitor, pemulihan dari rute
 * dalam /m (mis. /m/proyek) diarahkan ke /m: muat ulang main-frame ke
 * rute dalam bisa gagal di WebView dan Capacitor menampilkan halaman
 * offline shell (server.errorPath), padahal /m — URL awal shell —
 * terbukti bisa dimuat (tombol "Coba lagi" halaman offline menuju ke
 * sana). Sesudah /m termuat dengan index terbaru, chunk rute lain
 * ikut versi terbaru dan tab bisa dibuka lagi.
 */
export function buildRecoveryUrl(currentHref: string, isNative: boolean, cacheBuster: string): string {
    const url = new URL(currentHref)
    if (isNative && (url.pathname === '/m' || url.pathname.startsWith('/m/'))) {
        // Tanpa _cb: muat ulang /m?_cb=... terbukti gagal di WebView HP
        // asli dan jatuh ke offline shell, sedangkan /m polos (tombol
        // "Coba lagi" halaman offline) berhasil. Index /m sendiri
        // berheader no-store, jadi cache-buster tidak diperlukan.
        url.pathname = '/m'
        url.search = ''
        url.hash = ''
        return url.toString()
    }
    url.searchParams.set('_cb', cacheBuster)
    url.searchParams.delete('_reload')
    return url.toString()
}

export const STALE_ERROR_STORAGE_KEY = 'arumanis-stale-error'

/** Simpan pesan error aset terakhir supaya bisa ditampilkan sebagai diagnostik sesudah pemulihan. */
export function recordStaleError(error: unknown): void {
    try {
        const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
        localStorage.setItem(STALE_ERROR_STORAGE_KEY, JSON.stringify({ message, at: Date.now() }))
    } catch {
        // abaikan: diagnostik tidak boleh mengganggu pemulihan
    }
}

export function readStaleError(): { message: string; at: number } | null {
    try {
        const raw = localStorage.getItem(STALE_ERROR_STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as { message?: unknown; at?: unknown }
        if (typeof parsed.message !== 'string' || typeof parsed.at !== 'number') return null
        return { message: parsed.message, at: parsed.at }
    } catch {
        return null
    }
}

export function clearStaleError(): void {
    try {
        localStorage.removeItem(STALE_ERROR_STORAGE_KEY)
    } catch {
        // abaikan
    }
}

function buildCacheBustedUrl(): string {
    return buildRecoveryUrl(window.location.href, diShellNative(), Date.now().toString(36))
}

export async function hardReloadApp(options?: { force?: boolean }): Promise<boolean> {
    const force = options?.force === true

    if (force) {
        sessionStorage.removeItem(RELOAD_ATTEMPT_KEY)
        sessionStorage.removeItem(RELOAD_LOCK_KEY)
    }

    if (!force && getReloadAttemptCount() >= MAX_AUTO_RELOAD_ATTEMPTS) {
        clearReloadPending()
        return false
    }

    if (!beginHardReload()) {
        return false
    }

    markReloadPending()
    incrementReloadAttempt()

    await clearBrowserCaches()

    const targetUrl = buildCacheBustedUrl()

    try {
        await fetch(targetUrl, { cache: 'reload', mode: 'same-origin' })
    } catch {
        // ignore network errors here
    }

    window.setTimeout(() => {
        window.location.replace(targetUrl)
    }, 0)

    window.setTimeout(() => {
        window.location.href = targetUrl
    }, 1500)

    return true
}

/**
 * Mereset penghitung reload hanya setelah halaman berjalan sehat. Sebelumnya penghitung direset
 * setiap aplikasi dibuka, sehingga halaman yang selalu gagal memuat aset reload tanpa henti.
 */
export function scheduleReloadAttemptReset(): void {
    window.setTimeout(() => {
        // Flag pending selalu dibersihkan. Sebelumnya flag ini ikut tertahan
        // bila ada error aset, dan overlay update menempel selamanya.
        clearReloadPending()
        if (!staleErrorSeen) {
            clearReloadAttemptState()
        }
    }, HEALTHY_AFTER_MS)
}

export async function handleStaleAppError(error: unknown, options?: { force?: boolean }): Promise<boolean> {
    if (!isAssetLoadError(error)) {
        return false
    }

    staleErrorSeen = true
    recordStaleError(error)

    return hardReloadApp(options)
}