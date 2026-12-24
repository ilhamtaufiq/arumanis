import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { createProgressMarkerIcon } from '@/features/map/utils/MapIcon'
import {
    formatProgressLabel,
    getProgressColor,
    PROGRESS_MARKER_COLORS,
    type MapPekerjaanPin,
} from '@/features/map/utils/map-utils'
import { clampPersenVisual, formatPersen } from '../lib/desa-profile'
import { cn } from '@/lib/utils'

type Basemap = 'peta' | 'satelit'

const BASEMAPS: Record<Basemap, { label: string; url: string; attribution: string }> = {
    peta: {
        label: 'Peta',
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
    satelit: {
        label: 'Satelit',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Esri, Maxar, Earthstar Geographics',
    },
}

function MapFitBounds({ pins }: { pins: MapPekerjaanPin[] }) {
    const map = useMap()
    useEffect(() => {
        if (pins.length === 0) return
        if (pins.length === 1) {
            map.setView([pins[0].coords.lat, pins[0].coords.lng], 15)
            return
        }
        const bounds = L.latLngBounds(pins.map((p) => [p.coords.lat, p.coords.lng]))
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16 })
    }, [map, pins])
    return null
}

function MapRefCapture({ mapRef }: { mapRef: React.RefObject<L.Map | null> }) {
    const map = useMap()
    useEffect(() => {
        mapRef.current = map
    }, [map, mapRef])
    return null
}

