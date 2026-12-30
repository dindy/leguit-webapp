<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import EventCard from '../components/EventCard.vue'
import { useEventsStore } from '../stores/events'

const eventsStore = useEventsStore()
const eventsList = ref<HTMLUListElement | null>(null)
const loadMoreButton = ref<HTMLButtonElement | null>(null)
const masonryHeight = ref<number | null>(null)
let resizeObserver: ResizeObserver | undefined
let intersectionObserver: IntersectionObserver | undefined

// Calcule la hauteur nécessaire à l'agencement masonry ordonné par lignes.
function updateMasonryHeight() {
  const list = eventsList.value
  if (!list) return

  const columns = Number(getComputedStyle(list).getPropertyValue('--event-columns'))
  if (columns <= 1) {
    masonryHeight.value = null
    return
  }

  // Le wrapping en colonnes exige une hauteur au moins égale à celle de la colonne la plus haute.
  // La répartition modulo correspond aux règles CSS d'ordre des cartes.
  const heights = Array<number>(columns).fill(0)
  Array.from(list.children).forEach((item, index) => {
    const margin = parseFloat(getComputedStyle(item).marginBottom)
    heights[index % columns] += item.getBoundingClientRect().height + margin
  })
  masonryHeight.value = Math.ceil(Math.max(...heights)) + 1
}

// Réobserve les cartes après leur rendu : le chargement des images peut modifier leur hauteur.
watch(() => eventsStore.events, async () => {
  await nextTick()
  resizeObserver?.disconnect()
  const list = eventsList.value
  if (!list || !resizeObserver) return

  resizeObserver.observe(list)
  Array.from(list.children).forEach((item) => resizeObserver?.observe(item))
  updateMasonryHeight()
}, { immediate: true })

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
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(updateMasonryHeight)
  }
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
  void eventsStore.loadEvents()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  intersectionObserver?.disconnect()
})
</script>

<template>
  <h1 class="visually-hidden">Accueil</h1>
  <p v-if="eventsStore.status === 'loading'" class="events-loading" role="status">
    <AppIcon class="events-loading__spinner" name="spinner" />
    Chargement des événements…
  </p>
  <div v-else-if="eventsStore.status === 'error'" class="events-error" role="alert">
    <p>Impossible de charger les événements. Vérifiez votre connexion et réessayez.</p>
    <button class="button button--shortcut" type="button" @click="eventsStore.loadEvents">
      Réessayer
    </button>
  </div>
  <p v-else-if="eventsStore.status === 'success' && !eventsStore.events.length" role="status">
    Aucun événement à venir.
  </p>
  <ul
    v-else-if="eventsStore.events.length"
    ref="eventsList"
    class="events-list"
    :class="{ 'events-list--masonry': masonryHeight !== null }"
    :style="masonryHeight === null ? undefined : { height: `${masonryHeight}px` }"
    aria-label="Événements à venir"
  >
    <li v-for="event in eventsStore.events" :key="event.uuid">
      <EventCard :event="event" />
    </li>
  </ul>
  <div
    v-if="eventsStore.status === 'success' && eventsStore.hasMore"
    :class="{ 'events-error': eventsStore.moreError }"
    :role="eventsStore.moreError ? 'alert' : undefined"
  >
    <p v-if="eventsStore.moreError">
      Impossible de charger la suite des événements. Vérifiez votre connexion et réessayez.
    </p>
    <p v-if="eventsStore.loadingMore" class="events-loading" role="status">
      <AppIcon class="events-loading__spinner" name="spinner" />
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

.events-loading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.events-loading__spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .events-loading__spinner {
    animation: none;
  }
}

.events-list {
  --event-columns: 1;
  margin: 0;
  padding: 0;
  list-style: none;
  column-gap: 1.5rem;
}

.events-list li {
  break-inside: avoid;
  margin-bottom: 1.5rem;
}

.events-error {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  left: 1rem;
  z-index: 2;
  padding: 1rem;
  border: 1px solid var(--color-dark);
  border-radius: 15px;
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
}

.events-error p {
  margin: 0 0 0.75rem;
}

@media (min-width: $breakpoint-desktop) {
  .events-list {
    --event-columns: 2;
    column-count: 2;
  }

  .events-list--masonry {
    display: flex;
    flex-flow: column wrap;
    align-content: flex-start;
    column-gap: 0;
  }

  .events-list--masonry li {
    width: calc((100% - 1.5rem) / 2);
  }

  .events-list--masonry li:nth-child(2n + 1) {
    order: 1;
  }

  .events-list--masonry li:nth-child(2n) {
    order: 2;
  }

  .events-list--masonry::before {
    // Force le passage à la colonne suivante tout en conservant l'ordre chronologique visuel.
    content: '';
    flex-basis: 100%;
    width: 1.5rem;
    order: 2;
  }

  .events-error {
    right: 2rem;
    left: auto;
    max-width: 24rem;
  }
}

@media (min-width: $breakpoint-wide) {
  .events-list {
    --event-columns: 3;
    column-count: 3;
  }

  .events-list--masonry li {
    width: calc((100% - 3rem) / 3);
  }

  .events-list--masonry li:nth-child(3n + 1) {
    order: 1;
  }

  .events-list--masonry li:nth-child(3n + 2) {
    order: 2;
  }

  .events-list--masonry li:nth-child(3n) {
    order: 3;
  }

  .events-list--masonry::after {
    content: '';
    flex-basis: 100%;
    width: 1.5rem;
    order: 2;
  }
}
</style>
