import { describe, expect, it } from 'vitest'
import {
    VERSI_SHELL_MINIMUM,
    ambilKoordinatNative,
    bandingVersi,
    geolocationNativeTersedia,
    jenisGalatNative,
    kameraNativeTersedia,
    pluginNativeTersedia,
    shellPerluDiperbarui,
} from '../lib/native-shell'

describe('bandingVersi', () => {
    it('membandingkan segmen secara numerik, bukan leksikografis', () => {
        expect(bandingVersi('1.10.0', '1.9.0')).toBeGreaterThan(0)
        expect(bandingVersi('1.0', '1.0.0')).toBe(0)
        expect(bandingVersi('1.0', '1.1.0')).toBeLessThan(0)
        expect(bandingVersi('2.0.0', '1.9.9')).toBeGreaterThan(0)
    })
})

describe('shellPerluDiperbarui', () => {
    it('shell lama 1.0 diminta memperbarui ke versi minimum', () => {
        expect(shellPerluDiperbarui('1.0')).toBe(true)
        expect(shellPerluDiperbarui(VERSI_SHELL_MINIMUM)).toBe(false)
        expect(shellPerluDiperbarui('9.9.9')).toBe(false)
    })

    it('versi tidak diketahui tidak memunculkan pesan', () => {
        expect(shellPerluDiperbarui(null)).toBe(false)
        expect(shellPerluDiperbarui(undefined)).toBe(false)
        expect(shellPerluDiperbarui('')).toBe(false)
    })
})

describe('jenisGalatNative', () => {
    it('membedakan batal, izin ditolak, dan galat lain', () => {
        expect(jenisGalatNative(new Error('User cancelled photos app'))).toBe('batal')
        expect(jenisGalatNative(new Error('Camera permission denied'))).toBe('izin')
        expect(jenisGalatNative(new Error('Location permission was denied'))).toBe('izin')
        expect(jenisGalatNative(new Error('"Camera" plugin is not implemented on android'))).toBe('tidak-tersedia')
        expect(jenisGalatNative(new Error('Something went wrong'))).toBe('lain')
        expect(jenisGalatNative(null)).toBe('lain')
    })
})

describe('kameraNativeTersedia', () => {
    it('false di luar shell native (browser/test)', () => {
        expect(kameraNativeTersedia()).toBe(false)
    })
})

describe('pluginNativeTersedia', () => {
    it('semua plugin false di luar shell native, jadi tidak ada yang dipanggil', () => {
        expect(pluginNativeTersedia('App')).toBe(false)
        expect(pluginNativeTersedia('StatusBar')).toBe(false)
        expect(pluginNativeTersedia('Geolocation')).toBe(false)
        expect(pluginNativeTersedia('Camera')).toBe(false)
        expect(geolocationNativeTersedia()).toBe(false)
    })

    it('galat plugin tidak terimplementasi terklasifikasi tidak-tersedia untuk semua plugin', () => {
        expect(jenisGalatNative(new Error('"App" plugin is not implemented on android'))).toBe('tidak-tersedia')
        expect(jenisGalatNative(new Error('"Geolocation" plugin is not implemented on android'))).toBe('tidak-tersedia')
        expect(jenisGalatNative(new Error('"StatusBar" plugin is not implemented on android'))).toBe('tidak-tersedia')
    })
})

describe('ambilKoordinatNative', () => {
    it('menolak berbahasa Indonesia tanpa memanggil plugin bila tidak tersedia', async () => {
        await expect(ambilKoordinatNative()).rejects.toThrow(/belum tersedia di versi aplikasi ini/)
    })
})
