import { afterEach, describe, expect, it, vi } from 'vitest'
import { EVENT_PAGE_SIZE, fetchUpcomingEvents, searchOrganizers } from './mobilizon'

const config = { eventCategories: [{ id: 'MUSIC', label: 'Musique' }] }

// Simule l'API HTTP pour vérifier la requête et la validation des réponses Mobilizon.
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchUpcomingEvents', () => {
  it('requests upcoming events in chronological order and handles optional fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        config,
        searchEvents: {
          total: 50,
          elements: [
            {
              uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: null },
              beginsOn: '2027-01-01T20:30:00Z', options: { showStartTime: true, timezone: 'Europe/Paris' },
              attributedTo: { name: 'Le Guit', preferredUsername: 'leguit', avatar: { url: 'https://example.org/avatar.jpg' } },
              organizerActor: { name: 'Autre', preferredUsername: 'autre', avatar: null },
              category: 'MUSIC', tags: [{ title: 'rock' }, { title: '#concert' }, null],
              physicalAddress: { description: 'Le Tube', street: 'Rue du Tube', locality: 'Seignosse' },
            },
            {
              uuid: 'second', title: null, picture: null, beginsOn: null, options: null,
              attributedTo: { name: ' ', preferredUsername: null, avatar: null },
              organizerActor: { name: null, preferredUsername: 'artiste', avatar: null },
              category: null, tags: null, physicalAddress: { description: 'Dax', street: null, locality: 'Dax' },
            },
          ],
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00.000Z', 2)).resolves.toEqual({
      events: [
        {
          uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: '' },
          beginsOn: '2027-01-01T20:30:00Z', showStartTime: true, timezone: 'Europe/Paris',
          organizer: { name: 'Le Guit', avatarUrl: 'https://example.org/avatar.jpg' },
          category: 'Musique', tags: ['rock', 'concert'], address: 'Le Tube, Seignosse',
          organizerId: 'leguit',
        },
        {
          uuid: 'second', title: 'Événement sans titre', picture: null,
          beginsOn: null, showStartTime: false, timezone: null,
          organizer: { name: 'artiste', avatarUrl: null }, category: null, tags: [], address: 'Dax',
        },
      ],
      total: 50,
    })

    const [url, options] = fetchMock.mock.calls[0]
    const request = JSON.parse(options.body)
    expect(url).toBe(import.meta.env.VITE_MOBILIZON_API_URL ?? 'https://leguit.org/api')
    expect(request.variables).toEqual({ beginsOn: '2026-12-30T12:00:00.000Z', page: 2, limit: EVENT_PAGE_SIZE })
    expect(request.query).toContain('sortBy: START_TIME_ASC')
    expect(request.query).toContain('page: $page')
    expect(request.query).toContain('term: $term')
    expect(request.query).toContain('eventCategories')
    expect(new Headers(options.headers).get('accept-language')).toBe('fr')
  })

  it('reports GraphQL errors instead of returning an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      errors: [{ message: 'Mobilizon indisponible' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 1)).rejects.toThrow('Mobilizon indisponible')
  })

  it('aborts the actual HTTP request without deduplicating the replacement', async () => {
    let firstSignal: AbortSignal | undefined
    const fetchMock = vi.fn()
      .mockImplementationOnce((_url: string, options: RequestInit) => new Promise((_resolve, reject) => {
        firstSignal = options.signal ?? undefined
        firstSignal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: { config, searchEvents: { total: 0, elements: [] } },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()
    const first = fetchUpcomingEvents('2026-12-30T12:00:00Z', 1, controller.signal).catch((error: unknown) => error)
    controller.abort()
    const replacement = fetchUpcomingEvents('2026-12-30T12:00:00Z', 1, new AbortController().signal)
    expect(firstSignal?.aborted).toBe(true)
    await expect(first).resolves.toMatchObject({ name: 'AbortError' })
    await expect(replacement).resolves.toEqual({ events: [], total: 0 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('rejects events without an identifier', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: { config, searchEvents: { total: 1, elements: [{ uuid: null, title: 'Concert', picture: null }] } },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 1)).rejects.toThrow('sans identifiant')
  })

  it('reports an empty page when the response says events remain', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: { config, searchEvents: { total: 25, elements: [] } },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 2)).rejects.toThrow('page d’événements manquante')
  })

  it('reports missing category configuration and invalid event dates', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: { config: null, searchEvents: { total: 0, elements: [] } },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: { config, searchEvents: { total: 1, elements: [{ uuid: 'first', beginsOn: 'incorrect' }] } },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 1)).rejects.toThrow('sans catégories')
    await expect(fetchUpcomingEvents('2026-12-30T12:00:00Z', 1)).rejects.toThrow('date invalide')
  })
})

describe('searchOrganizers', () => {
  it('searches groups and builds local and federated handles', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        searchGroups: {
          total: 2,
          elements: [
            {
              preferredUsername: 'leguit', domain: null, name: ' Le Guit culturel ',
              avatar: { url: 'https://example.org/avatar.jpg' },
            },
            {
              preferredUsername: 'remote', domain: 'example.org', name: ' ',
              avatar: null,
            },
            {
              preferredUsername: null, domain: null, name: 'Invalide',
              avatar: null,
            },
          ],
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchOrganizers('  guit  ')).resolves.toEqual({
      organizers: [
        { id: 'leguit', name: 'Le Guit culturel', avatarUrl: 'https://example.org/avatar.jpg' },
        { id: 'remote@example.org', name: 'remote@example.org', avatarUrl: null },
      ],
      total: 2,
    })

    const request = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(request.variables).toEqual({ term: 'guit', limit: 20 })
    expect(request.query).toContain('searchGroups')
    expect(request.query).toMatch(/preferredUsername\s+domain\s+name/)
  })

  it('rejects malformed organizer results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: { searchGroups: { total: -1, elements: [] } },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(searchOrganizers('guit')).rejects.toThrow('sans liste d’organisateurs')
  })
})
