import { afterEach, describe, expect, it, vi } from 'vitest'
import { canSearchCities, searchCities } from './geocoding'

describe('city search', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('requires three characters starting with a letter or a digit', () => {
    expect([' eu ', '-bay', '   '].map(canSearchCities)).toEqual([false, false, false])
    expect(canSearchCities(' Pey ')).toBe(true)
  })

  it('only requests local municipalities and distinguishes homonyms', async () => {
    const feature = (name: string, depcode: string) => ({ geometry: { coordinates: [10.40744, 57.64911] }, properties: { name, depcode } })
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ features: [feature('Saint-Aubin', '40'), feature('Saint-Aubin', '39'), feature('Saubion', '40')] }),
    })
    vi.stubGlobal('fetch', fetch)

    const cities = await searchCities(' saint ', new AbortController().signal)

    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('type')).toBe('municipality')
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('q')).toBe('saint')
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('depcode')).toBe('33,24,47,40,32,64,65')
    expect(cities.map(({ name }) => name)).toEqual(['Saint-Aubin (40)', 'Saint-Aubin (39)', 'Saubion'])
    expect(cities[0].location).toBe('u4pruy')
  })
})
