import { useEffect, useState } from 'react'

/** Status koneksi perangkat menurut browser (navigator.onLine + peristiwa online/offline). */
export function useOnline(): boolean {
    const [online, setOnline] = useState(() =>
        typeof navigator === 'undefined' ? true : navigator.onLine,
    )
    useEffect(() => {
        const saatOnline = () => setOnline(true)
        const saatOffline = () => setOnline(false)
        setOnline(navigator.onLine)
        window.addEventListener('online', saatOnline)
        window.addEventListener('offline', saatOffline)
        return () => {
            window.removeEventListener('online', saatOnline)
            window.removeEventListener('offline', saatOffline)
        }
    }, [])
    return online
}
