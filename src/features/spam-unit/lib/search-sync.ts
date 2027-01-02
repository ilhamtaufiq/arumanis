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
    if (!search) return false
    const sama = (a: unknown, b: unknown) =>
        (kosong(a) && kosong(b)) || String(a) === String(b)
    return (
        sama(search.tab, state.tab) &&
        sama(search.kecamatan_id, state.kecamatan_id) &&
        sama(search.desa_id, state.desa_id) &&
        sama(search.tahun, state.tahun)
    )
}
