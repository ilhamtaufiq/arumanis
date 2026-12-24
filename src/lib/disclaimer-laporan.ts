import type * as XLSX from 'xlsx'

/**
 * Redaksi disclaimer resmi untuk footer laporan PDF dan Excel.
 * Satu konstanta bersama agar seluruh fitur generate laporan memakai
 * teks yang persis sama dan tidak drift antarfitur.
 */
export const DISCLAIMER_LAPORAN =
    'Dokumen ini dihasilkan oleh Arumanis hanya untuk kepentingan kedinasan dan tidak diperkenankan digunakan untuk tujuan lain. Arumanis bukan kanal resmi Pemerintah Kabupaten Cianjur; data yang ditampilkan mengacu pada instansi terkait dan hanya dapat digunakan sesuai kewenangan, izin, serta tujuan instansi tersebut.'

/**
 * Footer cetak Excel (oddFooter): rata tengah, huruf 8pt, dipecah manual
 * menjadi tiga baris agar tidak terpotong pada kertas portrait maupun
 * landscape. Kode &C dan &8 adalah kode format header/footer Excel.
 */
export const DISCLAIMER_LAPORAN_FOOTER_EXCEL = [
    '&C&8Dokumen ini dihasilkan oleh Arumanis hanya untuk kepentingan kedinasan dan tidak diperkenankan digunakan untuk tujuan lain.',
    'Arumanis bukan kanal resmi Pemerintah Kabupaten Cianjur; data yang ditampilkan mengacu pada instansi terkait',
    'dan hanya dapat digunakan sesuai kewenangan, izin, serta tujuan instansi tersebut.',
].join('\n')

export type OpsiDisclaimerWorkbook = {
    /**
     * Tulis juga catatan disclaimer yang terbaca di bawah tabel setiap sheet.
     * Matikan untuk berkas yang strukturnya dibaca ulang mesin (template
     * import, format unggah SPSE): berkas tersebut cukup footer cetak.
     * Default: true.
     */
    catatanDiSheet?: boolean
}

function kolomKeHuruf(kolom: number): string {
    let hasil = ''
    let sisa = kolom
    do {
        hasil = String.fromCharCode(65 + (sisa % 26)) + hasil
        sisa = Math.floor(sisa / 26) - 1
    } while (sisa >= 0)
    return hasil
}

function hurufKeKolom(huruf: string): number {
    let hasil = 0
    for (const char of huruf) {
        hasil = hasil * 26 + (char.charCodeAt(0) - 64)
    }
    return hasil - 1
}

/** Rentang terpakai sheet dari !ref, mis. "A1:F20" menjadi baris/kolom akhir (0-based). */
function rentangSheet(sheet: XLSX.WorkSheet): { barisAkhir: number; kolomAkhir: number } {
    const ref = sheet['!ref']
    if (!ref) return { barisAkhir: -1, kolomAkhir: 0 }
    const akhir = ref.split(':').pop() ?? ref
    const cocok = /^([A-Z]+)(\d+)$/.exec(akhir)
    if (!cocok) return { barisAkhir: -1, kolomAkhir: 0 }
    return { barisAkhir: Number(cocok[2]) - 1, kolomAkhir: hurufKeKolom(cocok[1]) }
}

function sheetSudahBerisiDisclaimer(sheet: XLSX.WorkSheet): boolean {
    return Object.values(sheet).some(
        (sel) =>
            sel != null &&
            typeof sel === 'object' &&
            'v' in sel &&
            typeof sel.v === 'string' &&
            DISCLAIMER_LAPORAN.startsWith(sel.v) &&
            sel.v.length > 40,
    )
}

/**
 * Tambahkan catatan disclaimer di bawah isi sheet: satu baris kosong,
 * lalu teks disclaimer digabung selebar tabel. Teks dipecah manual per
 * baris karena library xlsx komunitas tidak menulis gaya wrapText,
 * sehingga satu sel panjang akan terpotong saat dibuka.
 * Baris dan kolom data yang sudah ada tidak diubah.
 */
export function tambahCatatanDisclaimerKeSheet(sheet: XLSX.WorkSheet): void {
    if (sheetSudahBerisiDisclaimer(sheet)) return
    const { barisAkhir, kolomAkhir } = rentangSheet(sheet)
    const barisAwalCatatan = barisAkhir + 2

    // Lebar bawaan kolom Excel sekitar 8-9 karakter; pakai 9 agar
    // perkiraan tidak melebihi lebar gabungan yang sebenarnya.
    let lebarKolom = 0
    for (let kolom = 0; kolom <= kolomAkhir; kolom += 1) {
        lebarKolom += sheet['!cols']?.[kolom]?.wch ?? 9
    }
    const lebarKarakter = Math.max(32, Math.floor(lebarKolom * 0.95))
    const barisTeks: string[] = []
    let barisBerjalan = ''
    for (const kata of DISCLAIMER_LAPORAN.split(' ')) {
        if (barisBerjalan && barisBerjalan.length + 1 + kata.length > lebarKarakter) {
            barisTeks.push(barisBerjalan)
            barisBerjalan = kata
        } else {
            barisBerjalan = barisBerjalan ? `${barisBerjalan} ${kata}` : kata
        }
    }
    if (barisBerjalan) barisTeks.push(barisBerjalan)

    const merges = [...(sheet['!merges'] ?? [])]
    const rows = [...(sheet['!rows'] ?? [])]
    barisTeks.forEach((teks, indeks) => {
        const baris = barisAwalCatatan + indeks
        sheet[`${kolomKeHuruf(0)}${baris + 1}`] = {
            t: 's',
            v: teks,
            s: {
                font: { size: 8, italic: true, color: { rgb: 'FF475569' } },
                alignment: { wrapText: true, vertical: 'top' },
            },
        } as XLSX.CellObject
        if (kolomAkhir > 0) {
            merges.push({ s: { r: baris, c: 0 }, e: { r: baris, c: kolomAkhir } })
        }
        while (rows.length <= baris) rows.push({})
        rows[baris] = { ...rows[baris], hpt: 11 }
    })
    sheet['!merges'] = merges
    sheet['!rows'] = rows
    sheet['!ref'] =
        `A1:${kolomKeHuruf(kolomAkhir)}${barisAwalCatatan + barisTeks.length}`
}

