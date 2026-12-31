import { createPinia, setActivePinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { fetchUpcomingEvents, type EventPage } from '../services/mobilizon'
import { useEventsStore } from './events'

const noDetails = {
  beginsOn: null, showStartTime: false, timezone: null, organizer: null, category: null, tags: [], address: null,
}

// Isole le store du réseau pour contrôler l'ordre des réponses paginées.
vi.mock('../services/mobilizon', () => ({ EVENT_PAGE_SIZE: 24, fetchUpcomingEvents: vi.fn() }))

afterEach(() => {
  vi.mocked(fetchUpcomingEvents).mockReset()
  vi.useRealTimers()
})

it('keeps the pagination date stable and ignores a stale page after a refresh', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-30T12:00:00Z'))
  let resolveNext!: (page: EventPage) => void
  vi.mocked(fetchUpcomingEvents)
    .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'first', title: 'Un', picture: null }], total: 25 })
    .mockReturnValueOnce(new Promise((resolve) => { resolveNext = resolve }))
    .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'fresh', title: 'Actualisé', picture: null }], total: 1 })
  setActivePinia(createPinia())
  const store = useEventsStore()
  await store.loadEvents()

  vi.setSystemTime(new Date('2026-12-30T13:00:00Z'))
  const pending = store.loadMore()
  expect(fetchUpcomingEvents).toHaveBeenNthCalledWith(2, '2026-12-30T12:00:00.000Z', 2)
  await store.loadEvents()
  expect(fetchUpcomingEvents).toHaveBeenNthCalledWith(3, '2026-12-30T13:00:00.000Z', 1)

  resolveNext({ events: [{ ...noDetails, uuid: 'stale', title: 'Ancien', picture: null }], total: 25 })
  await pending
  expect(store.events.map((event) => event.uuid)).toEqual(['fresh'])
  expect(store.loadingMore).toBe(false)
  expect(store.hasMore).toBe(false)
})
