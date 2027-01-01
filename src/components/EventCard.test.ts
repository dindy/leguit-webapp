import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { fetchEventDetails, type EventDetails, type EventPreview } from '../services/mobilizon'
import AppIcon from './AppIcon.vue'
import EventCard from './EventCard.vue'

vi.mock('../services/mobilizon', () => ({ fetchEventDetails: vi.fn() }))

// Vérifie les informations visibles et le contrôle des favoris.
const event: EventPreview = {
  uuid: 'concert',
  title: 'Halloween Circus',
  picture: { url: 'https://example.org/cover.jpg', alt: 'Affiche' },
  beginsOn: '2023-10-21T19:30:00Z',
  showStartTime: true,
  timezone: 'Europe/Paris',
  organizer: { name: 'Le Circus', avatarUrl: 'https://example.org/avatar.jpg' },
  category: 'Musique',
  tags: ['halloween', 'concert'],
  address: 'Le Tube, Seignosse',
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(fetchEventDetails).mockReset()
})

it('renders available event details and the favorite control', () => {
  const wrapper = mount(EventCard, { props: { event } })

  expect(wrapper.get('.event-card__cover').attributes('alt')).toBe('Affiche')
  expect(wrapper.get('.event-card__organizer').text()).toBe('Le Circus')
  expect(wrapper.get('.event-card__organizer').classes()).not.toContain('event-card__organizer--text-only')
  expect(wrapper.get('.event-card__avatar').attributes()).toMatchObject({ src: event.organizer?.avatarUrl, alt: '' })
  expect(wrapper.get('time').attributes('datetime')).toBe(event.beginsOn)
  expect(wrapper.get('time').text()).toBe('SAM 21 OCT · 21h30')
  expect(wrapper.get('h2').text()).toBe('Halloween Circus')
  expect(wrapper.get('.event-card__category').text()).toBe('Musique')
  expect(wrapper.findAll('.event-card__tag').map((tag) => tag.text())).toEqual(['#halloween', '#concert'])
  expect(wrapper.get('.event-card__address').text()).toBe('Le Tube, Seignosse')
  expect(wrapper.get('button').attributes('aria-pressed')).toBe('false')
  expect(wrapper.get('.event-card__more').attributes('aria-hidden')).toBe('true')
  expect(wrapper.findAllComponents(AppIcon).map((icon) => icon.props('name'))).toEqual(['star', 'marker', 'arrowLeft'])
})

it('toggles a favorite without navigating to the event', async () => {
  const details: EventDetails = {
    ...event,
    endsOn: null,
    showEndTime: false,
    description: 'Description',
    coordinates: null,
    eventUrl: null,
    organizerUrl: null,
    websiteUrl: null,
    ticketUrl: null,
    priceUrls: [],
  }
  vi.mocked(fetchEventDetails).mockResolvedValueOnce(details)
  const wrapper = mount(EventCard, { props: { event } })
  const button = wrapper.get('button')
  expect(button.attributes('aria-label')).toBe('Ajouter aux favoris')
  await button.trigger('click')
  expect(button.attributes('aria-pressed')).toBe('true')
  expect(button.attributes('aria-label')).toBe('Retirer des favoris')
  await flushPromises()
  expect(fetchEventDetails).toHaveBeenCalledWith(event.uuid)
  expect(JSON.parse(localStorage.getItem('leguit:favorite-details') ?? '[]')).toEqual([details])
  await button.trigger('click')
  expect(button.attributes('aria-pressed')).toBe('false')
})

it('centers the organizer name when no avatar is available', async () => {
  const wrapper = mount(EventCard, { props: { event } })
  await wrapper.setProps({ event: { ...event, organizer: { name: 'Le Circus', avatarUrl: null } } })

  expect(wrapper.get('.event-card__organizer').classes()).toContain('event-card__organizer--text-only')
  expect(wrapper.find('.event-card__avatar').exists()).toBe(false)
  expect(wrapper.get('.event-card__organizer').text()).toBe('Le Circus')
})

it('omits absent details and respects an organizer’s hidden start time', async () => {
  const wrapper = mount(EventCard, {
    props: { event: { ...event, picture: null, organizer: null, category: null, tags: [], address: null, showStartTime: false } },
  })

  expect(wrapper.get('time').text()).toBe('SAM 21 OCT')
  expect(wrapper.find('.event-card__cover').exists()).toBe(false)
  expect(wrapper.find('.event-card__organizer').exists()).toBe(false)
  expect(wrapper.find('.event-card__tags').exists()).toBe(false)
  expect(wrapper.find('.event-card__address').exists()).toBe(false)

  await wrapper.setProps({ event: { ...event, beginsOn: null } })
  expect(wrapper.find('time').exists()).toBe(false)
})
