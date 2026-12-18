import type { QueryClient } from '@tanstack/react-query';

/**
 * Invalidasi menyeluruh setelah mutasi addendum: daftar, register-gap,
 * detail addendum, panel kontrak, dan daftar kontrak ikut segar.
 */
export function invalidateAddendumQueries(
    queryClient: QueryClient,
    opts: { addendumId?: number | string | null; kontrakId?: number | string | null } = {},
) {
    void queryClient.invalidateQueries({ queryKey: ['kontrak-addendums'] });
    if (opts.addendumId !== null && opts.addendumId !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ['kontrak-addendum', String(opts.addendumId)] });
        void queryClient.invalidateQueries({ queryKey: ['kontrak-addendum', Number(opts.addendumId)] });
    } else {
        void queryClient.invalidateQueries({ queryKey: ['kontrak-addendum'] });
    }
    if (opts.kontrakId !== null && opts.kontrakId !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ['kontrak', String(opts.kontrakId)] });
    }
    void queryClient.invalidateQueries({ queryKey: ['kontrak'], exact: false });
}