export function DesaPetaMap({ pins }: { pins: MapPekerjaanPin[] }) {
    const [mounted, setMounted] = useState(false)
    const [basemap, setBasemap] = useState<Basemap>('peta')
    const [selectedId, setSelectedId] = useState<number | null>(null)
    const mapRef = useRef<L.Map | null>(null)
    const markerRefs = useRef(new Map<number, L.Marker>())

    useEffect(() => {
        setMounted(true)
    }, [])

    const center: [number, number] = useMemo(() => {
        if (pins.length > 0) return [pins[0].coords.lat, pins[0].coords.lng]
        return [-6.82, 107.14]
    }, [pins])

    const pilihTitik = (pin: MapPekerjaanPin) => {
        setSelectedId(pin.pekerjaanId)
        const map = mapRef.current
        if (map) {
            map.flyTo([pin.coords.lat, pin.coords.lng], Math.max(map.getZoom(), 15), {
                duration: 0.8,
            })
        }
        // Popup dibuka setelah flyTo mulai; marker tetap terdaftar di peta.
        window.setTimeout(() => markerRefs.current.get(pin.pekerjaanId)?.openPopup(), 850)
    }

    if (!mounted) {
        return (
            <div className="flex h-[380px] items-center justify-center rounded-lg bg-muted/30">
                <Skeleton className="h-full w-full rounded-lg" />
            </div>
        )
    }

    if (pins.length === 0) {
        return (
            <div className="flex h-[200px] items-center justify-center rounded-lg bg-muted/30 px-4 text-center text-sm text-muted-foreground">
                Belum ada foto dengan koordinat untuk pekerjaan di desa ini.
            </div>
        )
    }

    return (
        <div className="space-y-3">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="relative h-[380px] overflow-hidden rounded-lg border">
                    <MapContainer center={center} zoom={14} scrollWheelZoom className="h-full w-full">
                        <TileLayer
                            key={basemap}
                            attribution={BASEMAPS[basemap].attribution}
                            url={BASEMAPS[basemap].url}
                        />
                        <MapFitBounds pins={pins} />
                        <MapRefCapture mapRef={mapRef} />
                        {pins.map((pin) => (
                            <Marker
                                key={pin.pekerjaanId}
                                position={[pin.coords.lat, pin.coords.lng]}
                                icon={createProgressMarkerIcon(pin.highestProgress)}
                                ref={(marker) => {
                                    if (marker) markerRefs.current.set(pin.pekerjaanId, marker)
                                    else markerRefs.current.delete(pin.pekerjaanId)
                                }}
                                eventHandlers={{
                                    click: () => setSelectedId(pin.pekerjaanId),
                                }}
                            >
                                <Popup maxWidth={320}>
                                    <div className="min-w-[220px] space-y-1.5 text-xs">
                                        <p className="text-sm font-bold">{pin.namaPaket}</p>
                                        {pin.lokasi && (
                                            <p className="text-muted-foreground">{pin.lokasi}</p>
                                        )}
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            <Badge
                                                style={{
                                                    backgroundColor: getProgressColor(
                                                        pin.highestProgress,
                                                    ),
                                                    color: '#fff',
                                                }}
                                                className="text-[10px]"
                                            >
                                                Foto {formatProgressLabel(pin.highestProgress)}
                                            </Badge>
                                            <Badge variant="outline" className="text-[10px]">
                                                {pin.fotos.length} foto
                                            </Badge>
                                        </div>
                                        {pin.progressTotal != null && (
                                            <div className="pt-1">
                                                <div className="flex justify-between text-[11px]">
                                                    <span>Progress pekerjaan</span>
                                                    <span className="font-semibold">
                                                        {formatPersen(pin.progressTotal)}
                                                    </span>
                                                </div>
                                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{
                                                            width: `${clampPersenVisual(pin.progressTotal)}%`,
                                                            backgroundColor: getProgressColor(
                                                                pin.highestProgress,
                                                            ),
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                        {pin.outputs.length > 0 && (
                                            <div className="flex flex-wrap gap-1 pt-1">
                                                {pin.outputs.slice(0, 4).map((o) => (
                                                    <span
                                                        key={o.id}
                                                        className="rounded bg-muted px-1.5 py-0.5 text-[10px]"
                                                    >
                                                        {o.komponen}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                        <div className="pt-1">
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                                className="h-7 text-[11px]"
                                            >
                                                <Link
                                                    to="/pekerjaan/$id"
                                                    params={{ id: pin.pekerjaanId.toString() }}
                                                >
                                                    Detail pekerjaan
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                </Popup>
                            </Marker>
                        ))}
                    </MapContainer>
                    <div className="absolute right-3 top-3 z-[500] flex overflow-hidden rounded-md border bg-background shadow-sm">
                        {(Object.keys(BASEMAPS) as Basemap[]).map((key) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={basemap === key}
                                onClick={() => setBasemap(key)}
                                className={cn(
                                    'px-3 py-1.5 text-xs font-medium transition-colors',
                                    basemap === key
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:bg-muted',
                                )}
                            >
                                {BASEMAPS[key].label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="min-w-0">
                    <p className="mb-2 text-sm font-semibold">Titik pekerjaan ({pins.length})</p>
                    <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                        {pins.map((pin) => (
                            <button
                                key={pin.pekerjaanId}
                                type="button"
                                onClick={() => pilihTitik(pin)}
                                className={cn(
                                    'w-full rounded-lg border p-3 text-left transition-colors hover:bg-muted/50',
                                    selectedId === pin.pekerjaanId &&
                                        'border-primary bg-primary/5 ring-1 ring-primary/40',
                                )}
                            >
                                <span className="flex items-start gap-2">
                                    <span
                                        className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                                        style={{
                                            backgroundColor: getProgressColor(pin.highestProgress),
                                        }}
                                    />
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-medium">
                                            {pin.namaPaket}
                                        </span>
                                        <span className="mt-0.5 block text-xs text-muted-foreground">
                                            Foto {formatProgressLabel(pin.highestProgress)} ·{' '}
                                            {pin.fotos.length} foto
                                            {pin.progressTotal != null &&
                                                ` · progress ${formatPersen(pin.progressTotal)}`}
                                        </span>
                                    </span>
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Legenda foto:</span>
                {Object.entries(PROGRESS_MARKER_COLORS).map(([label, color]) => (
                    <span key={label} className="flex items-center gap-1.5">
                        <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: color }}
                        />
                        {label}
                    </span>
                ))}
            </div>
        </div>
    )
}
