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
  list.querySelectorAll('.events-list__item').forEach((item, index) => {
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
  list.querySelectorAll('.events-list__item').forEach((item) => resizeObserver?.observe(item))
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
    <li v-for="event in eventsStore.events" :key="`event-${event.uuid}`" class="events-list__item">
      <EventCard :event="event" />
    </li>
    <li v-for="column in 3" :key="`break-${column}`" class="events-list__break" role="presentation" aria-hidden="true"></li>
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

.events-list__item {
  break-inside: avoid;
  margin-bottom: 1.5rem;
}

.events-list__break {
  display: none;
}

// Les ruptures sont placées après les cartes dans le DOM, puis triées à la fin de chaque colonne.
@mixin masonry-columns($columns) {
  .events-list {
    --event-columns: #{$columns};
    column-count: $columns;
  }

  .events-list--masonry .events-list__item {
    width: calc((100% - #{($columns - 1) * 1.5rem}) / #{$columns});

    @for $column from 1 through $columns {
      &:nth-of-type(#{$columns}n + #{$column}) {
        order: $column;
      }
    }
  }

  @for $column from 1 through ($columns - 1) {
    .events-list--masonry .events-list__break:nth-last-child(#{4 - $column}) {
      display: block;
      order: $column;
    }
  }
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
  @include masonry-columns(2);

  .events-list--masonry {
    display: flex;
    flex-flow: column wrap;
    align-content: flex-start;
    column-gap: 0;
  }

  .events-list--masonry .events-list__break {
    flex-basis: 100%;
    width: 1.5rem;
  }

  .events-error {
    right: 2rem;
    left: auto;
    max-width: 24rem;
  }
}

@media (min-width: $breakpoint-wide) {
  @include masonry-columns(3);
}

@media (min-width: $breakpoint-extra-wide) {
  @include masonry-columns(4);
}

</style>
