import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

import type { SebaranKecamatan } from '@/features/plus/api'
import geoUrl from '@/assets/geojson/kecamatan/id3203_cianjur_simplified.geojson?url'

type Properti = { district: string; village: string }

/**
 * Ramp choropleth arumanis+: ungu muda → pink-ungu pekat (brand), menggantikan
 * ramp biru peta klasik khusus di scope plus.
 */
function warnaSebaran(intensitas: number): string {
    const t = Math.max(0, Math.min(1, intensitas))
    // Interpolasi hue 275 (ungu) → 330 (pink) sambil menggelapkan.
    const hue = 275 + t * 55
    const saturasi = 45 + t * 35
    const terang = 90 - t * 48
    return `hsl(${hue} ${saturasi}% ${terang}%)`
}

/** Zoom ke batas kabupaten begitu GeoJSON siap. */
function FitKabupaten({ data }: { data: object }) {
    const map = useMap()
    useEffect(() => {
        // Container baru punya ukuran final setelah grid selesai layout; tanpa jeda ini
        // fitBounds dihitung dari tinggi 0 dan peta ter-zoom berlebihan.
        const t = window.setTimeout(() => {
            map.invalidateSize()
            const bounds = L.geoJSON(data as never).getBounds()
            if (bounds.isValid()) map.fitBounds(bounds, { padding: [16, 16] })
        }, 80)
        return () => window.clearTimeout(t)
    }, [data, map])
    return null
}

/** Nama kecamatan DB ↔ GeoJSON: buang spasi/tanda baca, kecilkan. */
const kunci = (nama: string) => nama.toLowerCase().replace(/[^a-z]/g, '')

/**
 * Choropleth paket per kecamatan. Batas desa/kecamatan dari GeoJSON BPS 2020
 * (360 poligon desa di dalam kabupaten Cianjur); warna diisi per kecamatan,
 * garis desa dimatikan supaya tidak terlihat seperti batas administratif.
 */
export function PlusPeta({ items }: { items: SebaranKecamatan[] }) {
    const perKec = useMemo(() => {
        const m = new Map<string, number>()
        for (const i of items) m.set(kunci(i.nama), i.paket)
        return m
    }, [items])
    const max = useMemo(() => Math.max(1, ...items.map((i) => i.paket)), [items])
    const geo = useQuery({
        queryKey: ['plus-geojson-kecamatan'],
        queryFn: async () => {
            const res = await fetch(geoUrl)
            if (!res.ok) throw new Error('GeoJSON gagal dimuat')
            return res.json()
        },
        staleTime: Infinity,
    })

    const style = (f?: { properties?: Partial<Properti> }) => {
        const paket = perKec.get(kunci(f?.properties?.district ?? '')) ?? 0
        return {
            // akar: kecamatan 1–3 paket jangan sampai nyaris putih
            fillColor: paket === 0 ? '#d9d2e2' : warnaSebaran(Math.sqrt(paket / max)),
            fillOpacity: paket === 0 ? 0.25 : 0.9,
            weight: 0,
            stroke: false,
        }
    }

    const onEach = (f: { properties: Properti }, layer: L.Layer) => {
        const nama = f.properties.district
        // Konten sebagai fungsi: tooltip dibaca saat hover, bukan saat layer dibuat —
        // GeoJSON sering selesai dimuat sebelum ringkasan API, jadi angka bisa terkunci 0.
        layer.bindTooltip(
            () => {
                const paket = perKec.get(kunci(nama)) ?? 0
                const rinci = items.find((i) => kunci(i.nama) === kunci(nama))
                return `<b>${nama}</b><br/>${paket} paket${rinci ? ` · ${new Intl.NumberFormat('id-ID').format(rinci.pagu)}` : ''}`
            },
            { sticky: true },
        )
    }

    return (
        <div className='plus-map'>
            <MapContainer
                center={[-6.82, 107.14]}
                zoom={9}
                scrollWheelZoom={false}
                className='plus-map-canvas'
            >
                <TileLayer
                    url='https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
                    attribution='&copy; Esri, HERE, Garmin, OpenStreetMap'
                    maxZoom={16}
                />
                {geo.data ? (
                    <>
                        <FitKabupaten data={geo.data} />
                        <GeoJSON key={`${items.length}-${max}`} data={geo.data} style={style} onEachFeature={onEach} />
                    </>
                ) : null}
            </MapContainer>
            <div className='plus-map-legend'>
                <b>Jumlah paket</b>
                <span>0</span>
                <i style={{ background: '#d9d2e2' }} />
                <i style={{ background: warnaSebaran(0.25) }} />
                <i style={{ background: warnaSebaran(0.5) }} />
                <i style={{ background: warnaSebaran(0.75) }} />
                <i style={{ background: warnaSebaran(1) }} />
                <span>{max} paket</span>
            </div>
        </div>
    )
}
