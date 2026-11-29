/** Persen dengan format Indonesia, satu desimal bila perlu. */
export function persen(n: number) {
    return `${n.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
}
