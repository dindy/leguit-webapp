import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { useEventsStore } from '../stores/events'
import { getWhenLabel, getWhenRange, matchShortcut } from '../utils/when'
import WhenCalendar from './WhenCalendar.vue'

vi.mock('../services/mobilizon', () => ({
  EVENT_PAGE_SIZE: 24,
  fetchUpcomingEvents: vi.fn().mockResolvedValue({ events: [], total: 0 }),
}))

function mountCalendar(today: Date) {
  const pinia = createPinia()
  const wrapper = mount(WhenCalendar, { props: { today }, global: { plugins: [pinia] } })
  return { wrapper, store: useEventsStore(pinia) }
}

it('shows three months starting with the current week and disables past days', () => {
  const { wrapper } = mountCalendar(new Date(2026, 11, 24))
  expect(wrapper.findAll('h3').map((title) => title.text()))
    .toEqual(['Décembre 2026', 'Janvier 2027', 'Février 2027'])
  const days = wrapper.findAll('button')
  expect(days[0].attributes('data-day')).toBe('2026-12-21')
  expect(days.at(-1)?.attributes('data-day')).toBe('2027-02-28')
  expect(days.filter((day) => day.attributes('disabled') !== undefined)).toHaveLength(3)
  expect(wrapper.get('[data-day="2027-01-01"]').attributes('style')).toContain('grid-column-start: 5')
})

it('does not show the previous month when the current week starts in it', () => {
  const { wrapper } = mountCalendar(new Date(2027, 0, 1))
  expect(wrapper.get('button').attributes('data-day')).toBe('2027-01-01')
})

it('selects a day then a range, and starts over afterwards or when reopened', async () => {
  const { wrapper, store } = mountCalendar(new Date(2026, 11, 24))
  const click = (day: string) => wrapper.get(`[data-day="${day}"]`).trigger('click')
  const selected = () => wrapper.findAll('[aria-pressed="true"]').map((day) => day.attributes('data-day'))

  await click('2026-12-28')
  expect(store.selectedWhen).toEqual({ from: '2026-12-28', to: null })
  await click('2026-12-30')
  expect(store.selectedWhen).toEqual({ from: '2026-12-28', to: '2026-12-30' })
  expect(selected()).toEqual(['2026-12-28', '2026-12-29', '2026-12-30'])
  expect(wrapper.get('[data-day="2026-12-28"]').classes()).toContain('calendar__day--start')
  expect(wrapper.get('[data-day="2026-12-30"]').classes()).toContain('calendar__day--end')

  await click('2026-12-31')
  await click('2026-12-29')
  expect(store.selectedWhen).toEqual({ from: '2026-12-29', to: null })
  await wrapper.setProps({ today: new Date(2026, 11, 24, 1) })
  await click('2026-12-31')
  expect(store.selectedWhen).toEqual({ from: '2026-12-31', to: null })
})

it('previews the range up to the hovered day until the second click', async () => {
  const { wrapper } = mountCalendar(new Date(2026, 11, 24))
  const day = (key: string) => wrapper.get(`[data-day="${key}"]`)
  const keys = (selector: string) => wrapper.findAll(selector).map((button) => button.attributes('data-day'))

  await day('2026-12-28').trigger('click')
  await day('2026-12-30').trigger('pointerenter')
  expect(keys('.calendar__day--preview')).toEqual(['2026-12-29', '2026-12-30'])
  expect(day('2026-12-30').classes()).toContain('calendar__day--end')
  expect(day('2026-12-28').classes()).not.toContain('calendar__day--end')
  expect(keys('[aria-pressed="true"]')).toEqual(['2026-12-28'])

  await day('2026-12-26').trigger('pointerenter')
  expect(keys('.calendar__day--preview')).toEqual([])

  await day('2026-12-30').trigger('pointerenter')
  await wrapper.trigger('pointerleave')
  expect(keys('.calendar__day--preview')).toEqual([])

  await day('2026-12-30').trigger('click')
  await day('2027-01-02').trigger('pointerenter')
  expect(keys('.calendar__day--preview')).toEqual([])
})

it('stays synchronized with the default shortcuts', async () => {
  const today = new Date(2026, 11, 24)
  const { wrapper, store } = mountCalendar(today)
  store.selectWhen('Ce week-end')
  await wrapper.vm.$nextTick()
  expect(wrapper.findAll('[aria-pressed="true"]').map((day) => day.attributes('data-day')))
    .toEqual(['2026-12-25', '2026-12-26', '2026-12-27'])

  expect(matchShortcut({ from: '2026-12-25', to: null }, today)).toBe('Demain')
  expect(matchShortcut({ from: '2026-12-25', to: '2026-12-27' }, today)).toBe('Ce week-end')
  expect(getWhenLabel({ from: '2026-12-28', to: '2027-01-03' }, today)).toBe('28 déc. – 3 janv.')
  expect(getWhenRange({ from: '2026-12-28', to: '2027-01-03' })).toEqual({
    beginsOn: new Date(2026, 11, 28).toISOString(),
    before: new Date(2027, 0, 4).toISOString(),
  })
})
