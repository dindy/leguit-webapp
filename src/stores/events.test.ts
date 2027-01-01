import { createPinia, setActivePinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { fetchUpcomingEvents, type EventPage } from '../services/mobilizon'
import { useEventsStore } from './events'

const noDetails = {
  beginsOn: '2099-01-01T00:00:00Z', showStartTime: false, timezone: null, organizer: null, category: null, tags: [], address: null,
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
  const previousSignal = vi.mocked(fetchUpcomingEvents).mock.calls[1][2]
  expect(fetchUpcomingEvents).toHaveBeenNthCalledWith(2, '2026-12-30T12:00:00.000Z', 2, expect.any(AbortSignal), undefined)
  await store.loadEvents()
  expect(previousSignal?.aborted).toBe(true)
  expect(fetchUpcomingEvents).toHaveBeenNthCalledWith(3, '2026-12-30T13:00:00.000Z', 1, expect.any(AbortSignal), undefined)

  resolveNext({ events: [{ ...noDetails, uuid: 'stale', title: 'Ancien', picture: null }], total: 25 })
  await pending
  expect(store.events.map((event) => event.uuid)).toEqual(['fresh'])
  expect(store.loadingMore).toBe(false)
  expect(store.hasMore).toBe(false)
})

it('aborts superseded filters, keeps old results and ignores out-of-order replies', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 30, 12))
  const event = (uuid: string, date: Date) => ({
    ...noDetails, uuid, title: uuid, picture: null, beginsOn: date.toISOString(),
  })
  let resolveFirst!: (page: EventPage) => void
  let resolveSecond!: (page: EventPage) => void
  vi.mocked(fetchUpcomingEvents)
    .mockResolvedValueOnce({ events: [event('old', new Date(2026, 11, 31, 12))], total: 1 })
    .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve }))
    .mockReturnValueOnce(new Promise((resolve) => { resolveSecond = resolve }))
  setActivePinia(createPinia())
  const store = useEventsStore()
  await store.loadEvents()
  store.selectWhen('Aujourd’hui')
  const signal = vi.mocked(fetchUpcomingEvents).mock.calls[1][2]
  store.selectWhen('Demain')
  expect(signal?.aborted).toBe(true)
  expect(store.status).toBe('loading')
  expect(store.events.map((item) => item.uuid)).toEqual(['old'])
  resolveSecond({ events: [event('new', new Date(2026, 11, 31, 15))], total: 1 })
  await Promise.resolve()
  await Promise.resolve()
  expect(store.status).toBe('success')
  resolveFirst({ events: [event('stale', new Date(2026, 11, 30, 15))], total: 1 })
  await Promise.resolve()
  expect(store.events.map((item) => item.uuid)).toEqual(['new'])
})

it('filters by start date across raw API pages and stops at the end of the period', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 30, 12))
  const event = (uuid: string, date: Date) => ({
    ...noDetails, uuid, title: uuid, picture: null, beginsOn: date.toISOString(),
  })
  vi.mocked(fetchUpcomingEvents)
    .mockResolvedValueOnce({ events: [event('overlap', new Date(2026, 11, 29, 22))], total: 50 })
    .mockResolvedValueOnce({
      events: [event('midnight', new Date(2026, 11, 30)), event('last', new Date(2026, 11, 30, 23, 59))],
      total: 50,
    })
    .mockResolvedValueOnce({ events: [event('next-day', new Date(2026, 11, 31))], total: 75 })
  setActivePinia(createPinia())
  const store = useEventsStore()
  store.selectedWhen = 'Aujourd’hui'
  await store.loadEvents()
  expect(store.events.map((item) => item.uuid)).toEqual(['midnight', 'last'])
  expect(fetchUpcomingEvents).toHaveBeenNthCalledWith(2, new Date(2026, 11, 30).toISOString(), 2, expect.any(AbortSignal), undefined)
  expect(store.hasMore).toBe(true)
  await store.loadMore()
  expect(store.events.map((item) => item.uuid)).toEqual(['midnight', 'last'])
  expect(store.hasMore).toBe(false)
})

