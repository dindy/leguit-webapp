<script setup lang="ts">
import type { EventPreview } from '../services/mobilizon'

// Affiche les informations d'aperçu disponibles sans exiger d'image.
defineProps<{ event: EventPreview }>()
</script>

<template>
  <article class="event-card">
    <img v-if="event.picture" :src="event.picture.url" :alt="event.picture.alt" loading="lazy" />
    <h2>{{ event.title }}</h2>
  </article>
</template>

<style scoped lang="scss">
.event-card {
  border: 1px solid var(--color-dark);
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
}

.event-card img {
  width: 100%;
  height: auto;
}

.event-card h2 {
  margin: 0;
  padding: 1rem;
  font-size: 1.125rem;
  overflow-wrap: anywhere;
}
</style>
