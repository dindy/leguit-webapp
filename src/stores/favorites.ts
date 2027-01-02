import { defineStore } from 'pinia'
import { onScopeDispose, ref } from 'vue'
import type { EventDetails, EventPreview } from '../services/mobilizon'

const STORAGE_KEY = 'leguit:favorites'
const DETAILS_STORAGE_KEY = 'leguit:favorite-details'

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

function isEventDetails(value: unknown): value is EventDetails {
  if (!isEventPreview(value) || !isRecord(value)) return false
  return isNullableString(value.endsOn) && typeof value.showEndTime === 'boolean'
    && isNullableString(value.description)
    && (value.coordinates === null || (isRecord(value.coordinates)
      && typeof value.coordinates.latitude === 'number'
      && typeof value.coordinates.longitude === 'number'))
    && isNullableString(value.eventUrl) && isNullableString(value.organizerUrl)
    && isNullableString(value.websiteUrl) && isNullableString(value.ticketUrl)
    && Array.isArray(value.priceUrls) && value.priceUrls.every((url: unknown) => typeof url === 'string')
}

function readDetails(): Record<string, EventDetails> {
  try {
    const saved = localStorage.getItem(DETAILS_STORAGE_KEY)
    const parsed: unknown = saved === null ? [] : JSON.parse(saved)
    if (!Array.isArray(parsed) || !parsed.every(isEventDetails)
      || new Set(parsed.map((event) => event.uuid)).size !== parsed.length) {
      throw new Error('Détails de favoris invalides.')
    }
    return Object.fromEntries(parsed.map((event) => [event.uuid, event]))
  } catch (cause) {
    console.error('Impossible de lire le cache des détails favoris.', cause)
    return {}
  }
}

export const useFavoritesStore = defineStore('favorites', () => {
  const events = ref<EventPreview[]>([])
  const details = ref<Record<string, EventDetails>>(readDetails())
  const loaded = ref(false)
  const error = ref<string | null>(null)
  const confirmation = ref<{ id: number; action: 'added' | 'removed'; uuid: string } | null>(null)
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

  function saveDetails(updated: Record<string, EventDetails>) {
    details.value = updated
    try {
      localStorage.setItem(DETAILS_STORAGE_KEY, JSON.stringify(Object.values(updated)))
    } catch (cause) {
      // L'aperçu reste sauvegardable même si le cache complet atteint son quota.
      console.error('Impossible de sauvegarder le détail du favori.', cause)
    }
  }

  function cacheDetails(event: EventDetails) {
    if (!isFavorite(event.uuid)) return
    saveDetails({ ...details.value, [event.uuid]: event })
  }

  function detailFor(uuid: string): EventDetails | null {
    const cached = details.value[uuid]
    if (cached) return cached
    const preview = events.value.find((favorite) => favorite.uuid === uuid)
    if (!preview) return null
    return {
      ...preview,
      endsOn: null,
      showEndTime: false,
      description: null,
      coordinates: null,
      eventUrl: null,
      organizerUrl: null,
      websiteUrl: null,
      ticketUrl: null,
      priceUrls: [],
    }
  }

  // Stocke uniquement les champs de l'aperçu, même depuis la page de détail.
  function toPreview(event: EventPreview): EventPreview {
    const { uuid, title, picture, beginsOn, showStartTime, timezone, organizer, category, tags, address } = event
    return { uuid, title, picture, beginsOn, showStartTime, timezone, organizer, category, tags, address }
  }

  // Ajoute sans notification un favori repris du navigateur ; renvoie false si l'enregistrement échoue.
  function importFavorite(event: EventDetails) {
    loadFavorites()
    if (!loaded.value) return false
    if (isFavorite(event.uuid)) return true
    const updated = [...events.value, toPreview(event)]
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch (cause) {
      console.error('Impossible de sauvegarder un favori transféré.', cause)
      return false
    }
    events.value = updated
    saveDetails({ ...details.value, [event.uuid]: event })
    return true
  }

  function toggleFavorite(event: EventPreview) {
    confirmation.value = null
    // Relit le stockage pour ne pas écraser les modifications d'un autre onglet.
    loadFavorites()
    if (!loaded.value) return

    const { uuid } = event
    const preview = toPreview(event)
    const removing = isFavorite(uuid)
    const updated = removing
      ? events.value.filter((favorite) => favorite.uuid !== uuid)
      : [...events.value, preview]
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      events.value = updated
      if (removing) {
        const nextDetails = { ...details.value }
        delete nextDetails[uuid]
        saveDetails(nextDetails)
      } else if (isEventDetails(event)) {
        saveDetails({ ...details.value, [uuid]: event })
      }
      error.value = null
      // Une nouvelle clé annonce aussi deux actions identiques consécutives au lecteur d'écran.
      confirmation.value = { id: ++confirmationId, action: removing ? 'removed' : 'added', uuid }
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
  return {
    events, details, loaded, error, confirmation,
    loadFavorites, isFavorite, cacheDetails, detailFor, toggleFavorite, importFavorite,
  }
})