/**
 * Siapkan workbook SheetJS (xlsx komunitas) dengan disclaimer:
 * catatan terbaca di bawah tabel (bila diizinkan) dan margin cetak yang
 * menyisakan ruang footer. Footer cetaknya sendiri disisipkan saat
 * berkas ditulis, karena library xlsx komunitas tidak menulis
 * headerFooter (oddFooter) ke dalam berkas.
 */
export function siapkanWorkbookXlsxDisclaimer(
    workbook: XLSX.WorkBook,
    opsi: OpsiDisclaimerWorkbook = {},
): void {
    for (const nama of workbook.SheetNames) {
        const sheet = workbook.Sheets[nama]
        if (!sheet) continue
        if (opsi.catatanDiSheet !== false) {
            tambahCatatanDisclaimerKeSheet(sheet)
        }
        const margins = sheet['!margins'] ?? {}
        sheet['!margins'] = {
            left: margins.left ?? 0.4,
            right: margins.right ?? 0.4,
            top: margins.top ?? 0.5,
            bottom: Math.max(margins.bottom ?? 0, 0.75),
            header: margins.header ?? 0.3,
            footer: 0.3,
        }
    }
}

function escapeXml(teks: string): string {
    return teks
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
}

/**
 * Sisipkan elemen headerFooter/oddFooter berisi disclaimer ke setiap
 * sheet di dalam berkas .xlsx (arsip zip). Ini cara yang didukung format
 * Office Open XML; library xlsx komunitas mengabaikan properti
 * headerFooter sehingga elemennya perlu ditulis langsung.
 * Footer lama pada sheet yang sama diganti, bukan ditumpuk.
 */
export async function sisipkanFooterCetakXlsx(bytes: ArrayBuffer): Promise<ArrayBuffer> {
    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(bytes)
    const elemenFooter =
        `<headerFooter><oddFooter>${escapeXml(DISCLAIMER_LAPORAN_FOOTER_EXCEL)}</oddFooter></headerFooter>`
    // Elemen yang menurut skema worksheet berada sesudah headerFooter.
    const penandaSesudahFooter =
        /<(rowBreaks|colBreaks|customSheetProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|drawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)[\s/>]/

    const berkasSheet = Object.keys(zip.files).filter((nama) =>
        /^xl\/worksheets\/sheet\d+\.xml$/.test(nama),
    )
    for (const nama of berkasSheet) {
        const xml = await zip.file(nama)?.async('string')
        if (!xml) continue
        const tanpaFooterLama = xml.replace(/<headerFooter[\s\S]*?<\/headerFooter>/, '')
        const cocok = penandaSesudahFooter.exec(tanpaFooterLama)
        const hasil = cocok
            ? tanpaFooterLama.slice(0, cocok.index) + elemenFooter + tanpaFooterLama.slice(cocok.index)
            : tanpaFooterLama.replace('</worksheet>', `${elemenFooter}</worksheet>`)
        zip.file(nama, hasil)
    }
    return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })
}

/** Tulis workbook SheetJS menjadi Blob .xlsx lengkap dengan footer cetak disclaimer. */
export async function buatBlobWorkbookXlsx(
    workbook: XLSX.WorkBook,
    opsi: OpsiDisclaimerWorkbook = {},
): Promise<Blob> {
    siapkanWorkbookXlsxDisclaimer(workbook, opsi)
    const XLSX = await import('xlsx')
    const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
    let hasil = bytes
    try {
        hasil = await sisipkanFooterCetakXlsx(bytes)
    } catch (error) {
        // Unduhan tetap jalan dengan catatan disclaimer di sheet; footer
        // cetak hanya hilang bila arsip hasil library tidak terbaca.
        console.warn('Gagal menyisipkan footer cetak disclaimer ke Excel', error)
    }
    return new Blob([hasil], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
}

/** Unduh workbook SheetJS sebagai .xlsx dengan disclaimer di footer cetak dan di sheet. */
export async function unduhWorkbookXlsx(
    workbook: XLSX.WorkBook,
    filename: string,
    opsi: OpsiDisclaimerWorkbook = {},
): Promise<void> {
    const blob = await buatBlobWorkbookXlsx(workbook, opsi)
    if (typeof document === 'undefined') return
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
}
