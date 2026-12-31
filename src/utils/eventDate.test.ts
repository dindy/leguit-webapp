import { expect, it } from 'vitest'
import type { EventDetails } from '../services/mobilizon'
import { formatEventDetailsDate } from './eventDate'

const event: EventDetails = {
  uuid: 'first', title: 'Concert', picture: null, organizer: null, category: null, tags: [], address: null,
  beginsOn: '2027-01-01T20:30:00Z', endsOn: '2027-01-01T22:30:00Z',
  showStartTime: true, showEndTime: true, timezone: 'Europe/Paris',
  description: null, coordinates: null, eventUrl: null, organizerUrl: null,
  websiteUrl: null, ticketUrl: null, priceUrls: [],
}

it('formats a same-day interval in the organizer’s time zone', () => {
  expect(formatEventDetailsDate(event)).toBe('vendredi 1 janvier de 21h30 à 23h30')
  expect(formatEventDetailsDate({ ...event, showStartTime: false, showEndTime: false })).toBe('vendredi 1 janvier')
})

it('includes the year when the interval crosses years and respects hidden hours', () => {
  expect(formatEventDetailsDate({
    ...event,
    beginsOn: '2026-12-31T22:00:00Z',
    endsOn: '2027-01-01T02:00:00Z',
    showEndTime: false,
  })).toBe('Du jeudi 31 décembre 2026 à 23h au vendredi 1 janvier 2027')
})
