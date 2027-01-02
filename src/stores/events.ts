import { defineStore } from 'pinia'
import { ref, type Ref } from 'vue'
import { EVENT_PAGE_SIZE, fetchUpcomingEvents, type EventPreview, type SearchFilters } from '../services/mobilizon'
import { getWhenRange, type WhenRange, type WhenSelection } from '../utils/when'
import { DEFAULT_RADIUS, type WhereSelection } from '../utils/where'

export type EventsScope = 'home' | 'recommendations'

interface Search {
  filters: SearchFilters | undefined
  organizers: string[]
}

export const useEventsStore = defineStore('events', () => {
  const events = ref<EventPreview[]>([])
  const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
  const selectedWhen = ref<WhenSelection>('À venir')
  const selectedWhere = ref<WhereSelection>({ location: null, radius: DEFAULT_RADIUS })
  const selectedCategories = ref<string[]>([])
  const selectedOrganizers = ref<string[]>([])
  const selectedText = ref('')
  const loadingMore = ref(false)
  const moreError = ref(false)
  const hasMore = ref(false)
  // Nombre de chargements réussis, utilisé pour proposer l'installation.
  const completedLoads = ref(0)
  let scope: EventsScope = 'home'
  let range: WhenRange | undefined
  let search: Search | undefined
  let page = 0
  let generation = 0
  let controller: AbortController | undefined

  // Mobilizon recherche les chevauchements et borne les fins, et ne filtre pas par organisateur :
  // la date de début et le groupe sont donc vérifiés ici, page après page.
  async function matchingPage(period: WhenRange, { filters, organizers }: Search, firstPage: number, signal: AbortSignal) {
    let currentPage = firstPage
    const startTime = Date.parse(period.beginsOn)
    const endTime = period.before === null ? null : Date.parse(period.before)
    while (true) {
      const result = await fetchUpcomingEvents(period.beginsOn, currentPage, signal, filters)
      signal.throwIfAborted()
      const matching = result.events.filter((event) => {
        if (!event.beginsOn) return false
        if (organizers.length && !(event.organizerId && organizers.includes(event.organizerId))) return false
        const start = Date.parse(event.beginsOn)
        return start >= startTime && (endTime === null || start < endTime)
      })
      const pastEnd = endTime !== null && result.events.some((event) =>
        event.beginsOn !== null && Date.parse(event.beginsOn) >= endTime)
      const more = !pastEnd && result.events.length > 0 && currentPage * EVENT_PAGE_SIZE < result.total
      if (matching.length || !more) return { events: matching, page: currentPage, hasMore: more }
      currentPage++
    }
  }

  async function loadEvents(nextScope: EventsScope = scope) {
    scope = nextScope
    controller?.abort()
    const activeController = new AbortController()
    controller = activeController
    const request = ++generation
    const nextRange = getWhenRange(selectedWhen.value)
    const { location, radius } = selectedWhere.value
    const categories = selectedCategories.value
    const text = selectedText.value.trim()
    const nextFilters = scope === 'home' && (location || categories.length || text)
      ? {
          ...(location && { location, radius }),
          ...(categories.length && { categoryOneOf: [...categories] }),
          ...(text && { term: text }),
        }
      : undefined
    const groupId = import.meta.env.VITE_MOBILIZON_GROUP_ID?.trim()
    const nextSearch: Search = {
      filters: nextFilters,
      organizers: scope === 'recommendations' ? (groupId ? [groupId] : []) : selectedOrganizers.value,
    }
    loadingMore.value = false
    moreError.value = false
    status.value = 'loading'
    try {
      if (scope === 'recommendations' && !groupId) {
        throw new Error('VITE_MOBILIZON_GROUP_ID n’est pas configuré.')
      }
      const result = await matchingPage(nextRange, nextSearch, 1, activeController.signal)
      if (request !== generation) return
      events.value = result.events
      range = nextRange
      search = nextSearch
      page = result.page
      hasMore.value = result.hasMore
      status.value = 'success'
      completedLoads.value++
    } catch (error) {
      if (request !== generation) return
      console.error(scope === 'recommendations'
        ? 'Impossible de charger la sélection du Guit.'
        : 'Impossible de charger les événements Mobilizon.', error)
      status.value = 'error'
    }
  }

  function selectWhen(selection: WhenSelection) {
    selectedWhen.value = selection
    void loadEvents()
  }

  function selectWhere(selection: WhereSelection) {
    const previous = selectedWhere.value
    selectedWhere.value = selection
    // Le rayon est sans effet sur « Partout » : inutile de recharger.
    if (selection.location !== previous.location
      || (selection.location && selection.radius !== previous.radius)) void loadEvents()
  }

  // Recharge seulement si l'ensemble des valeurs change.
  function selectValues(target: Ref<string[]>, ids: string[]) {
    const previous = target.value
    target.value = ids
    if (ids.length !== previous.length || ids.some((id) => !previous.includes(id))) void loadEvents()
  }

  const selectCategories = (ids: string[]) => selectValues(selectedCategories, ids)
  const selectOrganizers = (ids: string[]) => selectValues(selectedOrganizers, ids)

  function selectText(value: string) {
    if (selectedText.value === value) return
    selectedText.value = value
    void loadEvents()
  }

  async function loadMore() {
    if (status.value !== 'success' || loadingMore.value || !hasMore.value || !range || !search || !controller) return

    const request = generation
    loadingMore.value = true
    moreError.value = false
    try {
      const result = await matchingPage(range, search, page + 1, controller.signal)
      if (request !== generation) return
      const knownIds = new Set(events.value.map((event) => event.uuid))
      const newEvents = result.events.filter((event) => {
        if (knownIds.has(event.uuid)) return false
        knownIds.add(event.uuid)
        return true
      })
      events.value = [...events.value, ...newEvents]
      page = result.page
      hasMore.value = result.hasMore
      completedLoads.value++
    } catch (error) {
      if (request !== generation) return
      console.error('Impossible de charger la suite des événements Mobilizon.', error)
      moreError.value = true
    } finally {
      if (request === generation) loadingMore.value = false
    }
  }

  return {
    events, status, selectedWhen, selectedWhere, selectedCategories, selectedOrganizers, selectedText,
    loadingMore, moreError, hasMore, completedLoads,
    loadEvents, selectWhen, selectWhere, selectCategories, selectOrganizers, selectText, loadMore,
  }
})
