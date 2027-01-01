import { createPinia, disposePinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { EventDetails, EventPreview } from '../services/mobilizon'
import { useFavoritesStore } from './favorites'

const event: EventPreview = {
  uuid: 'first', title: 'Concert', picture: null, beginsOn: '2027-01-01T20:00:00Z',
  showStartTime: true, timezone: 'Europe/Paris', organizer: null, category: null, tags: [], address: null,
}
const key = 'leguit:favorites'
const detailsKey = 'leguit:favorite-details'
let pinia: ReturnType<typeof createPinia>

beforeEach(() => {
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
})

afterEach(() => {
  disposePinia(pinia)
  vi.restoreAllMocks()
})

it('persists only the event preview and restores or removes it', () => {
  const details: EventDetails = {
    ...event, endsOn: null, showEndTime: false, description: 'Détail', coordinates: null,
    eventUrl: null, organizerUrl: null, websiteUrl: null, ticketUrl: null, priceUrls: [],
  }
  const store = useFavoritesStore()
  store.toggleFavorite(details)
  expect(store.isFavorite(event.uuid)).toBe(true)
  expect(store.confirmation?.action).toBe('added')
  expect(JSON.parse(localStorage.getItem(key) ?? 'null')).toEqual([event])
  expect(JSON.parse(localStorage.getItem(detailsKey) ?? 'null')).toEqual([details])

  const anotherPinia = createPinia()
  const restored = useFavoritesStore(anotherPinia)
  expect(restored.events).toEqual([event])
  restored.toggleFavorite(event)
  expect(restored.isFavorite(event.uuid)).toBe(false)
  expect(restored.confirmation?.action).toBe('removed')
  expect(JSON.parse(localStorage.getItem(key) ?? 'null')).toEqual([])
  expect(JSON.parse(localStorage.getItem(detailsKey) ?? 'null')).toEqual([])
  disposePinia(anotherPinia)
})

it('preserves invalid stored data and reports read failures instead of overwriting it', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  localStorage.setItem(key, '{"invalid":true}')
  const store = useFavoritesStore()
  expect(store.loaded).toBe(false)
  expect(store.error).toContain('Impossible de lire')
  store.toggleFavorite(event)
  expect(localStorage.getItem(key)).toBe('{"invalid":true}')
  expect(store.confirmation).toBeNull()
  expect(log).toHaveBeenCalled()
})

it('does not change the selected state when saving fails', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const store = useFavoritesStore()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota dépassé') })
  store.toggleFavorite(event)
  expect(store.isFavorite(event.uuid)).toBe(false)
  expect(store.confirmation).toBeNull()
  expect(store.error).toContain('Impossible d’enregistrer')
})

it('synchronizes changes from another tab and reads the latest data before writing', () => {
  const store = useFavoritesStore()
  const second = { ...event, uuid: 'second' }
  localStorage.setItem(key, JSON.stringify([event]))
  window.dispatchEvent(new StorageEvent('storage', { key }))
  expect(store.isFavorite(event.uuid)).toBe(true)

  localStorage.setItem(key, JSON.stringify([event, second]))
  store.toggleFavorite(event)
  expect(store.events).toEqual([second])
  expect(JSON.parse(localStorage.getItem(key) ?? 'null')).toEqual([second])
})

it('falls back to a favorite preview when full details are unavailable', () => {
  localStorage.setItem(key, JSON.stringify([event]))
  const store = useFavoritesStore()

  expect(store.detailFor(event.uuid)).toMatchObject({
    uuid: event.uuid,
    title: event.title,
    description: null,
    coordinates: null,
  })
  expect(store.detailFor('missing')).toBeNull()
})
