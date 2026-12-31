import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchEventDetails } from './mobilizon'

const config = { eventCategories: [{ id: 'MUSIC', label: 'Musique' }] }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('fetchEventDetails', () => {
  it('loads the full event and normalizes coordinates and external links', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        config,
        event: {
          uuid: 'first', title: 'Concert', beginsOn: '2027-01-01T20:30:00Z',
          endsOn: '2027-01-01T22:30:00Z', description: '<p>Bonjour</p>',
          picture: null, options: {
            showStartTime: true, showEndTime: false, timezone: 'Europe/Paris',
            offers: [{ url: 'https://example.org/prix' }, { url: 'https://example.org/prix' }],
          },
          attributedTo: { name: 'Le Guit', preferredUsername: 'leguit', avatar: null, url: 'https://example.org/@leguit' },
          organizerActor: null, category: 'MUSIC', tags: [{ title: 'concert' }],
          physicalAddress: { description: 'Le Tube', street: null, locality: 'Seignosse', geom: '-1.35;43.69' },
          url: 'https://example.org/events/first', onlineAddress: 'https://example.org/concert',
          externalParticipationUrl: 'https://example.org/participer',
          metadata: [{ key: 'mz:ticket:external_url', value: 'https://example.org/billets' }],
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchEventDetails('first')).resolves.toMatchObject({
      uuid: 'first', title: 'Concert', category: 'Musique', address: 'Le Tube, Seignosse',
      endsOn: '2027-01-01T22:30:00Z', showEndTime: false, description: '<p>Bonjour</p>',
      coordinates: { longitude: -1.35, latitude: 43.69 },
      eventUrl: 'https://example.org/events/first', organizerUrl: 'https://example.org/@leguit',
      websiteUrl: 'https://example.org/concert', ticketUrl: 'https://example.org/billets',
      priceUrls: ['https://example.org/prix'],
    })
    const request = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(request.variables).toEqual({ uuid: 'first' })
    expect(request.query).toContain('event(uuid: $uuid)')
    expect(request.query).toContain('geom')
  })

  it('ignores malformed coordinates and unsafe external URLs', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        config,
        event: {
          uuid: 'first', title: 'Concert', beginsOn: null, endsOn: null, description: null, picture: null,
          options: null, attributedTo: null, organizerActor: null, category: null, tags: null,
          physicalAddress: { description: null, street: null, locality: null, geom: '180;91' },
          url: 'javascript:alert(1)', onlineAddress: 'not a URL',
          externalParticipationUrl: 'https://example.org/billets',
          metadata: [{ key: 'mz:ticket:external_url', value: 'javascript:alert(1)' }],
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    await expect(fetchEventDetails('first')).resolves.toMatchObject({
      coordinates: null, eventUrl: null, websiteUrl: null, ticketUrl: 'https://example.org/billets', priceUrls: [],
    })
    expect(warning).toHaveBeenCalled()
  })

  it('distinguishes a missing event from other GraphQL errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: { event: null },
        errors: [{ message: 'Event not found', code: 'event_not_found', path: ['event'] }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        errors: [{ message: 'Mobilizon indisponible' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchEventDetails('missing')).resolves.toBeNull()
    await expect(fetchEventDetails('error')).rejects.toThrow('Mobilizon indisponible')
  })
})
