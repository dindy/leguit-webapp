import { afterEach, describe, expect, it, vi } from 'vitest'
import { EVENT_PAGE_SIZE, fetchUpcomingEvents } from './mobilizon'

// Simule l'API HTTP pour vérifier la requête et la validation des réponses Mobilizon.
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchUpcomingEvents', () => {
  it('requests upcoming events in chronological order and handles optional fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        searchEvents: {
          total: 50,
          elements: [
            { uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: null } },
            { uuid: 'second', title: null, picture: null },
          ],
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00.000Z', 2)).resolves.toEqual({
      events: [
        { uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: '' } },
        { uuid: 'second', title: 'Événement sans titre', picture: null },
      ],
      total: 50,
    })
    const [url, options] = fetchMock.mock.calls[0]
    const request = JSON.parse(options.body)
    expect(url).toBe(import.meta.env.VITE_MOBILIZON_API_URL ?? 'https://leguit.org/api')
    expect(request.variables).toEqual({ beginsOn: '2026-12-30T12:00:00.000Z', page: 2, limit: EVENT_PAGE_SIZE })
    expect(request.query).toContain('sortBy: START_TIME_ASC')
    expect(request.query).toContain('page: $page')
  })

  it('reports GraphQL errors instead of returning an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      errors: [{ message: 'Mobilizon indisponible' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 1)).rejects.toThrow('Mobilizon indisponible')
  })

  it('rejects events without an identifier', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: { searchEvents: { total: 1, elements: [{ uuid: null, title: 'Concert', picture: null }] } },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 1)).rejects.toThrow('sans identifiant')
  })

  it('reports an empty page when the response says events remain', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: { searchEvents: { total: 25, elements: [] } },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 2)).rejects.toThrow('page d’événements manquante')
  })
})
