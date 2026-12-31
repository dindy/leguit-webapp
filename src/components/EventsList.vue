<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { EventPreview } from '../services/mobilizon'
import EventCard from './EventCard.vue'

const props = defineProps<{ events: EventPreview[]; label: string }>()
const eventsList = ref<HTMLUListElement | null>(null)
const masonryHeight = ref<number | null>(null)
let resizeObserver: ResizeObserver | undefined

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
watch(() => props.events, async () => {
  await nextTick()
  resizeObserver?.disconnect()
  const list = eventsList.value
  if (!list || !resizeObserver) return

  resizeObserver.observe(list)
  list.querySelectorAll('.events-list__item').forEach((item) => resizeObserver?.observe(item))
  updateMasonryHeight()
}, { immediate: true })

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(updateMasonryHeight)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
})
</script>

<template>
  <ul
    ref="eventsList"
    class="events-list"
    :class="{ 'events-list--masonry': masonryHeight !== null }"
    :style="masonryHeight === null ? undefined : { height: `${masonryHeight}px` }"
    :aria-label="label"
  >
    <li v-for="event in events" :key="`event-${event.uuid}`" class="events-list__item">
      <EventCard :event="event" />
    </li>
    <li v-for="column in 3" :key="`break-${column}`" class="events-list__break" role="presentation" aria-hidden="true"></li>
  </ul>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.events-list {
  --event-columns: 1;
  margin: 0;
  padding: 0;
  list-style: none;
  column-gap: $space-6;
}

.events-list__item {
  break-inside: avoid;
  margin-bottom: $space-6;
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
    width: calc((100% - #{($columns - 1) * $space-6}) / #{$columns});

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
    width: $space-6;
  }

}

@media (min-width: $breakpoint-wide) {
  @include masonry-columns(3);
}

@media (min-width: $breakpoint-extra-wide) {
  @include masonry-columns(4);
}

</style>
