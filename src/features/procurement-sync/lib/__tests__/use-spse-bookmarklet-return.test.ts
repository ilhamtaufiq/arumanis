import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY,
    useSpseBookmarkletReturn,
} from '../use-spse-bookmarklet-return'

vi.mock('sonner', () => ({
    toast: {
        error: vi.fn(),
        warning: vi.fn(),
        success: vi.fn(),
        message: vi.fn(),
    },
}))

function setWindowSearch(search: string) {
    window.history.replaceState(null, '', `/procurement-sync${search}`)
}

afterEach(() => {
    setWindowSearch('')
    sessionStorage.clear()
    vi.clearAllMocks()
})

describe('useSpseBookmarkletReturn', () => {
    it('saves session from raw window query even when router search is empty', async () => {
        setWindowSearch('?spse_session=temp%7Cpalsu')
        const saveSession = vi.fn(async () => {})
        const clearQuery = vi.fn()
        const openManual = vi.fn()

        const { result } = renderHook(() =>
            useSpseBookmarkletReturn({
                enabled: true,
                routerSearch: {},
                saveSession,
                clearQuery,
                openManual,
                formatError: () => 'gagal',
            }),
        )

        await waitFor(() => expect(result.current.notice?.kind).toBe('tersimpan'))
        expect(saveSession).toHaveBeenCalledWith('temp|palsu')
        expect(clearQuery).toHaveBeenCalledTimes(1)
        expect(openManual).not.toHaveBeenCalled()
        expect(result.current.importing).toBe(false)
    })

    it('surfaces save failure inline, opens manual, and resets importing', async () => {
        setWindowSearch('?spse_session=temp%7Cpalsu')
        const saveSession = vi.fn(async () => {
            throw new Error('Session SPSE tidak valid.')
        })
        const clearQuery = vi.fn()
        const openManual = vi.fn()

        const { result } = renderHook(() =>
            useSpseBookmarkletReturn({
                enabled: true,
                routerSearch: {},
                saveSession,
                clearQuery,
                openManual,
                formatError: (e) => (e instanceof Error ? e.message : 'gagal'),
            }),
        )

        await waitFor(() => expect(result.current.notice?.kind).toBe('gagal'))
        expect(result.current.notice?.message).toContain('Session SPSE tidak valid.')
        expect(openManual).toHaveBeenCalledWith('temp|palsu')
        expect(clearQuery).toHaveBeenCalledTimes(1)
        expect(result.current.importing).toBe(false)
    })

    it('does not let a search change during save swallow the failure', async () => {
        setWindowSearch('?spse_session=temp%7Cpalsu')
        let rejectSave: (error: Error) => void = () => {}
        const saveSession = vi.fn(
            () =>
                new Promise<void>((_resolve, reject) => {
                    rejectSave = reject
                }),
        )
        const clearQuery = vi.fn()
        const openManual = vi.fn()

        const { result, rerender } = renderHook(
            ({ routerSearch }: { routerSearch: Record<string, unknown> }) =>
                useSpseBookmarkletReturn({
                    enabled: true,
                    routerSearch,
                    saveSession,
                    clearQuery,
                    openManual,
                    formatError: (e) => (e instanceof Error ? e.message : 'gagal'),
                }),
            { initialProps: { routerSearch: { spse_session: 'temp|palsu' } } },
        )

        expect(result.current.importing).toBe(true)
        // Query dibersihkan / search berubah selagi simpan berjalan:
        // penyelesaian async tidak boleh tertelan cleanup effect.
        setWindowSearch('')
        rerender({ routerSearch: {} })
        await act(async () => {
            rejectSave(new Error('Session SPSE tidak valid.'))
        })

        await waitFor(() => expect(result.current.notice?.kind).toBe('gagal'))
        expect(openManual).toHaveBeenCalledWith('temp|palsu')
        expect(result.current.importing).toBe(false)
        expect(saveSession).toHaveBeenCalledTimes(1)
    })

    it('handles empty diagnose visibly and opens manual guide', async () => {
        setWindowSearch('?spse_diagnose=')
        const saveSession = vi.fn(async () => {})
        const clearQuery = vi.fn()
        const openManual = vi.fn()

        const { result } = renderHook(() =>
            useSpseBookmarkletReturn({
                enabled: true,
                routerSearch: {},
                saveSession,
                clearQuery,
                openManual,
                formatError: () => 'gagal',
            }),
        )

        await waitFor(() => expect(result.current.notice?.kind).toBe('diagnose'))
        expect(result.current.notice?.message).toContain('HttpOnly')
        expect(openManual).toHaveBeenCalledWith()
        expect(saveSession).not.toHaveBeenCalled()
        expect(clearQuery).toHaveBeenCalledTimes(1)
        expect(result.current.importing).toBe(false)
    })

    it('diagnose notice and manual request survive unmount/remount after query is cleared', async () => {
        // Bukti video user: cookie terbaca hanya login-try dan _ga*,
        // SPSE_SESSION tidak terbaca JS, lalu query bersih dan halaman
        // tampil tanpa notice/manual terbuka.
        setWindowSearch('?spse_diagnose=login-try%2C_ga_palsu')
        const saveSession = vi.fn(async () => {})
        const openManual = vi.fn()
        const clearQuery = vi.fn(() => setWindowSearch(''))
        const options = () => ({
            enabled: true,
            routerSearch: {},
            saveSession,
            clearQuery,
            openManual,
            formatError: () => 'gagal',
        })

        const first = renderHook(() => useSpseBookmarkletReturn(options()))
        await waitFor(() => expect(first.result.current.notice?.kind).toBe('diagnose'))
        expect(first.result.current.notice?.message).toContain('login-try')
        expect(window.location.search).toBe('')

        // Pembersihan query lewat navigasi router dapat me-remount halaman;
        // state notice/manual di memori komponen hilang dan query sudah
        // bersih sehingga diagnose tidak diproses ulang.
        first.unmount()
        const second = renderHook(() => useSpseBookmarkletReturn(options()))

        expect(second.result.current.notice?.kind).toBe('diagnose')
        expect(second.result.current.notice?.message).toContain('HttpOnly')
        expect(second.result.current.manualRequested).toBe(true)
        expect(saveSession).not.toHaveBeenCalled()
        expect(clearQuery).toHaveBeenCalledTimes(1)
    })

    it('persists failure notice without the session value and survives remount', async () => {
        setWindowSearch('?spse_session=temp%7Crahasia-palsu')
        const saveSession = vi.fn(async () => {
            throw new Error('Session SPSE tidak valid.')
        })
        const options = () => ({
            enabled: true,
            routerSearch: {},
            saveSession,
            clearQuery: vi.fn(() => setWindowSearch('')),
            openManual: vi.fn(),
            formatError: (e: unknown) => (e instanceof Error ? e.message : 'gagal'),
        })

        const first = renderHook(() => useSpseBookmarkletReturn(options()))
        await waitFor(() => expect(first.result.current.notice?.kind).toBe('gagal'))
        const stored = sessionStorage.getItem(SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY) ?? ''
        expect(stored).toContain('Session SPSE tidak valid.')
        expect(stored).not.toContain('rahasia-palsu')
        expect(stored).not.toContain('temp|')

        first.unmount()
        const second = renderHook(() => useSpseBookmarkletReturn(options()))
        expect(second.result.current.notice?.kind).toBe('gagal')
        expect(second.result.current.manualRequested).toBe(true)
        // Payload yang sama tidak disimpan ulang sesudah remount.
        expect(saveSession).toHaveBeenCalledTimes(1)

        act(() => second.result.current.dismissNotice())
        expect(second.result.current.notice).toBeNull()
        expect(sessionStorage.getItem(SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY)).toBeNull()
        second.unmount()
        const third = renderHook(() => useSpseBookmarkletReturn(options()))
        expect(third.result.current.notice).toBeNull()
        expect(third.result.current.manualRequested).toBe(false)
    })

    it('clears restored diagnose notice once the session is connected', async () => {
        setWindowSearch('?spse_diagnose=login-try%2C_ga_palsu')
        const base = {
            enabled: true,
            routerSearch: {},
            saveSession: vi.fn(async () => {}),
            clearQuery: vi.fn(() => setWindowSearch('')),
            openManual: vi.fn(),
            formatError: () => 'gagal',
        }
        const first = renderHook(() => useSpseBookmarkletReturn(base))
        await waitFor(() => expect(first.result.current.notice?.kind).toBe('diagnose'))
        first.unmount()

        const second = renderHook(() => useSpseBookmarkletReturn({ ...base, connected: true }))
        await waitFor(() => expect(second.result.current.notice).toBeNull())
        expect(second.result.current.manualRequested).toBe(false)
        expect(sessionStorage.getItem(SPSE_BOOKMARKLET_NOTICE_STORAGE_KEY)).toBeNull()
    })

    it('failure completing after unmount reaches the remounted instance', async () => {
        setWindowSearch('?spse_session=temp%7Cpalsu')
        let rejectSave: (error: Error) => void = () => {}
        const saveSession = vi.fn(
            () =>
                new Promise<void>((_resolve, reject) => {
                    rejectSave = reject
                }),
        )
        const options = () => ({
            enabled: true,
            routerSearch: {},
            saveSession,
            clearQuery: vi.fn(() => setWindowSearch('')),
            openManual: vi.fn(),
            formatError: (e: unknown) => (e instanceof Error ? e.message : 'gagal'),
        })

        const first = renderHook(() => useSpseBookmarkletReturn(options()))
        expect(first.result.current.importing).toBe(true)
        first.unmount()
        const second = renderHook(() => useSpseBookmarkletReturn(options()))
        expect(second.result.current.notice?.kind).toBe('menyimpan')

        await act(async () => {
            rejectSave(new Error('Session SPSE tidak valid.'))
        })
        await waitFor(() => expect(second.result.current.notice?.kind).toBe('gagal'))
        expect(second.result.current.manualRequested).toBe(true)
        expect(second.result.current.notice?.message).toContain('tempel ulang')
        expect(saveSession).toHaveBeenCalledTimes(1)
    })

    it('waits while disabled, then processes once enabled', async () => {
        setWindowSearch('?spse_diagnose=foo')
        const saveSession = vi.fn(async () => {})
        const clearQuery = vi.fn()
        const openManual = vi.fn()

        const { result, rerender } = renderHook(
            ({ enabled }: { enabled: boolean }) =>
                useSpseBookmarkletReturn({
                    enabled,
                    routerSearch: {},
                    saveSession,
                    clearQuery,
                    openManual,
                    formatError: () => 'gagal',
                }),
            { initialProps: { enabled: false } },
        )

        expect(result.current.notice).toBeNull()
        expect(clearQuery).not.toHaveBeenCalled()

        rerender({ enabled: true })
        await waitFor(() => expect(result.current.notice?.kind).toBe('diagnose'))
        expect(clearQuery).toHaveBeenCalledTimes(1)
    })

    it('does nothing without bookmarklet params', () => {
        setWindowSearch('?bidang=AMS')
        const saveSession = vi.fn(async () => {})
        const clearQuery = vi.fn()
        const openManual = vi.fn()

        const { result } = renderHook(() =>
            useSpseBookmarkletReturn({
                enabled: true,
                routerSearch: { bidang: 'AMS' },
                saveSession,
                clearQuery,
                openManual,
                formatError: () => 'gagal',
            }),
        )

        expect(result.current.notice).toBeNull()
        expect(result.current.importing).toBe(false)
        expect(saveSession).not.toHaveBeenCalled()
        expect(clearQuery).not.toHaveBeenCalled()
    })
})
