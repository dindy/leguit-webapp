import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchUpcomingEvents, type EventPage } from '../services/mobilizon'
import { useEventsStore } from '../stores/events'
import HomeView from './HomeView.vue'

const noDetails = {
  beginsOn: '2099-01-01T00:00:00Z', showStartTime: false, timezone: null, organizer: null, category: null, tags: [], address: null,
}

// Simule le service pour vérifier les états de l'accueil et son chargement progressif.
vi.mock('../services/mobilizon', () => ({ EVENT_PAGE_SIZE: 24, fetchUpcomingEvents: vi.fn() }))

beforeEach(() => {
  vi.mocked(fetchUpcomingEvents).mockReset()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function mountHome() {
  return mount(HomeView, { attachTo: document.body, global: { plugins: [createPinia()] } })
}

describe('HomeView', () => {
  it('shows loading then event cards with optional images', async () => {
    let resolveEvents!: (page: EventPage) => void
    vi.mocked(fetchUpcomingEvents).mockReturnValue(new Promise((resolve) => {
      resolveEvents = resolve
    }))
    const wrapper = mountHome()

    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="status"]').text()).toContain('Chargement')
    expect(wrapper.find('[role="status"] .app-icon svg').exists()).toBe(true)
    resolveEvents({
      events: [
        { ...noDetails, uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: 'Affiche' } },
        { ...noDetails, uuid: 'second', title: 'Rencontre', picture: null },
      ],
      total: 2,
    })
    await flushPromises()

    const cards = wrapper.findAll('article')
    expect(cards.map((card) => card.get('h2').text())).toEqual(['Concert', 'Rencontre'])
    expect(cards[0].get('img').attributes()).toMatchObject({ src: 'https://example.org/cover.jpg', alt: 'Affiche' })
    expect(cards[1].find('.event-card__cover').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows an explicit empty state', async () => {
    vi.mocked(fetchUpcomingEvents).mockResolvedValue({ events: [], total: 0 })
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('[role="status"]').text()).toContain('Aucun événement')
    wrapper.unmount()
  })

  it('refreshes upcoming events when returning to the home view', async () => {
    vi.mocked(fetchUpcomingEvents).mockResolvedValue({ events: [], total: 0 })
    const pinia = createPinia()
    const first = mount(HomeView, { global: { plugins: [pinia] } })
    await flushPromises()
    first.unmount()

    const second = mount(HomeView, { global: { plugins: [pinia] } })
    await flushPromises()
    expect(fetchUpcomingEvents).toHaveBeenCalledTimes(2)
    second.unmount()
  })

  it('reports loading errors and retries on request', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetchUpcomingEvents)
      .mockRejectedValueOnce(new Error('Réseau indisponible'))
      .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'first', title: 'Concert', picture: null }], total: 1 })
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Impossible de charger')
    expect(logError).toHaveBeenCalledOnce()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('article h2').text()).toBe('Concert')
    wrapper.unmount()
  })

  it('hides the previous list when a new filter fails and allows a retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetchUpcomingEvents)
      .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'first', title: 'Concert', picture: null }], total: 1 })
      .mockRejectedValueOnce(new Error('Réseau indisponible'))
      .mockResolvedValueOnce({ events: [], total: 0 })
    const pinia = createPinia()
    const wrapper = mount(HomeView, { global: { plugins: [pinia] } })
    await flushPromises()
    useEventsStore(pinia).selectWhen('Demain')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.find('article').exists()).toBe(false)
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('article').exists()).toBe(false)
    wrapper.unmount()
  })

  it('loads the next page when the sentinel intersects and stops at the end', async () => {
    let observer: TestIntersectionObserver | undefined
    // Déclenche les intersections explicitement sans dépendre du défilement de jsdom.
    class TestIntersectionObserver implements IntersectionObserver {
      root = null
      rootMargin = '300px 0px'
      scrollMargin = '0px'
      thresholds = [0]
      target: Element | null = null

      constructor(private callback: IntersectionObserverCallback) {
        observer = this
      }

      observe(target: Element) { this.target = target }
      unobserve() { this.target = null }
      disconnect() { this.target = null }
      takeRecords(): IntersectionObserverEntry[] { return [] }
      trigger(target: Element) {
        const bounds = target.getBoundingClientRect()
        this.callback([{
          target,
          isIntersecting: true,
          intersectionRatio: 1,
          boundingClientRect: bounds,
          intersectionRect: bounds,
          rootBounds: null,
          time: 0,
        }], this)
      }
    }
    vi.stubGlobal('IntersectionObserver', TestIntersectionObserver)
    let resolveNext!: (page: EventPage) => void
    vi.mocked(fetchUpcomingEvents)
      .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'first', title: 'Un', picture: null }], total: 25 })
      .mockReturnValueOnce(new Promise((resolve) => { resolveNext = resolve }))
    const wrapper = mountHome()
    await flushPromises()

    const button = wrapper.get('button[aria-disabled]').element
    expect(observer?.target).toBe(button)
    observer?.trigger(button)
    observer?.trigger(button)
    await wrapper.vm.$nextTick()
    expect(fetchUpcomingEvents).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[role="status"]').text()).toContain('Chargement')
    expect(wrapper.find('[role="status"] .app-icon svg').exists()).toBe(true)
    expect(wrapper.findAll('article')).toHaveLength(1)

    resolveNext({
      events: [
        { ...noDetails, uuid: 'first', title: 'Un', picture: null },
        { ...noDetails, uuid: 'second', title: 'Deux', picture: null },
      ],
      total: 25,
    })
    await flushPromises()
    expect(wrapper.findAll('article h2').map((heading) => heading.text())).toEqual(['Un', 'Deux'])
    expect(wrapper.find('button[aria-disabled]').exists()).toBe(false)
    wrapper.unmount()
    expect(observer?.target).toBe(null)
  })

  it('preserves loaded events and allows retrying a failed next page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetchUpcomingEvents)
      .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'first', title: 'Un', picture: null }], total: 25 })
      .mockRejectedValueOnce(new Error('Réseau indisponible'))
      .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'second', title: 'Deux', picture: null }], total: 25 })
    const wrapper = mountHome()
    await flushPromises()

    await wrapper.get('button[aria-disabled]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('suite des événements')
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(fetchUpcomingEvents).toHaveBeenCalledTimes(2)

    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.findAll('article h2').map((heading) => heading.text())).toEqual(['Un', 'Deux'])
    expect(fetchUpcomingEvents).toHaveBeenCalledTimes(3)
    wrapper.unmount()
  })

  it('sizes ordered masonry columns and resets their height on mobile', async () => {
    let observer: TestResizeObserver | undefined
    // Simule les changements de dimensions, que jsdom ne calcule pas automatiquement.
    class TestResizeObserver implements ResizeObserver {
      constructor(private callback: ResizeObserverCallback) {
        observer = this
      }

      observe() {}
      unobserve() {}
      disconnect() {}
      trigger() {
        this.callback([], this)
      }
    }
    vi.stubGlobal('ResizeObserver', TestResizeObserver)
    vi.mocked(fetchUpcomingEvents).mockResolvedValue({
      events: [
        { ...noDetails, uuid: 'first', title: 'Un', picture: null },
        { ...noDetails, uuid: 'second', title: 'Deux', picture: null },
        { ...noDetails, uuid: 'third', title: 'Trois', picture: null },
        { ...noDetails, uuid: 'fourth', title: 'Quatre', picture: null },
        { ...noDetails, uuid: 'fifth', title: 'Cinq', picture: null },
        { ...noDetails, uuid: 'sixth', title: 'Six', picture: null },
        { ...noDetails, uuid: 'seventh', title: 'Sept', picture: null },
      ],
      total: 7,
    })
    const wrapper = mountHome()
    await flushPromises()
    const list = wrapper.get('ul').element as HTMLUListElement
    list.style.setProperty('--event-columns', '2')
    const breaks = list.querySelectorAll('.events-list__break')
    expect(breaks).toHaveLength(3)
    breaks.forEach((element) => {
      expect(element.getAttribute('aria-hidden')).toBe('true')
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ height: 1000 }))
    })
    list.querySelectorAll('.events-list__item').forEach((item, index) => {
      const element = item as HTMLLIElement
      element.style.marginBottom = '24px'
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ height: [100, 150, 200, 300, 120, 160, 50][index] }),
      )
    })

    expect(observer).toBeDefined()
    expect(getComputedStyle(list).getPropertyValue('--event-columns')).toBe('2')
    observer?.trigger()
    await wrapper.vm.$nextTick()
    expect(list.style.height).toBe('683px')
    expect(list.classList.contains('events-list--masonry')).toBe(true)

    list.style.setProperty('--event-columns', '4')
    observer?.trigger()
    await wrapper.vm.$nextTick()
    expect(list.style.height).toBe('359px')

    list.style.setProperty('--event-columns', '3')
    observer?.trigger()
    await wrapper.vm.$nextTick()
    expect(list.style.height).toBe('523px')

    list.style.setProperty('--event-columns', '1')
    observer?.trigger()
    await wrapper.vm.$nextTick()
    expect(list.style.height).toBe('')
    expect(list.classList.contains('events-list--masonry')).toBe(false)
    wrapper.unmount()
  })
})
