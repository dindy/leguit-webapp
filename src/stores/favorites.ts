import { defineStore } from 'pinia'
import { onScopeDispose, ref } from 'vue'
import type { EventPreview } from '../services/mobilizon'

const STORAGE_KEY = 'leguit:favorites'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

// Vérifie les données persistées avant de les confier aux composants de présentation.
function isEventPreview(value: unknown): value is EventPreview {
  if (!isRecord(value)) return false
  const picture = value.picture
  const organizer = value.organizer
  return typeof value.uuid === 'string' && value.uuid.length > 0
    && typeof value.title === 'string'
    && (picture === null || (isRecord(picture) && typeof picture.url === 'string' && typeof picture.alt === 'string'))
    && isNullableString(value.beginsOn) && typeof value.showStartTime === 'boolean'
    && isNullableString(value.timezone)
    && (organizer === null || (isRecord(organizer) && typeof organizer.name === 'string'
      && isNullableString(organizer.avatarUrl)))
    && isNullableString(value.category) && Array.isArray(value.tags)
    && value.tags.every((tag: unknown) => typeof tag === 'string')
    && isNullableString(value.address)
}

export const useFavoritesStore = defineStore('favorites', () => {
  const events = ref<EventPreview[]>([])
  const loaded = ref(false)
  const error = ref<string | null>(null)
  const confirmation = ref<{ id: number; action: 'added' | 'removed' } | null>(null)
  let confirmationId = 0

  function loadFavorites() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      const parsed: unknown = saved === null ? [] : JSON.parse(saved)
      if (!Array.isArray(parsed) || !parsed.every(isEventPreview)
        || new Set(parsed.map((event) => event.uuid)).size !== parsed.length) {
        throw new Error('Données de favoris invalides.')
      }
      events.value = parsed
      loaded.value = true
      error.value = null
    } catch (cause) {
      console.error('Impossible de lire les favoris locaux.', cause)
      loaded.value = false
      confirmation.value = null
      error.value = 'Impossible de lire vos favoris. Vérifiez le stockage de votre navigateur.'
    }
  }

  function isFavorite(uuid: string) {
    return events.value.some((event) => event.uuid === uuid)
  }

  function toggleFavorite(event: EventPreview) {
    confirmation.value = null
    // Relit le stockage pour ne pas écraser les modifications d'un autre onglet.
    loadFavorites()
    if (!loaded.value) return

    // Stocke uniquement les champs de l'aperçu, même depuis la page de détail.
    const { uuid, title, picture, beginsOn, showStartTime, timezone, organizer, category, tags, address } = event
    const preview: EventPreview = {
      uuid, title, picture, beginsOn, showStartTime, timezone, organizer, category, tags, address,
    }
    const removing = isFavorite(uuid)
    const updated = removing
      ? events.value.filter((favorite) => favorite.uuid !== uuid)
      : [...events.value, preview]
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      events.value = updated
      error.value = null
      // Une nouvelle clé annonce aussi deux actions identiques consécutives au lecteur d'écran.
      confirmation.value = { id: ++confirmationId, action: removing ? 'removed' : 'added' }
    } catch (cause) {
      console.error('Impossible de sauvegarder les favoris locaux.', cause)
      error.value = 'Impossible d’enregistrer vos favoris. Vérifiez le stockage de votre navigateur.'
    }
  }

  function syncFavorites(event: StorageEvent) {
    if (event.key === STORAGE_KEY || event.key === null) loadFavorites()
  }

  loadFavorites()
  window.addEventListener('storage', syncFavorites)
  onScopeDispose(() => window.removeEventListener('storage', syncFavorites))
  return { events, loaded, error, confirmation, loadFavorites, isFavorite, toggleFavorite }
})
