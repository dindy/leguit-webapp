import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { routes } from './router'
import { fetchEventDetails, fetchUpcomingEvents } from './services/mobilizon'

// Vérifie la navigation et le menu sans dépendre de l'API Mobilizon.
vi.mock('./services/mobilizon', () => ({
  EVENT_PAGE_SIZE: 24,
  fetchUpcomingEvents: vi.fn().mockResolvedValue({ events: [], total: 0 }),
  fetchEventDetails: vi.fn(),
}))

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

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
  it('confirms additions and removals and links to the favorites view', async () => {
    const preview = {
      uuid: 'first', title: 'Concert', picture: null, beginsOn: null, showStartTime: false,
      timezone: null, organizer: null, category: null, tags: [], address: null,
    }
    vi.mocked(fetchUpcomingEvents).mockResolvedValueOnce({ events: [preview], total: 1 })
    const { router, wrapper } = await mountApp()
    await flushPromises()

    await wrapper.get('.event-card__favorite').trigger('click')
    expect(wrapper.get('[role="status"].visually-hidden').text()).toBe('Événement ajouté aux favoris.')
    expect(wrapper.get('.toast').text()).toContain('Événement ajouté aux favoris.')
    expect(wrapper.get('.toast a').attributes('href')).toBe('/favoris')
    const close = wrapper.get('.toast button')
    expect(close.classes()).toContain('button--round')
    expect(close.attributes('aria-label')).toBe('Fermer la notification')
    expect(close.find('svg').exists()).toBe(true)
    expect(close.text()).toBe('')

    await wrapper.get('.event-card__favorite').trigger('click')
    expect(wrapper.get('[role="status"].visually-hidden').text()).toBe('Événement retiré des favoris.')
    expect(wrapper.get('.toast').text()).toContain('Événement retiré des favoris.')
    expect(wrapper.find('.toast a').exists()).toBe(false)
    const mainFocus = vi.spyOn(wrapper.get('main').element as HTMLElement, 'focus')
    const closeButton = wrapper.get('.toast button').element as HTMLButtonElement
    closeButton.focus()
    await wrapper.get('.toast button').trigger('click')
    expect(wrapper.find('.toast').exists()).toBe(false)
    expect(mainFocus).toHaveBeenCalledWith({ preventScroll: true })
    mainFocus.mockRestore()

    await wrapper.get('.event-card__favorite').trigger('click')
    await wrapper.get('.toast a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('favorites')
    expect(wrapper.find('.toast').exists()).toBe(false)
    expect(wrapper.findAll('article')).toHaveLength(1)
    await wrapper.get('.event-card__favorite').trigger('click')
    await wrapper.get('.event-card__favorite').trigger('click')
    expect(wrapper.get('.toast').text()).toContain('Événement ajouté aux favoris.')
    expect(wrapper.find('.toast a').exists()).toBe(false)
    await router.push('/')
    await flushPromises()
    expect(wrapper.get('.toast a').attributes('href')).toBe('/favoris')
    wrapper.unmount()
  })

  it('closes confirmations after five seconds and restarts the delay for a new action', async () => {
    const preview = {
      uuid: 'first', title: 'Concert', picture: null, beginsOn: null, showStartTime: false,
      timezone: null, organizer: null, category: null, tags: [], address: null,
    }
    vi.mocked(fetchUpcomingEvents).mockResolvedValueOnce({ events: [preview], total: 1 })
    const { wrapper } = await mountApp()
    await flushPromises()
    vi.useFakeTimers()

    await wrapper.get('.event-card__favorite').trigger('click')
    vi.advanceTimersByTime(4999)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.toast').text()).toContain('ajouté')
    await wrapper.get('.event-card__favorite').trigger('click')
    vi.advanceTimersByTime(4999)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.toast').text()).toContain('retiré')

    const closeButton = wrapper.get('.toast button').element as HTMLButtonElement
    closeButton.focus()
    const mainFocus = vi.spyOn(wrapper.get('main').element as HTMLElement, 'focus')
    vi.advanceTimersByTime(1)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.toast').exists()).toBe(false)
    expect(wrapper.get('[role="status"].visually-hidden').text()).toBe('')
    expect(document.activeElement).toBe(wrapper.get('main').element)
    expect(mainFocus).toHaveBeenCalledWith({ preventScroll: true })
    wrapper.unmount()
  })

  it('does not confirm a failed change or restore a previous confirmation', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const preview = {
      uuid: 'first', title: 'Concert', picture: null, beginsOn: null, showStartTime: false,
      timezone: null, organizer: null, category: null, tags: [], address: null,
    }
    vi.mocked(fetchUpcomingEvents).mockResolvedValueOnce({ events: [preview], total: 1 })
    const { wrapper } = await mountApp()
    await flushPromises()
    await wrapper.get('.event-card__favorite').trigger('click')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota dépassé') })
    await wrapper.get('.event-card__favorite').trigger('click')

    expect(wrapper.get('[role="alert"]').text()).toContain('Impossible d’enregistrer')
    expect(wrapper.get('[role="status"].visually-hidden').text()).toBe('')
    expect(wrapper.get('.event-card__favorite').attributes('aria-pressed')).toBe('true')
    vi.useFakeTimers()
    vi.advanceTimersByTime(5000)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.get('[role="alert"] button').trigger('click')
    expect(wrapper.find('.toast').exists()).toBe(false)
    wrapper.unmount()
  })

  it('reports an unreadable favorites store and retries without overwriting it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem('leguit:favorites', 'invalid')
    const { wrapper } = await mountApp('/favoris')
    expect(wrapper.get('[role="alert"]').text()).toContain('Impossible de lire vos favoris')
    expect(wrapper.get('main [role="status"]').text()).toContain('indisponibles')
    expect(localStorage.getItem('leguit:favorites')).toBe('invalid')

    localStorage.removeItem('leguit:favorites')
    await wrapper.get('[role="alert"] button').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('main [role="status"]').text()).toContain('Aucun événement')
    wrapper.unmount()
  })

  it('keeps favorites across views and reloads, retaining removals until the view is reopened', async () => {
    const preview = {
      uuid: 'later', title: 'Concert', picture: null, beginsOn: '2028-02-01T20:00:00Z',
      showStartTime: true, timezone: 'Europe/Paris', organizer: null, category: null, tags: [], address: null,
    }
    const earlier = { ...preview, uuid: 'earlier', title: 'Rencontre', beginsOn: '2028-01-01T20:00:00Z' }
    vi.mocked(fetchUpcomingEvents).mockResolvedValueOnce({ events: [preview, earlier], total: 2 })
    vi.mocked(fetchEventDetails).mockResolvedValueOnce({
      ...earlier, endsOn: null, showEndTime: false, description: null, coordinates: null,
      eventUrl: null, organizerUrl: null, websiteUrl: null, ticketUrl: null, priceUrls: [],
    })
    const { router, wrapper } = await mountApp()
    await flushPromises()
    for (const button of wrapper.findAll('.event-card__favorite')) await button.trigger('click')
    expect(router.currentRoute.value.name).toBe('home')
    await router.push('/favoris')
    await flushPromises()
    expect(wrapper.findAll('article h2').map((heading) => heading.text())).toEqual(['Rencontre', 'Concert'])

    await wrapper.findAll('.event-card__favorite')[0].trigger('click')
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(wrapper.findAll('.event-card__favorite')[0].attributes('aria-pressed')).toBe('false')
    await wrapper.get('article h2 a').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('event-details'))
    await flushPromises()
    expect(wrapper.get('.event-details__favorite').attributes('aria-pressed')).toBe('false')
    await wrapper.get('.event-details__favorite').trigger('click')
    expect(wrapper.get('.event-details__favorite').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.toast').text()).toContain('Événement ajouté aux favoris.')

    await router.push('/favoris')
    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(2)
    await wrapper.findAll('.event-card__favorite')[0].trigger('click')
    await router.push('/')
    await flushPromises()
    await router.push('/favoris')
    await flushPromises()
    expect(wrapper.findAll('article h2').map((heading) => heading.text())).toEqual(['Concert'])
    wrapper.unmount()

    const reloaded = await mountApp('/favoris')
    expect(reloaded.wrapper.findAll('article h2').map((heading) => heading.text())).toEqual(['Concert'])
    reloaded.wrapper.unmount()
  })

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

  it('returns home when the active desktop shortcut is selected again', async () => {
    const { router, wrapper } = await mountApp()
    const shortcuts = () => wrapper.findAll('.desktop-shortcuts a')
    expect(shortcuts().map((link) => link.attributes('href'))).toEqual(['/favoris', '/selection'])

    await shortcuts()[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('favorites')
    expect(shortcuts()[0].attributes('href')).toBe('/')
    expect(shortcuts()[0].attributes('aria-label')).toBe('Retour à l’accueil depuis Mes favoris')
    expect(shortcuts()[0].attributes('aria-current')).toBeUndefined()
    expect(shortcuts()[0].classes()).toContain('button--selected')
    expect(shortcuts()[1].attributes('href')).toBe('/selection')
    await shortcuts()[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('home')
    expect(shortcuts()[0].classes()).not.toContain('button--selected')

    await shortcuts()[1].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('recommendations')
    expect(shortcuts()[1].attributes('href')).toBe('/')
    expect(shortcuts()[1].attributes('aria-label')).toBe('Retour à l’accueil depuis Sélection du Guit')
    expect(shortcuts()[1].classes()).toContain('button--selected')
    await shortcuts()[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('favorites')
    expect(shortcuts()[0].classes()).toContain('button--selected')
    expect(shortcuts()[1].classes()).not.toContain('button--selected')
    await shortcuts()[1].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('recommendations')
    await shortcuts()[1].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('home')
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

  it('opens the mobile date filter and closes it with focus and scrolling restored', async () => {
    const { wrapper } = await mountApp()
    const dialog = wrapper.get('#when-dialog').element as HTMLDialogElement
    dialog.showModal = () => {
      dialog.setAttribute('open', '')
      wrapper.get<HTMLButtonElement>('button[aria-label="Fermer le filtre Quand ?"]').element.focus()
    }
    dialog.close = () => dialog.removeAttribute('open')
    const button = wrapper.get('summary[aria-label="Quand ? : À venir"]')
    const details = wrapper.get('.when-filter details').element as HTMLDetailsElement
    document.documentElement.style.overflow = 'auto'

    await button.trigger('click')
    await vi.waitFor(() => expect(dialog.open).toBe(true))
    expect(details.open).toBe(true)
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(document.activeElement).toBe(wrapper.get('button[aria-label="Fermer le filtre Quand ?"]').element)
    expect(wrapper.get('#when-title').text()).toBe('Quand ?')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(dialog.open).toBe(false)
    expect(details.open).toBe(false)
    expect(document.activeElement).toBe(button.element)
    expect(document.documentElement.style.overflow).toBe('auto')

    await button.trigger('click')
    await vi.waitFor(() => expect(dialog.open).toBe(true))
    await wrapper.get('button[aria-label="Fermer le filtre Quand ?"]').trigger('click')
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(button.element)
    document.documentElement.style.removeProperty('overflow')
    wrapper.unmount()
  })

  it('adapts the open date filter to desktop and closes on outside click or navigation', async () => {
    const { router, wrapper } = await mountApp()
    const dialog = wrapper.get('#when-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    const root = wrapper.get<HTMLElement>('.when-filter').element
    const button = wrapper.get('summary[aria-label="Quand ? : À venir"]')
    const details = wrapper.get('.when-filter details').element as HTMLDetailsElement

    await button.trigger('click')
    await vi.waitFor(() => expect(dialog.open).toBe(true))
    root.style.setProperty('--when-filter-desktop', '1')
    window.dispatchEvent(new Event('resize'))
    await wrapper.vm.$nextTick()
    expect(dialog.open).toBe(false)
    expect(wrapper.find('#when-panel').exists()).toBe(true)
    expect(details.open).toBe(true)
    expect(document.documentElement.style.overflow).not.toBe('hidden')

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(details.open).toBe(false)

    await button.trigger('click')
    expect(details.open).toBe(true)
    await button.trigger('click')
    expect(details.open).toBe(false)
    await button.trigger('click')
    root.style.setProperty('--when-filter-desktop', '0')
    window.dispatchEvent(new Event('resize'))
    await wrapper.vm.$nextTick()
    expect(dialog.open).toBe(true)
    await router.push('/selection')
    await flushPromises()
    expect(wrapper.find('summary[aria-label="Quand ? : À venir"]').exists()).toBe(true)
    expect(dialog.open).toBe(false)
    expect(document.documentElement.style.overflow).not.toBe('hidden')
    await button.trigger('click')
    await vi.waitFor(() => expect(document.documentElement.style.overflow).toBe('hidden'))
    await router.push('/favoris')
    await flushPromises()
    expect(wrapper.find('summary[aria-label="Quand ? : À venir"]').exists()).toBe(false)
    expect(document.documentElement.style.overflow).not.toBe('hidden')
    wrapper.unmount()
  })

  it('opens and closes the mobile menu and navigates to favorites', async () => {
    const { wrapper } = await mountApp()
    const dialog = wrapper.get('#app-menu').element as HTMLDialogElement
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

    await wrapper.get('#app-menu').trigger('cancel')
    expect(dialog.open).toBe(false)
    expect(menuButton.attributes('aria-expanded')).toBe('false')

    await menuButton.trigger('click')
    await wrapper.get('#app-menu').trigger('keydown', { key: 'Escape' })
    expect(dialog.open).toBe(false)

    await menuButton.trigger('click')
    await wrapper.get('#app-menu').get('a[href="/favoris"]').trigger('click')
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
    const dialog = wrapper.get('#app-menu').element as HTMLDialogElement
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
    const dialog = wrapper.get('#app-menu').element as HTMLDialogElement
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
