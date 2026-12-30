import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchUpcomingEvents } from './mobilizon'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('fetchUpcomingEvents', () => {
  it('requests upcoming events in chronological order and handles optional fields', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'))
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        searchEvents: {
          elements: [
            { uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: null } },
            { uuid: 'second', title: null, picture: null },
          ],
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchUpcomingEvents()).resolves.toEqual([
      { uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: '' } },
      { uuid: 'second', title: 'Événement sans titre', picture: null },
    ])
    const [url, options] = fetchMock.mock.calls[0]
    const request = JSON.parse(options.body)
    expect(url).toBe(import.meta.env.VITE_MOBILIZON_API_URL ?? 'https://leguit.org/api')
    expect(request.variables).toEqual({ beginsOn: '2026-12-30T12:00:00.000Z' })
    expect(request.query).toContain('sortBy: START_TIME_ASC')
    expect(request.query).toContain('limit: 24')
  })

  it('reports GraphQL errors instead of returning an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      errors: [{ message: 'Mobilizon indisponible' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents()).rejects.toThrow('Mobilizon indisponible')
  })

  it('rejects events without an identifier', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: { searchEvents: { elements: [{ uuid: null, title: 'Concert', picture: null }] } },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents()).rejects.toThrow('sans identifiant')
  })
})
