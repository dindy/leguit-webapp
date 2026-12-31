export const MIN_RADIUS = 5
export const MAX_RADIUS = 100
export const RADIUS_STEP = 5
export const DEFAULT_RADIUS = 50

export interface City {
  name: string
  location: string
}

// Une localisation absente correspond à « Partout », une localisation sans ville à « À proximité ».
export interface WhereSelection {
  location: string | null
  radius: number
  city?: string
}

export interface WhereArea {
  location: string
  radius: number
}

const GEOHASH_ALPHABET = '0123456789bcdefghjkmnpqrstuvwxyz'

// Format de localisation attendu par Mobilizon. Six caractères limitent la précision transmise à environ 1 km.
export function encodeGeohash(latitude: number, longitude: number, length = 6): string {
  const longitudeRange: [number, number] = [-180, 180]
  const latitudeRange: [number, number] = [-90, 90]
  let hash = ''
  let useLongitude = true
  let index = 0
  let bit = 0
  while (hash.length < length) {
    const range = useLongitude ? longitudeRange : latitudeRange
    const value = useLongitude ? longitude : latitude
    const middle = (range[0] + range[1]) / 2
    const upper = value >= middle
    range[upper ? 0 : 1] = middle
    index = index * 2 + Number(upper)
    useLongitude = !useLongitude
    if (++bit === 5) {
      hash += GEOHASH_ALPHABET[index]
      index = 0
      bit = 0
    }
  }
  return hash
}
