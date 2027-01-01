import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { routes } from './router'
import { fetchEventDetails, fetchUpcomingEvents, searchOrganizers } from './services/mobilizon'

// Vérifie la navigation et le menu sans dépendre de l'API Mobilizon.
vi.mock('./services/mobilizon', () => ({
  EVENT_PAGE_SIZE: 24,
  fetchUpcomingEvents: vi.fn().mockResolvedValue({ events: [], total: 0 }),
  fetchEventDetails: vi.fn(),
  fetchCategories: vi.fn().mockResolvedValue([
    { id: 'MUSIC', name: 'Musique' },
    { id: 'THEATRE', name: 'Théâtre' },
  ]),
  searchOrganizers: vi.fn().mockResolvedValue({
    organizers: [{ id: 'circus', name: 'Le Circus', avatarUrl: null }],
    total: 1,
  }),
}))

beforeEach(() => {
  localStorage.clear()
  vi.mocked(fetchEventDetails).mockReset()
})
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
      uuid: 'first', title: 'Concert', picture: null, beginsOn: '2099-01-01T00:00:00Z', showStartTime: false,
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
      uuid: 'first', title: 'Concert', picture: null, beginsOn: '2099-01-01T00:00:00Z', showStartTime: false,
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
      uuid: 'first', title: 'Concert', picture: null, beginsOn: '2099-01-01T00:00:00Z', showStartTime: false,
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
    vi.mocked(fetchEventDetails).mockImplementation(async (uuid) => ({
      ...(uuid === 'earlier' ? earlier : preview),
      endsOn: null, showEndTime: false, description: null, coordinates: null,
      eventUrl: null, organizerUrl: null, websiteUrl: null, ticketUrl: null, priceUrls: [],
    }))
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
      uuid: 'first', title: 'Concert', picture: null, beginsOn: '2099-01-01T00:00:00Z', showStartTime: false,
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
    const groupId = import.meta.env.VITE_MOBILIZON_GROUP_ID
    vi.mocked(fetchUpcomingEvents).mockResolvedValueOnce({
      events: [{
        uuid: 'selection', title: 'Choix du Guit', organizerId: groupId, picture: null,
        beginsOn: '2099-01-01T00:00:00Z', showStartTime: false, timezone: null,
        organizer: null, category: null, tags: [], address: null,
      }],
      total: 1,
    })
    const { wrapper } = await mountApp('/selection')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Sélection du Guit')
    expect(wrapper.get('main article').text()).toContain('Choix du Guit')
    expect(wrapper.find('button[aria-label="Où ? : Partout"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Quoi ? : Tout"]').exists()).toBe(false)
    expect(wrapper.find('#when-dialog .when-filter__shortcuts').exists()).toBe(true)
    expect(wrapper.find('#when-dialog .when-filter__calendar').exists()).toBe(true)
    wrapper.unmount()

    const notFound = await mountApp('/inconnu')
    expect(notFound.wrapper.get('h1').text()).toBe('Page introuvable')
    await notFound.wrapper.get('main a').trigger('click')
    await flushPromises()
    expect(notFound.wrapper.get('h1').text()).toBe('Accueil')
    notFound.wrapper.unmount()
  })

  it('opens the date filter drawer and restores focus and scrolling on close', async () => {
    const { wrapper } = await mountApp()
    const dialog = wrapper.get('#when-dialog').element as HTMLDialogElement
    dialog.showModal = () => {
      dialog.setAttribute('open', '')
      wrapper.get<HTMLButtonElement>('button[aria-label="Fermer le filtre Quand ?"]').element.focus()
    }
    dialog.close = () => dialog.removeAttribute('open')
    const button = wrapper.get('button[aria-label="Quand ? : À venir"]')
    const scrollY = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(240)
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    document.body.style.position = 'relative'
    document.body.style.top = '12px'

    await button.trigger('click')
    expect(dialog.open).toBe(true)
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(document.body.style.position).toBe('fixed')
    expect(document.body.style.top).toBe('-240px')
    expect(document.activeElement).toBe(wrapper.get('button[aria-label="Fermer le filtre Quand ?"]').element)
    expect(wrapper.get('#when-title').text()).toBe('Quand ?')

    scrollY.mockReturnValue(0)
    await wrapper.get('#when-dialog').trigger('keydown', { key: 'Escape' })
    expect(dialog.open).toBe(false)
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button.element)
    expect(document.body.style.position).toBe('relative')
    expect(document.body.style.top).toBe('12px')
    expect(scrollTo).toHaveBeenCalledWith(0, 240)

    await button.trigger('click')
    expect(dialog.open).toBe(true)
    await wrapper.get('#when-dialog').trigger('cancel')
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(button.element)

    await button.trigger('click')
    await wrapper.get('button[aria-label="Fermer le filtre Quand ?"]').trigger('click')
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(button.element)
    document.body.style.removeProperty('position')
    document.body.style.removeProperty('top')
    wrapper.unmount()
  })

  it('filters events by searched categories and keeps removable shortcuts', async () => {
    vi.mocked(fetchUpcomingEvents).mockClear()
    const { wrapper } = await mountApp()
    await flushPromises()
    const dialog = wrapper.get('#what-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    await wrapper.get('button[aria-label="Quoi ? : Tout"]').trigger('click')
    await flushPromises()

    const options = () => wrapper.findAll('#what-dialog .category-picker__option')
    const all = () => wrapper.get('#what-dialog .what-filter__shortcut').attributes('aria-pressed')
    const lastFilters = () => vi.mocked(fetchUpcomingEvents).mock.lastCall?.[3]

    await wrapper.get('#category-search').setValue(' THEA ')
    expect(options().map((option) => option.text())).toEqual(['Théâtre'])
    await options()[0].trigger('click')
    expect(all()).toBe('false')
    expect(lastFilters()).toEqual({ categoryOneOf: ['THEATRE'] })

    await wrapper.get('#category-search').setValue('')
    await options()[0].trigger('click')
    expect(lastFilters()).toEqual({ categoryOneOf: ['THEATRE', 'MUSIC'] })
    expect(wrapper.find('button[aria-label="Quoi ? : Théâtre, Musique"]').exists()).toBe(true)

    await wrapper.get('button[aria-label="Supprimer le raccourci Théâtre"]').trigger('click')
    expect(lastFilters()).toEqual({ categoryOneOf: ['MUSIC'] })
    expect(wrapper.find('button[aria-label="Supprimer le raccourci Théâtre"]').exists()).toBe(false)

    await wrapper.get('#what-dialog .what-filter__shortcut').trigger('click')
    expect(all()).toBe('true')
    expect(lastFilters()).toBeUndefined()
    // Le raccourci reste disponible après la désélection.
    expect(wrapper.find('button[aria-label="Supprimer le raccourci Musique"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('filters events by organizer and keeps a removable shortcut', async () => {
    vi.useFakeTimers()
    vi.mocked(searchOrganizers).mockClear()
    const preview = (uuid: string, title: string, organizerId: string) => ({
      uuid, title, organizerId, picture: null, beginsOn: '2099-01-01T00:00:00Z', showStartTime: false,
      timezone: null, organizer: null, category: null, tags: [], address: null,
    })
    const page = { events: [preview('a', 'Cirque', 'circus'), preview('b', 'Autre', 'other')], total: 2 }
    vi.mocked(fetchUpcomingEvents).mockResolvedValueOnce(page).mockResolvedValueOnce(page)
    const { wrapper } = await mountApp()
    await flushPromises()
    const dialog = wrapper.get('#what-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    await wrapper.get('button[aria-label="Quoi ? : Tout"]').trigger('click')
    await flushPromises()

    const organizerTab = wrapper.findAll('#what-dialog [role="tab"]')[1]
    await organizerTab.trigger('click')
    expect(searchOrganizers).not.toHaveBeenCalled()
    await wrapper.get('#organizer-search').setValue('C')
    vi.advanceTimersByTime(250)
    expect(searchOrganizers).not.toHaveBeenCalled()
    await wrapper.get('#organizer-search').setValue('Ci')
    vi.advanceTimersByTime(250)
    await flushPromises()
    await wrapper.get('#what-panel-organizers .filter__option').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('main article')).toHaveLength(1)
    expect(wrapper.get('main article').text()).toContain('Cirque')
    expect(wrapper.find('button[aria-label="Quoi ? : Le Circus"]').exists()).toBe(true)

    await wrapper.get('button[aria-label="Supprimer le raccourci Le Circus"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('button[aria-label="Quoi ? : Tout"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Supprimer le raccourci Le Circus"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('updates one new text shortcut per filter opening', async () => {
    vi.useFakeTimers()
    vi.mocked(fetchUpcomingEvents).mockClear()
    const { wrapper } = await mountApp()
    await flushPromises()
    const dialog = wrapper.get('#what-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    await wrapper.get('button[aria-label="Quoi ? : Tout"]').trigger('click')
    await wrapper.findAll('#what-dialog [role="tab"]')[2].trigger('click')

    await wrapper.get('#event-search').setValue(' concert ')
    expect(vi.mocked(fetchUpcomingEvents).mock.lastCall?.[3]).toEqual({ term: 'concert' })
    vi.advanceTimersByTime(500)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('button[aria-label="Quoi ? : « concert »"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Supprimer le raccourci « concert »"]').exists()).toBe(true)

    await wrapper.get('#event-search').setValue('spectacle')
    vi.advanceTimersByTime(500)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('button[aria-label="Supprimer le raccourci « concert »"]').exists()).toBe(false)
    expect(wrapper.findAll('button[aria-label^="Supprimer le raccourci"]')).toHaveLength(1)
    expect(wrapper.find('button[aria-label="Quoi ? : « spectacle »"]').exists()).toBe(true)

    await wrapper.get('button[aria-label="Fermer le filtre Quoi ?"]').trigger('click')
    await wrapper.get('button[aria-label="Quoi ? : « spectacle »"]').trigger('click')
    await wrapper.get('#event-search').setValue('théâtre')
    vi.advanceTimersByTime(500)
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('#what-dialog .custom-shortcut')).toHaveLength(2)
    expect(wrapper.findAll('button[aria-label="Supprimer le raccourci « théâtre »"]')).toHaveLength(1)

    await wrapper.get('#event-search').setValue('')
    await flushPromises()
    expect(wrapper.find('button[aria-label="Supprimer le raccourci « théâtre »"]').exists()).toBe(false)
    expect(wrapper.findAll('#what-dialog .custom-shortcut')).toHaveLength(1)
    expect(wrapper.get<HTMLInputElement>('#event-search').element.value).toBe('')
    wrapper.unmount()
  })

  it('switches the "Quoi ?" tabs with a click or the keyboard', async () => {
    const { wrapper } = await mountApp()
    const tabs = wrapper.findAll<HTMLButtonElement>('#what-dialog [role="tab"]')
    const state = () => tabs.map((tab) => tab.attributes('aria-selected'))
    const panel = (index: number) => wrapper.findAll<HTMLElement>('#what-dialog [role="tabpanel"]')[index].element
    expect(state()).toEqual(['true', 'false', 'false'])

    await tabs[1].trigger('click')
    expect(state()).toEqual(['false', 'true', 'false'])
    expect(panel(0).style.display).toBe('none')
    expect(panel(1).style.display).toBe('')

    await tabs[1].trigger('keydown', { key: 'End' })
    await tabs[2].trigger('keydown', { key: 'ArrowRight' })
    expect(state()).toEqual(['true', 'false', 'false'])
    expect(tabs.map((tab) => tab.attributes('tabindex'))).toEqual(['0', '-1', '-1'])
    wrapper.unmount()
  })

  it('applies each location filter change immediately', async () => {
    const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>()
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } })
    vi.mocked(fetchUpcomingEvents).mockClear()
    const { wrapper } = await mountApp()
    await flushPromises()
    const dialog = wrapper.get('#where-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    const position = { coords: { latitude: 57.64911, longitude: 10.40744 } } as GeolocationPosition

    await wrapper.get('button[aria-label="Où ? : Partout"]').trigger('click')
    const slider = wrapper.get<HTMLInputElement>('#where-radius')
    expect(slider.element.disabled).toBe(true)
    expect(slider.element.value).toBe('100')
    const [everywhere, nearby] = wrapper.findAll('#where-dialog .filter__shortcuts button')
    await nearby.trigger('click')
    getCurrentPosition.mock.calls[0][0](position)
    expect(fetchUpcomingEvents).toHaveBeenLastCalledWith(
      expect.any(String), 1, expect.any(AbortSignal), { location: 'u4pruy', radius: 50 })
    const superseded = vi.mocked(fetchUpcomingEvents).mock.lastCall![2]

    // Le glissement ne recharge rien avant le relâchement.
    slider.element.value = '20'
    await slider.trigger('input')
    expect(fetchUpcomingEvents).toHaveBeenCalledTimes(2)
    await slider.trigger('change')
    expect(superseded?.aborted).toBe(true)
    expect(fetchUpcomingEvents).toHaveBeenLastCalledWith(
      expect.any(String), 1, expect.any(AbortSignal), { location: 'u4pruy', radius: 20 })

    await everywhere.trigger('click')
    expect(fetchUpcomingEvents).toHaveBeenCalledTimes(4)

    // Une position obtenue après la fermeture est appliquée à son arrivée.
    await nearby.trigger('click')
    await wrapper.get('button[aria-label="Fermer le filtre Où ?"]').trigger('click')
    getCurrentPosition.mock.calls[1][0](position)
    expect(fetchUpcomingEvents).toHaveBeenCalledTimes(5)
    await flushPromises()

    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await wrapper.get('button[aria-label="Où ? : À proximité"]').trigger('click')
    await nearby.trigger('click')
    getCurrentPosition.mock.calls[2][1]!({ code: 1, message: 'denied' } as GeolocationPositionError)
    await flushPromises()
    expect(wrapper.get('#where-dialog [role="alert"]').text()).toContain('Accès à votre position refusé')
    expect(everywhere.attributes('aria-pressed')).toBe('true')
    Reflect.deleteProperty(navigator, 'geolocation')
    wrapper.unmount()
  })

  it('searches a city, filters around it and keeps it as a removable shortcut', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ features: [{ geometry: { coordinates: [10.40744, 57.64911] }, properties: { name: 'Bayonne' } }] }),
    }))
    vi.mocked(fetchUpcomingEvents).mockClear()
    const { wrapper } = await mountApp()
    await flushPromises()
    const dialog = wrapper.get('#where-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    await wrapper.get('button[aria-label="Où ? : Partout"]').trigger('click')

    const input = wrapper.get('#where-dialog input[role="combobox"]')
    await input.setValue('bayo')
    await vi.waitFor(() => expect(wrapper.find('#where-dialog [role="option"]').exists()).toBe(true))
    await input.trigger('keydown', { key: 'Enter' })
    expect(fetchUpcomingEvents).toHaveBeenLastCalledWith(
      expect.any(String), 1, expect.any(AbortSignal), { location: 'u4pruy', radius: 50 })
    expect(wrapper.find('button[aria-label="Où ? : Bayonne"]').exists()).toBe(true)
    expect(JSON.parse(localStorage.getItem('leguit:where-shortcuts')!)).toEqual([{ name: 'Bayonne', location: 'u4pruy' }])

    await wrapper.get('button[aria-label="Supprimer le raccourci Bayonne"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('button[aria-label="Où ? : Partout"]').exists()).toBe(true)
    expect(localStorage.getItem('leguit:where-shortcuts')).toBe('[]')
    vi.unstubAllGlobals()
    wrapper.unmount()
  })

  it('applies date shortcuts immediately on the home view', async () => {
    const preview = {
      uuid: 'first', title: 'Concert', picture: null, beginsOn: '2099-01-01T00:00:00Z', showStartTime: false,
      timezone: null, organizer: null, category: null, tags: [], address: null,
    }
    let resolveFilter!: (value: { events: typeof preview[]; total: number }) => void
    vi.mocked(fetchUpcomingEvents)
      .mockResolvedValueOnce({ events: [preview], total: 1 })
      .mockReturnValueOnce(new Promise((resolve) => { resolveFilter = resolve }))
    const { router, wrapper } = await mountApp()
    await flushPromises()
    const dialog = wrapper.get('#when-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    await wrapper.get('button[aria-label="Quand ? : À venir"]').trigger('click')
    const shortcuts = wrapper.findAll('.when-filter__shortcuts button')
    expect(shortcuts.map((button) => button.text())).toEqual(['À venir', 'Aujourd’hui', 'Demain', 'Ce week-end'])
    expect(shortcuts[0].attributes('aria-pressed')).toBe('true')

    await shortcuts[1].trigger('click')
    expect(shortcuts[1].attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('button[aria-label="Quand ? : Aujourd’hui"]').exists()).toBe(true)
    expect(wrapper.find('article').exists()).toBe(false)
    expect(wrapper.get('main [role="status"]').text()).toContain('Chargement')
    resolveFilter({ events: [], total: 0 })
    await flushPromises()
    expect(wrapper.find('article').exists()).toBe(false)
    expect(wrapper.get('main [role="status"]').text()).toContain('Aucun événement')
    await router.push('/selection')
    await flushPromises()
    expect(wrapper.find('.when-filter__shortcuts').exists()).toBe(true)
    expect(wrapper.find('.when-filter__calendar').exists()).toBe(true)
    wrapper.unmount()
  })

  it('keeps the drawer open on resize and closes on backdrop click or navigation', async () => {
    const { router, wrapper } = await mountApp()
    const dialog = wrapper.get('#when-dialog').element as HTMLDialogElement
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
    const button = wrapper.get('button[aria-label="Quand ? : À venir"]')
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 500))

    await button.trigger('click')
    window.dispatchEvent(new Event('resize'))
    expect(dialog.open).toBe(true)
    expect(document.body.style.position).toBe('fixed')

    await wrapper.get('#when-dialog').trigger('click', { clientX: 100, clientY: 100 })
    expect(dialog.open).toBe(true)
    await wrapper.get('#when-dialog').trigger('click', { clientX: 400, clientY: 100 })
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(button.element)
    expect(document.body.style.position).not.toBe('fixed')

    // Une fermeture native différée ne doit pas annuler une réouverture.
    await button.trigger('click')
    dialog.dispatchEvent(new Event('close'))
    await wrapper.vm.$nextTick()
    expect(dialog.open).toBe(true)
    expect(button.attributes('aria-expanded')).toBe('true')
    await router.push('/selection')
    await flushPromises()
    expect(wrapper.find('button[aria-label="Quand ? : À venir"]').exists()).toBe(true)
    expect(dialog.open).toBe(false)
    expect(document.body.style.position).not.toBe('fixed')
    await button.trigger('click')
    expect(document.body.style.position).toBe('fixed')
    await router.push('/favoris')
    await flushPromises()
    expect(wrapper.find('button[aria-label="Quand ? : À venir"]').exists()).toBe(false)
    expect(document.body.style.position).not.toBe('fixed')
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
