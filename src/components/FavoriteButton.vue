<script setup lang="ts">
import { computed } from 'vue'
import type { EventPreview } from '../services/mobilizon'
import { useFavoritesStore } from '../stores/favorites'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ event: EventPreview }>()
const favorites = useFavoritesStore()
const selected = computed(() => favorites.isFavorite(props.event.uuid))
</script>

<template>
  <button
    class="button button--round favorite-button"
    type="button"
    :aria-pressed="selected"
    :aria-label="selected ? 'Retirer des favoris' : 'Ajouter aux favoris'"
    @click="favorites.toggleFavorite(event)"
  >
    <AppIcon class="favorite-button__icon" name="star" />
  </button>
</template>

<style scoped lang="scss">
@use '../styles/event-parts' as parts;
@use '../styles/variables' as *;

.favorite-button__icon {
  @include parts.favorite-icon;
}

.favorite-button :deep(path) {
  transition: fill 200ms ease, stroke 200ms ease;
}

.favorite-button[aria-pressed='true'] :deep(path) {
  fill: var(--color-dark);
}

.favorite-button[aria-pressed='true']:active :deep(path) {
  fill: var(--color-surface-clear);
}

@media (hover: hover) and (min-width: $breakpoint-desktop) {
  .favorite-button[aria-pressed='true']:hover :deep(path) {
    fill: var(--color-surface-clear);
  }
}

@media (prefers-reduced-motion: reduce) {
  .favorite-button :deep(path) {
    transition: none;
  }
}
</style>
