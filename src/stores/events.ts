import { defineStore } from 'pinia'
import { ref } from 'vue'
import { EVENT_PAGE_SIZE, fetchUpcomingEvents, type EventPreview } from '../services/mobilizon'

// Centralise les événements, la pagination et les états de chargement de l'accueil.
export const useEventsStore = defineStore('events', () => {
  const events = ref<EventPreview[]>([])
  const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
  const loadingMore = ref(false)
  const moreError = ref(false)
  const hasMore = ref(false)
  // La date reste fixe pendant une pagination ; une nouvelle génération invalide les anciennes réponses.
  let beginsOn = ''
  let page = 0
  let generation = 0

  async function loadEvents() {
    if (status.value === 'loading') return

    const request = ++generation
    beginsOn = new Date().toISOString()
    page = 0
    hasMore.value = false
    loadingMore.value = false
    moreError.value = false
    status.value = 'loading'
    try {
      const result = await fetchUpcomingEvents(beginsOn, 1)
      if (request !== generation) return
      events.value = result.events
      page = 1
      hasMore.value = result.events.length > 0 && page * EVENT_PAGE_SIZE < result.total
      status.value = 'success'
    } catch (error) {
      if (request !== generation) return
      console.error('Impossible de charger les événements Mobilizon.', error)
      status.value = 'error'
    }
  }

  async function loadMore() {
    if (status.value !== 'success' || loadingMore.value || !hasMore.value) return

    const request = generation
    const nextPage = page + 1
    loadingMore.value = true
    moreError.value = false
    try {
      const result = await fetchUpcomingEvents(beginsOn, nextPage)
      if (request !== generation) return
      // Les résultats peuvent se chevaucher si la liste distante change entre deux pages.
      const knownIds = new Set(events.value.map((event) => event.uuid))
      const newEvents = result.events.filter((event) => {
        if (knownIds.has(event.uuid)) return false
        knownIds.add(event.uuid)
        return true
      })
      events.value = [...events.value, ...newEvents]
      page = nextPage
      hasMore.value = result.events.length > 0 && page * EVENT_PAGE_SIZE < result.total
    } catch (error) {
      if (request !== generation) return
      console.error('Impossible de charger la suite des événements Mobilizon.', error)
      moreError.value = true
    } finally {
      if (request === generation) loadingMore.value = false
    }
  }

  return { events, status, loadingMore, moreError, hasMore, loadEvents, loadMore }
})
