import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchEventDetails, type EventDetails } from '../services/mobilizon'
import { useFavoritesStore } from '../stores/favorites'
import { useFavoritesTransfer } from './favoritesTransfer'

vi.mock('../services/mobilizon', () => ({ fetchEventDetails: vi.fn() }))

const event = (uuid: string): EventDetails => ({
  uuid, title: uuid, picture: null, beginsOn: '2099-01-01T00:00:00Z', showStartTime: false, timezone: null,
  organizer: null, category: null, tags: [], address: null, endsOn: null, showEndTime: false, description: null,
  coordinates: null, eventUrl: null, organizerUrl: null, websiteUrl: null, ticketUrl: null, priceUrls: [],
})

beforeEach(() => {
  localStorage.clear()
  document.cookie = 'leguit_favorites=; Max-Age=0; Path=/'
  setActivePinia(createPinia())
})

describe('transfert des favoris', () => {
  it('suit les favoris dans un cookie depuis le navigateur iOS', async () => {
    const scope = effectScope()
    scope.run(() => useFavoritesTransfer('ios-safari', false))
    const favorites = useFavoritesStore()
    favorites.toggleFavorite(event('first'))
    await nextTick()
    expect(document.cookie).toContain('leguit_favorites=first')
    favorites.toggleFavorite(event('first'))
    await nextTick()
    expect(document.cookie).not.toContain('leguit_favorites')
    scope.stop()
  })

  it('importe les favoris dans l’application installée et réessaie les échecs', async () => {
    document.cookie = 'leguit_favorites=first.second; Path=/'
    vi.mocked(fetchEventDetails).mockImplementation(async (uuid) => {
      if (uuid === 'second') throw new Error('Hors ligne')
      return event(uuid)
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const scope = effectScope()
    scope.run(() => useFavoritesTransfer('ios-safari', true))
    await vi.waitFor(() => expect(document.cookie).toBe('leguit_favorites=second'))
    expect(useFavoritesStore().isFavorite('first')).toBe(true)

    vi.mocked(fetchEventDetails).mockImplementation(async (uuid) => event(uuid))
    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(document.cookie).toBe(''))
    expect(useFavoritesStore().events.map(({ uuid }) => uuid)).toEqual(['first', 'second'])
    scope.stop()
  })
})
