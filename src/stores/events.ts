import { defineStore } from 'pinia'
import { ref } from 'vue'
import { fetchUpcomingEvents, type EventPreview } from '../services/mobilizon'

export const useEventsStore = defineStore('events', () => {
  const events = ref<EventPreview[]>([])
  const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')

  async function loadEvents() {
    if (status.value === 'loading') return

    status.value = 'loading'
    try {
      events.value = await fetchUpcomingEvents()
      status.value = 'success'
    } catch (error) {
      console.error('Impossible de charger les événements Mobilizon.', error)
      status.value = 'error'
    }
  }

  return { events, status, loadEvents }
})
