import { describe, expect, it } from 'vitest'
import { calculateItemRabValue, calculateProgressData } from '../lib/progress-calculations'
import { RAB_PPN_RATE } from '@/features/rab-analyzer/types'
import type { EditableProgressItem } from '../types/progress-editor'

describe('progress-calculations', () => {
    it('uses RAB_PPN_RATE for item RAB value', () => {
        expect(calculateItemRabValue(2, 100000)).toBe(200000 * (1 + RAB_PPN_RATE))
    })

    it('calculates bobot from RAB-weighted items', () => {
        const items: EditableProgressItem[] = [
            {
                id: '1',
                nama_item: 'Grup A',
                rincian_item: 'Item 1',
                satuan: 'ls',
                harga_satuan: 100000,
                target_volume: 1,
                bobot: 0,
                weekly_data: { 1: { rencana: 0.5, realisasi: 0.25 } },
            },
            {
                id: '2',
                nama_item: 'Grup A',
                rincian_item: 'Item 2',
                satuan: 'ls',
                harga_satuan: 300000,
                target_volume: 1,
                bobot: 0,
                weekly_data: {},
            },
        ]

        const result = calculateProgressData(items, 2)
        expect(result.totals.totalRAB).toBeCloseTo(444000, 0)
        expect(result.items[0].bobot).toBeCloseTo(25, 0)
        expect(result.items[1].bobot).toBeCloseTo(75, 0)
    })

    it('keeps the bobot sum at exactly 100 when per-item rounding drifts', () => {
        // Tiga item dengan harga yang membulatkan bobot ke bawah: 0,446 / 0,446 / 99,108.
        const items: EditableProgressItem[] = [
            { id: 'a', nama_item: 'A', rincian_item: 'a1', satuan: 'bh', harga_satuan: 446, target_volume: 1, bobot: 0, weekly_data: {} },
            { id: 'b', nama_item: 'B', rincian_item: 'b1', satuan: 'bh', harga_satuan: 446, target_volume: 1, bobot: 0, weekly_data: {} },
            { id: 'c', nama_item: 'C', rincian_item: 'c1', satuan: 'ls', harga_satuan: 99108, target_volume: 1, bobot: 0, weekly_data: {} },
        ]

        const result = calculateProgressData(items, 1)
        const sumBobot = result.items.reduce((sum, item) => sum + item.bobot, 0)
        expect(sumBobot).toBeCloseTo(100, 10)
    })

    it('reports 100% total progress when every item is fully realised, even with rounded bobot', () => {
        const items: EditableProgressItem[] = [
            { id: 'a', nama_item: 'A', rincian_item: 'a1', satuan: 'm', harga_satuan: 519183, target_volume: 37, bobot: 42.82, weekly_data: { 1: { rencana: 37, realisasi: 37 } } },
            { id: 'b', nama_item: 'B', rincian_item: 'b1', satuan: 'm', harga_satuan: 207372, target_volume: 33, bobot: 17.11, weekly_data: { 1: { rencana: 33, realisasi: 33 } } },
            { id: 'c', nama_item: 'C', rincian_item: 'c1', satuan: 'bh', harga_satuan: 102000, target_volume: 1, bobot: 8.43, weekly_data: { 1: { rencana: 1, realisasi: 1 } } },
            { id: 'd', nama_item: 'D', rincian_item: 'd1', satuan: 'psg', harga_satuan: 81000, target_volume: 1, bobot: 6.69, weekly_data: { 1: { rencana: 1, realisasi: 1 } } },
            { id: 'e', nama_item: 'E', rincian_item: 'e1', satuan: 'ls', harga_satuan: 77300, target_volume: 1, bobot: 6.39, weekly_data: { 1: { rencana: 1, realisasi: 1 } } },
            { id: 'f', nama_item: 'F', rincian_item: 'f1', satuan: 'bh', harga_satuan: 1000, target_volume: 1, bobot: 100, weekly_data: { 1: { rencana: 1, realisasi: 1 } } },
        ]

        const result = calculateProgressData(items, 1)
        // Bobot tersimpan (42.82 + 17.11 + 8.43 + 6.69 + 6.39 + 100) merepresentasikan RAB yang
        // sama; yang diuji: capaian penuh selalu terbaca 100%, bukan 99,98%.
        expect(result.totals.totalWeightedProgress).toBeCloseTo(100, 2)
    })
})