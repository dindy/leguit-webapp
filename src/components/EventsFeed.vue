<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useEventsStore, type EventsScope } from '../stores/events'
import AppIcon from './AppIcon.vue'
import EventsList from './EventsList.vue'

const props = defineProps<{ scope: EventsScope }>()
const eventsStore = useEventsStore()
const loadMoreButton = ref<HTMLButtonElement | null>(null)
let intersectionObserver: IntersectionObserver | undefined

// Suspend l'observation pendant le chargement ou après une erreur pour éviter les relances en boucle.
watch(
  [loadMoreButton, () => eventsStore.loadingMore, () => eventsStore.moreError],
  ([button, loading, error], [previous]) => {
    if (previous) intersectionObserver?.unobserve(previous)
    if (button && !loading && !error) intersectionObserver?.observe(button)
  },
  { flush: 'post' },
)

onMounted(() => {
  if (typeof IntersectionObserver !== 'undefined') {
    // Anticipe le chargement avant l'arrivée au bouton, qui reste utilisable manuellement.
    intersectionObserver = new IntersectionObserver((entries) => {
      if (!eventsStore.moreError
        && entries.some((entry) => entry.isIntersecting && entry.target === loadMoreButton.value)) {
        void eventsStore.loadMore()
      }
    }, { rootMargin: '300px 0px' })
    if (loadMoreButton.value) intersectionObserver.observe(loadMoreButton.value)
  }
  void eventsStore.loadEvents(props.scope)
})

onBeforeUnmount(() => intersectionObserver?.disconnect())
</script>

<template>
  <p v-if="eventsStore.status === 'loading'" class="loading" role="status">
    <AppIcon class="loading__spinner" name="spinner" />
    Chargement des événements…
  </p>
  <div v-else-if="eventsStore.status === 'error'" class="toast" role="alert">
    <p>Impossible de charger les événements. Vérifiez votre connexion et réessayez. Vos favoris restent disponibles hors connexion.</p>
    <button class="button button--shortcut" type="button" @click="eventsStore.loadEvents()">
      Réessayer
    </button>
    <button class="button button--shortcut" type="button" @click="$router.push('/favoris')">
      Favoris
    </button>
  </div>
  <p v-else-if="eventsStore.status === 'success' && !eventsStore.events.length" role="status">
    <template v-if="scope === 'recommendations'">Aucun événement de la sélection pour cette période.</template>
    <template v-else>
      {{ eventsStore.selectedCategories.length || eventsStore.selectedOrganizers.length || eventsStore.selectedText.trim()
        ? 'Aucun événement ne correspond à ces filtres.'
        : eventsStore.selectedWhere.location
          ? 'Aucun événement à proximité pour cette période.'
          : 'Aucun événement pour cette période.' }}
    </template>
  </p>
  <EventsList v-else-if="eventsStore.status === 'success'" :events="eventsStore.events" label="Événements" />
  <div
    v-if="eventsStore.status === 'success' && eventsStore.hasMore"
    :class="{ toast: eventsStore.moreError }"
    :role="eventsStore.moreError ? 'alert' : undefined"
  >
    <p v-if="eventsStore.moreError">
      Impossible de charger la suite des événements. Vérifiez votre connexion et réessayez.
    </p>
    <p v-if="eventsStore.loadingMore" class="loading" role="status">
      <AppIcon class="loading__spinner" name="spinner" />
      Chargement des événements…
    </p>
    <button
      ref="loadMoreButton"
      class="button button--shortcut"
      type="button"
      :aria-disabled="eventsStore.loadingMore"
      @click="eventsStore.loadMore"
    >
      {{ eventsStore.moreError ? 'Réessayer' : 'Charger plus d’événements' }}
    </button>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.toast {
  .button + .button {
    margin-left: $space-2;
  }
}

</style>