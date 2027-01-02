export type SpamUnitSearchState = {
    tab: string
    kecamatan_id?: number | ''
    desa_id?: number | ''
    tahun?: string
}

function kosong(value: unknown): boolean {
    return value === undefined || value === null || value === ''
}

/**
 * Nilai `tab` yang ditulis ke URL untuk state ini.
 *
 * Tab default (spm) tidak ditulis agar URL bersih (`/spam-unit`, bukan
 * `/spam-unit?tab=spm`) — tanpa param pun tab yang terbuka sama. Satu
 * pengecualian: spm dengan filter desa tetap menulis `tab=spm`, karena
 * deep-link `desa_id` tanpa tab diartikan membuka tab master; tanpa
 * penanda itu refresh akan berpindah tab.
 */
export function spamUnitUrlTab(
    state: Pick<SpamUnitSearchState, 'tab' | 'desa_id'>,
): string | undefined {
    return state.tab === 'spm' && kosong(state.desa_id) ? undefined : state.tab
}

/**
 * Apakah search URL /spam-unit sudah sama dengan state tab & filter capaian.
 *
 * Sinkronisasi state ke URL wajib berhenti bila sudah sama: navigate()
 * replace tanpa perubahan tetap memulai navigasi router baru, dan pada
 * direct load/refresh navigasi yang berulang itu membuat rute tidak pernah
 * selesai dimuat (layar blank "Memeriksa status layanan", tab menggantung),
 * padahal masuk lewat sidebar normal karena shell sudah ter-resolve.
 */
export function isSpamUnitSearchInSync(
    search: Partial<SpamUnitSearchState> | undefined,
    state: SpamUnitSearchState,
): boolean {
    const sama = (a: unknown, b: unknown) =>
        (kosong(a) && kosong(b)) || String(a) === String(b)
    return (
        sama(search?.tab, spamUnitUrlTab(state)) &&
        sama(search?.kecamatan_id, state.kecamatan_id) &&
        sama(search?.desa_id, state.desa_id) &&
        sama(search?.tahun, state.tahun)
    )
}