it('skips raw pages without a selected organizer', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 30, 12))
  vi.mocked(fetchUpcomingEvents)
    .mockResolvedValueOnce({
      events: [{ ...noDetails, uuid: 'other', title: 'Autre', picture: null, organizerId: 'other' }],
      total: 73,
    })
    .mockResolvedValueOnce({
      events: [{ ...noDetails, uuid: 'wanted', title: 'Recherché', picture: null, organizerId: 'wanted' }],
      total: 73,
    })
    .mockResolvedValueOnce({
      events: [{ ...noDetails, uuid: 'last', title: 'Dernier', picture: null, organizerId: 'other' }],
      total: 73,
    })
    .mockResolvedValueOnce({
      events: [{ ...noDetails, uuid: 'final', title: 'Final', picture: null, organizerId: 'other' }],
      total: 73,
    })
  setActivePinia(createPinia())
  const store = useEventsStore()
  store.selectOrganizers(['wanted'])
  await vi.waitFor(() => expect(store.status).toBe('success'))

  expect(store.events.map((event) => event.uuid)).toEqual(['wanted'])
  expect(fetchUpcomingEvents).toHaveBeenCalledTimes(2)
  expect(fetchUpcomingEvents).toHaveBeenNthCalledWith(2, expect.any(String), 2, expect.any(AbortSignal), undefined)
  expect(store.hasMore).toBe(true)

  await store.loadMore()
  expect(fetchUpcomingEvents).toHaveBeenCalledTimes(4)
  expect(store.events.map((event) => event.uuid)).toEqual(['wanted'])
  expect(store.hasMore).toBe(false)
})

it('applies trimmed text searches and reloads when the field changes', async () => {
  vi.mocked(fetchUpcomingEvents).mockResolvedValue({ events: [], total: 0 })
  setActivePinia(createPinia())
  const store = useEventsStore()

  store.selectText(' concert de jazz ')
  await vi.waitFor(() => expect(store.status).toBe('success'))
  expect(fetchUpcomingEvents).toHaveBeenLastCalledWith(
    expect.any(String), 1, expect.any(AbortSignal), { term: 'concert de jazz' })

  store.selectText('')
  await vi.waitFor(() => expect(fetchUpcomingEvents).toHaveBeenCalledTimes(2))
  expect(fetchUpcomingEvents).toHaveBeenLastCalledWith(
    expect.any(String), 1, expect.any(AbortSignal), undefined)
})

it('loads only the configured group in the recommendations scope', async () => {
  const groupId = import.meta.env.VITE_MOBILIZON_GROUP_ID
  vi.mocked(fetchUpcomingEvents).mockResolvedValue({
    events: [
      { ...noDetails, uuid: 'selected', title: 'Sélectionné', picture: null, organizerId: groupId },
      { ...noDetails, uuid: 'other', title: 'Autre', picture: null, organizerId: 'other' },
    ],
    total: 2,
  })
  setActivePinia(createPinia())
  const store = useEventsStore()
  store.selectedCategories = ['MUSIC']
  store.selectedOrganizers = ['other']
  store.selectedText = 'concert'
  store.selectedWhere = { location: 'u4pruy', radius: 20 }

  await store.loadEvents('recommendations')
  expect(fetchUpcomingEvents).toHaveBeenLastCalledWith(
    expect.any(String), 1, expect.any(AbortSignal), undefined)
  expect(store.events.map((event) => event.uuid)).toEqual(['selected'])

  store.selectWhen('Demain')
  await vi.waitFor(() => expect(store.status).toBe('success'))
  expect(fetchUpcomingEvents).toHaveBeenLastCalledWith(
    expect.any(String), 1, expect.any(AbortSignal), undefined)
  expect(store.events).toEqual([])
})

it('keeps old results and blocks their pagination when a new filter fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(fetchUpcomingEvents)
    .mockResolvedValueOnce({ events: [{ ...noDetails, uuid: 'old', title: 'Ancien', picture: null }], total: 25 })
    .mockRejectedValueOnce(new Error('Réseau indisponible'))
    .mockResolvedValueOnce({ events: [], total: 0 })
  setActivePinia(createPinia())
  const store = useEventsStore()
  await store.loadEvents()
  store.selectedWhen = 'Demain'
  await store.loadEvents()
  expect(store.status).toBe('error')
  expect(store.events.map((item) => item.uuid)).toEqual(['old'])
  await store.loadMore()
  expect(fetchUpcomingEvents).toHaveBeenCalledTimes(2)
  await store.loadEvents()
  expect(store.status).toBe('success')
  expect(store.events).toEqual([])
})
