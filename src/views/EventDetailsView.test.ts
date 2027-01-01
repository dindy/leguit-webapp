import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchEventDetails, type EventDetails } from '../services/mobilizon'
import EventDetailsView from './EventDetailsView.vue'

vi.mock('../services/mobilizon', () => ({ fetchEventDetails: vi.fn() }))

const event: EventDetails = {
  uuid: 'first',
  title: 'Concert',
  picture: { url: 'https://example.org/cover.jpg', alt: 'Affiche' },
  beginsOn: '2027-01-01T20:30:00Z',
  endsOn: '2027-01-01T22:30:00Z',
  showStartTime: true,
  showEndTime: false,
  timezone: 'Europe/Paris',
  organizer: { name: 'Le Guit', avatarUrl: null },
  category: 'Musique',
  tags: ['concert'],
  address: 'Le Tube, Seignosse',
  description: '<p>Bonjour <strong>à tous</strong><script>alert(1)</script><img src=x onerror=alert(1)></p><a href="javascript:alert(1)">Lien</a>',
  coordinates: { latitude: 43.69, longitude: -1.35 },
  eventUrl: 'https://example.org/events/first',
  organizerUrl: 'https://example.org/@leguit',
  websiteUrl: 'https://example.org/concert',
  ticketUrl: 'https://example.org/billets',
  priceUrls: ['https://example.org/prix'],
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(fetchEventDetails).mockReset()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-06-15T10:00:00Z'))
})
afterEach(() => vi.useRealTimers())

// Le service et la carte sont isolés pour vérifier les états de la page sans réseau.
async function mountDetails(uuid = 'first') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/evenements/:uuid', name: 'event-details', component: EventDetailsView },
      { path: '/', name: 'home', component: { template: '<div />' } },
    ],
  })
  await router.push(`/evenements/${uuid}`)
  await router.isReady()
  const wrapper = mount(EventDetailsView, {
    global: {
      plugins: [createPinia(), router],
      stubs: { EventMap: { template: '<div data-testid="map"></div>' } },
    },
  })
  return { wrapper, router }
}

describe('EventDetailsView', () => {
  it('renders the available details and sanitizes federated HTML', async () => {
    let resolve!: (value: EventDetails | null) => void
    vi.mocked(fetchEventDetails).mockReturnValue(new Promise((done) => { resolve = done }))
    const { wrapper } = await mountDetails()

    expect(wrapper.get('[role="status"]').text()).toContain('Chargement')
    resolve(event)
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Concert')
    expect(wrapper.get('.event-details__cover').attributes('alt')).toBe('Affiche')
    expect(wrapper.get('time').text()).toBe('Le vendredi 1 janvier 2027 de 21h30')
    expect(wrapper.get('.event-details__organizer').text()).toBe('Le Guit')
    expect(wrapper.get('.event-details__tag').text()).toBe('#concert')
    expect(wrapper.get('.event-details__description strong').text()).toBe('à tous')
    expect(wrapper.find('.event-details__description script').exists()).toBe(false)
    expect(wrapper.get('.event-details__description img').attributes('onerror')).toBeUndefined()
    expect(wrapper.get('.event-details__description a').attributes('href')).toBeUndefined()
    expect(wrapper.find('[data-testid="map"]').exists()).toBe(true)
    expect(wrapper.get('.event-details__favorite').attributes('aria-pressed')).toBe('false')
    const links = wrapper.findAll('a.button').map((link) => [link.text(), link.attributes('href')])
    expect(links).toEqual([
      ['Ouvrir dans Google Maps', 'https://www.google.com/maps/search/?api=1&query=43.69%2C-1.35'],
      ['Feuille des prix', 'https://example.org/prix'],
      ['Billetterie', 'https://example.org/billets'],
      ['Page de l’événement', 'https://example.org/concert'],
      ['Voir sur Mobilizon', 'https://example.org/events/first'],
      ['Groupe sur Mobilizon', 'https://example.org/@leguit'],
    ])
    wrapper.unmount()
  })

  it('handles missing optional information and distinguishes missing events from errors', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetchEventDetails)
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('Réseau'))
      .mockResolvedValueOnce({
        ...event, picture: null, beginsOn: null, endsOn: null, organizer: null, category: null,
        tags: [], address: null, description: null, coordinates: null, eventUrl: null,
        organizerUrl: null, websiteUrl: null, ticketUrl: null, priceUrls: [],
      })
    const { wrapper, router } = await mountDetails('missing')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Événement introuvable')

    await router.push('/evenements/error')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Impossible de charger')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Concert')
    expect(wrapper.find('time').exists()).toBe(false)
    expect(wrapper.find('.event-details__cover').exists()).toBe(false)
    expect(wrapper.find('.event-details__description').exists()).toBe(false)
    expect(wrapper.find('.event-details__location').exists()).toBe(false)
    expect(wrapper.find('a.button').exists()).toBe(false)
    expect(logError).toHaveBeenCalledOnce()
    logError.mockRestore()
    wrapper.unmount()
  })

  it('does not replace a newer route with an older response', async () => {
    let resolveFirst!: (value: EventDetails | null) => void
    vi.mocked(fetchEventDetails)
      .mockReturnValueOnce(new Promise((done) => { resolveFirst = done }))
      .mockResolvedValueOnce({ ...event, uuid: 'second', title: 'Second événement' })
    const { wrapper, router } = await mountDetails()

    await router.push('/evenements/second')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Second événement')
    resolveFirst(event)
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Second événement')
    wrapper.unmount()
  })

  it('uses cached favorite details when the network is unavailable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem('leguit:favorites', JSON.stringify([event]))
    localStorage.setItem('leguit:favorite-details', JSON.stringify([event]))
    vi.mocked(fetchEventDetails).mockRejectedValueOnce(new Error('Hors connexion'))
    const { wrapper } = await mountDetails()
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Concert')
    expect(wrapper.get('.event-details__description strong').text()).toBe('à tous')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows the favorite preview when full details were never cached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const preview = {
      uuid: event.uuid, title: event.title, picture: event.picture, beginsOn: event.beginsOn,
      showStartTime: event.showStartTime, timezone: event.timezone, organizer: event.organizer,
      category: event.category, tags: event.tags, address: event.address,
    }
    localStorage.setItem('leguit:favorites', JSON.stringify([preview]))
    vi.mocked(fetchEventDetails).mockRejectedValueOnce(new Error('Hors connexion'))
    const { wrapper } = await mountDetails()
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Concert')
    expect(wrapper.get('.event-details__favorite').attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('.event-details__description').exists()).toBe(false)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('links to an address search when coordinates are absent', async () => {
    vi.mocked(fetchEventDetails).mockResolvedValueOnce({ ...event, coordinates: null })
    const { wrapper } = await mountDetails()
    await flushPromises()

    expect(wrapper.find('[data-testid="map"]').exists()).toBe(false)
    expect(wrapper.get('a[aria-label^="Ouvrir dans Google Maps"]').attributes('href'))
      .toBe('https://www.google.com/maps/search/?api=1&query=Le%20Tube%2C%20Seignosse')
    wrapper.unmount()
  })
})
