import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { routes } from './router'
import { fetchEventDetails, fetchUpcomingEvents } from './services/mobilizon'

// Vérifie la navigation et le menu sans dépendre de l'API Mobilizon.
vi.mock('./services/mobilizon', () => ({
  EVENT_PAGE_SIZE: 24,
  fetchUpcomingEvents: vi.fn().mockResolvedValue({ events: [], total: 0 }),
  fetchEventDetails: vi.fn(),
}))

async function mountApp(path = '/') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  return { router, wrapper }
}

describe('navigation', () => {
  it('opens the event details from the home card', async () => {
    const preview = {
      uuid: 'first', title: 'Concert', picture: null, beginsOn: null, showStartTime: false,
      timezone: null, organizer: null, category: null, tags: [], address: null,
    }
    vi.mocked(fetchUpcomingEvents).mockResolvedValueOnce({ events: [preview], total: 1 })
    vi.mocked(fetchEventDetails).mockResolvedValueOnce({
      ...preview, endsOn: null, showEndTime: false, description: null, coordinates: null,
      eventUrl: null, organizerUrl: null, websiteUrl: null, ticketUrl: null, priceUrls: [],
    })
    const { router, wrapper } = await mountApp()
    await flushPromises()

    const link = wrapper.get('article h2 a')
    expect(link.attributes('href')).toBe('/evenements/first')
    await link.trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('event-details'))
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Concert')
    expect(fetchEventDetails).toHaveBeenCalledWith('first')

    expect(wrapper.findAll('a.button--shortcut')).toHaveLength(0)
    const back = wrapper.get('a.event-back')
    expect(back.attributes('href')).toBe('/')
    expect(back.attributes('aria-label')).toBe('Retour à l’accueil')
    await back.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('home')
    expect(wrapper.find('a.event-back').exists()).toBe(false)
    expect(wrapper.findAll('a.button--shortcut')).toHaveLength(2)
    wrapper.unmount()
  })

  it('navigates between the three views and supports browser history', async () => {
    const { router, wrapper } = await mountApp()
    expect(wrapper.get('h1').text()).toBe('Accueil')

    await wrapper.get('a[href="/favoris"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Mes favoris')
    expect(wrapper.get('a[href="/favoris"]').attributes('aria-current')).toBe('page')
    expect(document.activeElement).toBe(wrapper.get('main').element)

    await wrapper.get('a[href="/selection"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Sélection du Guit')
    expect(wrapper.get('a[href="/selection"]').attributes('aria-current')).toBe('page')

    router.back()
    await vi.waitFor(() => expect(wrapper.get('h1').text()).toBe('Mes favoris'))
    wrapper.unmount()
  })

  it('opens a view directly and displays an unknown route explicitly', async () => {
    const { wrapper } = await mountApp('/selection')
    expect(wrapper.get('h1').text()).toBe('Sélection du Guit')
    wrapper.unmount()

    const notFound = await mountApp('/inconnu')
    expect(notFound.wrapper.get('h1').text()).toBe('Page introuvable')
    await notFound.wrapper.get('main a').trigger('click')
    await flushPromises()
    expect(notFound.wrapper.get('h1').text()).toBe('Accueil')
    notFound.wrapper.unmount()
  })

  it('opens and closes the mobile menu and navigates to favorites', async () => {
    const { wrapper } = await mountApp()
    const dialog = wrapper.get('dialog').element as HTMLDialogElement
    // Simule les méthodes du dialogue natif absentes de l'environnement de test.
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => {
      dialog.removeAttribute('open')
      dialog.dispatchEvent(new Event('close'))
    }

    const menuButton = wrapper.get('button[aria-label="Ouvrir le menu"]')
    await menuButton.trigger('click')
    expect(dialog.open).toBe(true)
    expect(menuButton.attributes('aria-expanded')).toBe('true')

    await wrapper.get('dialog').trigger('cancel')
    expect(dialog.open).toBe(false)
    expect(menuButton.attributes('aria-expanded')).toBe('false')

    await menuButton.trigger('click')
    await wrapper.get('dialog').trigger('keydown', { key: 'Escape' })
    expect(dialog.open).toBe(false)

    await menuButton.trigger('click')
    await wrapper.get('dialog').get('a[href="/favoris"]').trigger('click')
    await flushPromises()
    expect(dialog.open).toBe(false)
    expect(wrapper.get('h1').text()).toBe('Mes favoris')
    expect(wrapper.get('a[aria-label="Retour à l’accueil"]').attributes('href')).toBe('/')

    await wrapper.get('a[aria-label="Retour à l’accueil"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Accueil')
    wrapper.unmount()
  })

  it('closes the mobile menu when switching to desktop', async () => {
    const { wrapper } = await mountApp()
    const dialog = wrapper.get('dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')

    const menuButton = wrapper.get('button[aria-label="Ouvrir le menu"]')
    await menuButton.trigger('click')
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(dialog.open).toBe(true)

    menuButton.element.setAttribute('style', 'display: none')
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(dialog.open).toBe(false)
    expect(menuButton.attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('keeps the menu state when reopened before its close event', async () => {
    const { wrapper } = await mountApp()
    const dialog = wrapper.get('dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    const menuButton = wrapper.get('button[aria-label="Ouvrir le menu"]')

    await menuButton.trigger('click')
    await wrapper.get('button[aria-label="Fermer le menu"]').trigger('click')
    await menuButton.trigger('click')
    dialog.dispatchEvent(new Event('close'))
    await flushPromises()

    expect(dialog.open).toBe(true)
    expect(menuButton.attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })
})
