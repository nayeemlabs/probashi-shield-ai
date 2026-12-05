export interface GeoPoint {
  lat: number
  lng: number
  mapsUrl: string
}

/** Attempt to read device GPS within timeoutMs; returns null if denied or unavailable. */
export function captureGeoLocation(timeoutMs = 3500): Promise<GeoPoint | null> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return Promise.resolve(null)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs + 200)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer)
        const lat = +pos.coords.latitude.toFixed(6)
        const lng = +pos.coords.longitude.toFixed(6)
        resolve({ lat, lng, mapsUrl: `https://maps.google.com/?q=${lat},${lng}` })
      },
      () => {
        clearTimeout(timer)
        resolve(null)
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    )
  })
}
