import { encodeGeohash, type City } from '../utils/where'

const SEARCH_URL = 'https://data.geopf.fr/geocodage/search'
const DEPARTMENTS = ['33', '24', '47', '40', '32', '64', '65']

// L'API refuse les saisies plus courtes ou commençant par un symbole.
export function canSearchCities(query: string) {
  return /^[\p{L}\p{N}].{2,}$/u.test(query.trim())
}

interface Feature {
  geometry: { coordinates: [longitude: number, latitude: number] }
  properties: { name: string; depcode?: string }
}

export async function searchCities(query: string, signal: AbortSignal): Promise<City[]> {
  const parameters = new URLSearchParams({ q: query.trim(), type: 'municipality', autocomplete: '1', limit: '15', depcode: DEPARTMENTS.join(',') })
  const response = await fetch(`${SEARCH_URL}?${parameters}`, { signal })
  if (!response.ok) throw new Error(`Géocodage : réponse HTTP ${response.status}.`)
  const { features } = await response.json() as { features: Feature[] }
  return features.map(({ geometry: { coordinates: [longitude, latitude] }, properties: { name, depcode } }) => {
    // Le département distingue les communes homonymes.
    const homonym = features.filter((feature) => feature.properties.name === name).length > 1
    return {
      name: homonym && depcode ? `${name} (${depcode})` : name,
      location: encodeGeohash(latitude, longitude),
    }
  })
}
