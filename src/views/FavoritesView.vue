<script setup lang="ts">
import { ref, watch } from 'vue'
import EventsList from '../components/EventsList.vue'
import type { EventPreview } from '../services/mobilizon'
import { useFavoritesStore } from '../stores/favorites'

const favorites = useFavoritesStore()
const displayedEvents = ref<EventPreview[]>([])

// Fige la liste à l'ouverture pour permettre d'annuler un retrait avant de quitter l'écran.
watch(() => favorites.loaded, (loaded) => {
  if (!loaded) return
  displayedEvents.value = [...favorites.events].sort((a, b) => {
    const startA = a.beginsOn ? Date.parse(a.beginsOn) : NaN
    const startB = b.beginsOn ? Date.parse(b.beginsOn) : NaN
    return (Number.isNaN(startA) ? Infinity : startA) - (Number.isNaN(startB) ? Infinity : startB)
  })
}, { immediate: true })
</script>

<template>
  <h1 class="visually-hidden">Mes favoris</h1>
  <p v-if="!favorites.loaded" role="status">Vos favoris sont indisponibles.</p>
  <p v-else-if="!displayedEvents.length" role="status">Aucun événement en favori.</p>
  <EventsList v-else :events="displayedEvents" label="Événements favoris" />
</template>
