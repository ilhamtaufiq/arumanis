import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSpseBookmarkletReturn } from '../use-spse-bookmarklet-return'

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
