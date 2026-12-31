import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { EventDetails } from '../services/mobilizon'
import { formatEventDetailsDate } from './eventDate'

const event: EventDetails = {
  uuid: 'first', title: 'Concert', picture: null, organizer: null, category: null, tags: [], address: null,
  beginsOn: '2027-01-01T20:30:00Z', endsOn: '2027-01-01T22:30:00Z',
  showStartTime: true, showEndTime: true, timezone: 'Europe/Paris',
  description: null, coordinates: null, eventUrl: null, organizerUrl: null,
  websiteUrl: null, ticketUrl: null, priceUrls: [],
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-06-15T10:00:00Z'))
})

afterEach(() => vi.useRealTimers())

it('formats a single date with or without a visible start time', () => {
  expect(formatEventDetailsDate({ ...event, endsOn: null })).toBe('Le vendredi 1 janvier 2027 à 21h30')
  expect(formatEventDetailsDate({ ...event, endsOn: null, showStartTime: false }))
    .toBe('Le vendredi 1 janvier 2027')
})

it('formats a same-day interval in the organizer’s time zone and omits hidden hours', () => {
  expect(formatEventDetailsDate(event)).toBe('Le vendredi 1 janvier 2027 de 21h30 à 23h30')
  expect(formatEventDetailsDate({ ...event, showStartTime: false, showEndTime: false }))
    .toBe('Le vendredi 1 janvier 2027')
  expect(formatEventDetailsDate({ ...event, showEndTime: false }))
    .toBe('Le vendredi 1 janvier 2027 de 21h30')
  expect(formatEventDetailsDate({ ...event, showStartTime: false }))
    .toBe('Le vendredi 1 janvier 2027 à 23h30')
})

it('formats a multi-day interval and respects hidden hours', () => {
  expect(formatEventDetailsDate({
    ...event,
    beginsOn: '2026-12-31T22:00:00Z',
    endsOn: '2027-01-01T02:00:00Z',
    showEndTime: false,
  })).toBe("Du jeudi 31 décembre à 23h jusqu'au vendredi 1 janvier 2027")
})

it('shows the year only for dates outside the current year', () => {
  const singleDate = (beginsOn: string) => formatEventDetailsDate({
    ...event, beginsOn, endsOn: null, showStartTime: false,
  })
  expect(singleDate('2026-06-14T12:00:00Z')).toBe('Le dimanche 14 juin')
  expect(singleDate('2026-06-15T12:00:00Z')).toBe('Le lundi 15 juin')
  expect(singleDate('2026-06-16T12:00:00Z')).toBe('Le mardi 16 juin')
  expect(singleDate('2025-06-14T12:00:00Z')).toBe('Le samedi 14 juin 2025')
  expect(singleDate('2027-06-14T12:00:00Z')).toBe('Le lundi 14 juin 2027')
})

it('evaluates the year independently for each date and in the event time zone', () => {
  expect(formatEventDetailsDate({
    ...event, beginsOn: '2026-06-14T22:30:00Z', endsOn: '2026-06-16T10:00:00Z',
    showStartTime: false, showEndTime: false,
  })).toBe("Du lundi 15 juin jusqu'au mardi 16 juin")
  expect(formatEventDetailsDate({
    ...event, beginsOn: '2026-06-14T10:00:00Z', endsOn: '2026-06-16T10:00:00Z',
    showStartTime: false, showEndTime: false,
  })).toBe("Du dimanche 14 juin jusqu'au mardi 16 juin")
})

it('uses the event time zone to determine the current year', () => {
  vi.setSystemTime(new Date('2026-01-01T00:30:00Z'))
  expect(formatEventDetailsDate({
    ...event, beginsOn: '2026-01-01T06:00:00Z', endsOn: null, showStartTime: false,
    timezone: 'America/Los_Angeles',
  })).toBe('Le mercredi 31 décembre')
  expect(formatEventDetailsDate({
    ...event, beginsOn: '2026-01-01T09:00:00Z', endsOn: null, showStartTime: false,
    timezone: 'America/Los_Angeles',
  })).toBe('Le jeudi 1 janvier 2026')
})

it('uses the single-day format when start and end are identical', () => {
  expect(formatEventDetailsDate({ ...event, endsOn: event.beginsOn }))
    .toBe('Le vendredi 1 janvier 2027 de 21h30 à 21h30')
})
