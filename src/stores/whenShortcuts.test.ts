import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { useWhenShortcutsStore } from './whenShortcuts'

const today = new Date(2026, 11, 24)
const day = (from: string, to: string | null = null) => ({ from, to })

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

it('keeps a single current shortcut per session, in order of addition', () => {
  const store = useWhenShortcutsStore()
  store.startSession(today)
  store.record(day('2026-12-29'), today)
  store.record(day('2026-12-29', '2026-12-31'), today)
  expect(store.shortcuts).toEqual([day('2026-12-29', '2026-12-31')])

  store.startSession(today)
  store.record(day('2027-01-05'), today)
  expect(store.shortcuts).toEqual([day('2026-12-29', '2026-12-31'), day('2027-01-05')])
})

it('does not duplicate default or existing custom shortcuts', () => {
  const store = useWhenShortcutsStore()
  store.startSession(today)
  store.record(day('2027-01-05'), today)
  store.startSession(today)
  store.record(day('2026-12-25'), today)
  expect(store.shortcuts).toEqual([day('2027-01-05')])

  store.record(day('2027-01-08'), today)
  store.record(day('2027-01-05'), today)
  expect(store.shortcuts).toEqual([day('2027-01-05')])
})

it('persists shortcuts, drops past ones on opening and removes them individually', () => {
  localStorage.setItem('leguit:when-shortcuts', JSON.stringify([
    day('2026-12-20'), day('2026-12-20', '2026-12-24'), day('2027-01-05'),
  ]))
  const store = useWhenShortcutsStore()
  store.startSession(today)
  expect(store.shortcuts).toEqual([day('2026-12-20', '2026-12-24'), day('2027-01-05')])

  store.remove(day('2027-01-05'))
  expect(JSON.parse(localStorage.getItem('leguit:when-shortcuts') ?? 'null'))
    .toEqual([day('2026-12-20', '2026-12-24')])
})
