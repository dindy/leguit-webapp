import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchUpcomingEvents, type EventPreview } from '../services/mobilizon'
import HomeView from './HomeView.vue'

vi.mock('../services/mobilizon', () => ({ fetchUpcomingEvents: vi.fn() }))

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
    let resolveEvents!: (events: EventPreview[]) => void
    vi.mocked(fetchUpcomingEvents).mockReturnValue(new Promise((resolve) => {
      resolveEvents = resolve
    }))
    const wrapper = mountHome()

    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="status"]').text()).toContain('Chargement')
    resolveEvents([
      { uuid: 'first', title: 'Concert', picture: { url: 'https://example.org/cover.jpg', alt: 'Affiche' } },
      { uuid: 'second', title: 'Rencontre', picture: null },
    ])
    await flushPromises()

    const cards = wrapper.findAll('article')
    expect(cards.map((card) => card.get('h2').text())).toEqual(['Concert', 'Rencontre'])
    expect(cards[0].get('img').attributes()).toMatchObject({ src: 'https://example.org/cover.jpg', alt: 'Affiche' })
    expect(cards[1].find('img').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows an explicit empty state', async () => {
    vi.mocked(fetchUpcomingEvents).mockResolvedValue([])
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('[role="status"]').text()).toContain('Aucun événement')
    wrapper.unmount()
  })

  it('refreshes upcoming events when returning to the home view', async () => {
    vi.mocked(fetchUpcomingEvents).mockResolvedValue([])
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
      .mockResolvedValueOnce([{ uuid: 'first', title: 'Concert', picture: null }])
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

  it('sizes ordered masonry columns and resets their height on mobile', async () => {
    let observer: TestResizeObserver | undefined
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
    vi.mocked(fetchUpcomingEvents).mockResolvedValue([
      { uuid: 'first', title: 'Un', picture: null },
      { uuid: 'second', title: 'Deux', picture: null },
      { uuid: 'third', title: 'Trois', picture: null },
    ])
    const wrapper = mountHome()
    await flushPromises()
    const list = wrapper.get('ul').element as HTMLUListElement
    list.style.setProperty('--event-columns', '2')
    Array.from(list.children).forEach((item, index) => {
      const element = item as HTMLLIElement
      element.style.marginBottom = '24px'
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ height: [100, 150, 200][index] }),
      )
    })

    expect(observer).toBeDefined()
    expect(getComputedStyle(list).getPropertyValue('--event-columns')).toBe('2')
    observer?.trigger()
    await wrapper.vm.$nextTick()
    expect(list.style.height).toBe('349px')
    expect(list.classList.contains('events-list--masonry')).toBe(true)

    list.style.setProperty('--event-columns', '1')
    observer?.trigger()
    await wrapper.vm.$nextTick()
    expect(list.style.height).toBe('')
    expect(list.classList.contains('events-list--masonry')).toBe(false)
    wrapper.unmount()
  })
})
