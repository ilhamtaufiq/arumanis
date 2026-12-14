import { RAB_PPN_RATE } from '@/features/rab-analyzer/types'
import type {
    EditableProgressItem,
    GroupedProgressItems,
    ProgressCalculatedData,
} from '../types/progress-editor'

export function calculateItemRabValue(volume: number, hargaSatuan: number): number {
    return volume * hargaSatuan * (1 + RAB_PPN_RATE)
}

/**
 * Bulatkan bobot tiap item ke 2 desimal sehingga jumlahnya tetap 100,00.
 *
 * Pembulatan per item tidak saling meniadakan: 37 item pada satu RAB menyisakan selisih sampai
 * 0,02 poin, sehingga "total akum" mentok di 99,98% walau semua item selesai. Metode sisa terbesar
 * (largest remainder) membagikan selisih itu ke item dengan sisa pembulatan terbesar, jadi jumlah
 * bobot selalu tepat 100.
 */
export function distributeBobot(exactBobots: number[]): number[] {
    const scale = 100
    const floors = exactBobots.map((value) => {
        const scaled = Math.max(0, value) * scale
        return Math.floor(scaled + 1e-9)
    })
    const target = Math.round(exactBobots.reduce((sum, value) => sum + Math.max(0, value), 0) * scale)
    const remainders = exactBobots.map((value, index) => Math.max(0, value) * scale - floors[index])
    const order = remainders
        .map((remainder, index) => ({ remainder, index }))
        .sort((a, b) => b.remainder - a.remainder || a.index - b.index)

    let need = target - floors.reduce((sum, value) => sum + value, 0)
    const rounded = [...floors]
    for (const entry of order) {
        if (need <= 0) break
        rounded[entry.index] += 1
        need -= 1
    }
    return rounded.map((value) => value / scale)
}

export function calculateProgressData(
    editableItems: EditableProgressItem[],
    weekCount: number,
): ProgressCalculatedData {
    const totalRABBase = editableItems.reduce((sum, item) => {
        return sum + calculateItemRabValue(item.target_volume || 0, item.harga_satuan || 0)
    }, 0)

    // Bobot eksak dulu, baru dibulatkan sekali untuk seluruh baris — bukan per item.
    const exactBobots = editableItems.map((item) =>
        totalRABBase > 0
            ? (calculateItemRabValue(item.target_volume || 0, item.harga_satuan || 0) / totalRABBase) * 100
            : 0,
    )
    const roundedBobots = distributeBobot(exactBobots)

    // Total ditimbang dengan bobot eksak dan dinormalisasi oleh jumlah bobot, supaya capaian penuh
    // selalu 100% — juga untuk data lama yang bobotnya masih menyisakan selisih pembulatan.
    const sumBobot = exactBobots.reduce((sum, value) => sum + value, 0)
    let weightedSumExact = 0

    const items = editableItems.map((item, index) => {
        const bobot = exactBobots[index]

        let totalReal = 0
        Object.values(item.weekly_data || {}).forEach((week) => {
            totalReal += parseFloat(String(week?.realisasi)) || 0
        })

        const progressPercent = item.target_volume > 0 ? (totalReal / item.target_volume) * 100 : 0
        const weightedProgress = (progressPercent * bobot) / 100
        weightedSumExact += progressPercent * bobot

        return {
            ...item,
            originalIndex: index,
            bobot: roundedBobots[index],
            totalReal,
            progressPercent: Math.round(progressPercent * 100) / 100,
            weightedProgress: Math.round(weightedProgress * 100) / 100,
        }
    })

    // Normalisasi hanya untuk drift pembulatan (jumlah bobot mendekati 100). Bila sebagian item
    // belum punya harga/volume, jumlah bobotnya parsial — pakai apa adanya, jangan digelembungkan.
    const bobotIsDrifted = sumBobot > 0 && Math.abs(sumBobot - 100) <= 0.5
    const totalWeightedProgress = bobotIsDrifted
        ? Math.round((weightedSumExact / sumBobot) * 100) / 100
        : Math.round((weightedSumExact / 100) * 100) / 100

    const totals = {
        totalRAB: totalRABBase,
        totalWeightedProgress,
        weekly: {} as Record<number, { rencana: number; realisasi: number }>,
    }

    for (let week = 1; week <= weekCount; week += 1) {
        let totalRenc = 0
        let totalReal = 0
        items.forEach((item) => {
            const weekly = item.weekly_data[week]
            totalRenc += parseFloat(String(weekly?.rencana)) || 0
            totalReal += parseFloat(String(weekly?.realisasi)) || 0
        })
        totals.weekly[week] = { rencana: totalRenc, realisasi: totalReal }
    }

    return { items, totals }
}

export function groupProgressItems(items: ProgressCalculatedData['items']): GroupedProgressItems[] {
    const result: GroupedProgressItems[] = []
    const seenGroups = new Set<string>()

    items.forEach((item) => {
        const key = item.nama_item || 'Tanpa Kategori'
        if (!seenGroups.has(key)) {
            seenGroups.add(key)
            result.push({ groupName: key, items: [item] })
            return
        }

        const group = result.find((entry) => entry.groupName === key)
        if (group) group.items.push(item)
    })

    return result
}

export function createEmptyProgressItems(count = 5): EditableProgressItem[] {
    const importedAt = Date.now()
    return Array.from({ length: count }).map((_, index) => ({
        id: `new-${importedAt}-${index}`,
        nama_item: '',
        rincian_item: '',
        satuan: '',
        harga_satuan: 0,
        target_volume: 0,
        bobot: 0,
        weekly_data: {},
    }))
}