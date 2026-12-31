<script setup lang="ts">
import { computed } from 'vue'
import type { EventPreview } from '../services/mobilizon'
import { formatEventPreviewDate } from '../utils/eventDate'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ event: EventPreview }>()

const dateLabel = computed(() => formatEventPreviewDate(props.event))
</script>

<template>
  <article class="event-card">
    <img
      v-if="event.picture"
      class="event-card__cover"
      :src="event.picture.url"
      :alt="event.picture.alt"
      loading="lazy"
    />
    <div class="event-card__content">
      <div class="event-card__header">
        <div
          v-if="event.organizer"
          class="event-card__organizer"
          :class="{ 'event-card__organizer--text-only': !event.organizer.avatarUrl }"
        >
          <img
            v-if="event.organizer.avatarUrl"
            class="event-card__avatar"
            :src="event.organizer.avatarUrl"
            alt=""
            loading="lazy"
          />
          <span>{{ event.organizer.name }}</span>
        </div>
        <button
          class="button button--round event-card__favorite"
          type="button"
          disabled
          aria-label="Ajout aux favoris indisponible"
          title="Fonctionnalité à venir"
        >
          <AppIcon class="event-card__favorite-icon" name="star" />
        </button>
      </div>
      <time v-if="dateLabel && event.beginsOn" class="event-card__date" :datetime="event.beginsOn">
        {{ dateLabel }}
      </time>
      <h2 class="event-card__title">
        <RouterLink class="event-card__link" :to="{ name: 'event-details', params: { uuid: event.uuid } }">
          {{ event.title }}
        </RouterLink>
      </h2>
      <div v-if="event.category || event.tags.length" class="event-card__tags">
        <span v-if="event.category" class="event-card__category">{{ event.category }}</span>
        <span v-for="(tag, index) in event.tags" :key="`${index}-${tag}`" class="event-card__tag">#{{ tag }}</span>
      </div>
      <div class="event-card__footer">
        <div v-if="event.address" class="event-card__address">
          <AppIcon class="event-card__marker" name="marker" />
          <span>{{ event.address }}</span>
        </div>
        <AppIcon class="event-card__more" name="arrowLeft" />
      </div>
    </div>
  </article>
</template>

<style scoped lang="scss">
@use '../styles/typography' as text;
@use '../styles/variables' as *;
@use '../styles/event-parts' as parts;

.event-card {
  @include parts.card;

  position: relative;
  background: var(--color-surface-clear);
  transition: box-shadow 200ms ease;
}

.event-card:hover {
  box-shadow: var(--shadow-drop-active);
}

.event-card__link {
  color: inherit;
  text-decoration: none;
}

// Le lien natif couvre la carte sans englober le bouton favori.
.event-card__link::after {
  position: absolute;
  inset: 0;
  content: '';
}

.event-card__link:focus-visible::after {
  outline: 2px solid var(--color-dark);
  outline-offset: -4px;
}

@media (prefers-reduced-motion: reduce) {
  .event-card {
    transition: none;
  }
}

.event-card__cover {
  width: 100%;
  height: auto;
}

.event-card__content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-2;
  padding: $space-4;
}

.event-card__header,
.event-card__footer {
  display: flex;
  align-items: center;
  gap: $space-2;
  width: 100%;
}

.event-card__organizer {
  @include parts.organizer;
}

// Sans avatar, les espacements symétriques maintiennent le nom centré dans le badge.
.event-card__organizer--text-only {
  justify-content: center;
  padding-inline: $space-2;
  text-align: center;
}

.event-card__avatar {
  @include parts.avatar;
}

.event-card__favorite {
  position: relative;
  z-index: 1;
  margin-left: auto;
}

.event-card__favorite:disabled {
  @include parts.favorite-disabled;
}

.event-card__favorite-icon {
  @include parts.favorite-icon;
}

.event-card__favorite:disabled :deep(.app-icon path) {
  stroke: var(--color-dark);
}

.event-card__date {
  @include text.style(date-label);
}

.event-card__title {
  @include text.style(event-title);

  margin: 0;
  overflow-wrap: anywhere;
}

.event-card__tags {
  @include parts.tags;
}

.event-card__category,
.event-card__tag {
  @include parts.tag;
}

.event-card__category {
  @include text.style(category-label);
}

.event-card__tag {
  @include text.style(tag-label);
}

.event-card__address {
  @include parts.address;
}

.event-card__marker {
  @include parts.marker;
}

.event-card__marker :deep(path) {
  stroke: var(--color-text-clear);
}

.event-card__more {
  width: 1.625rem;
  height: 0.875rem;
  margin-left: auto;
  // L'icône partagée pointe à gauche ; la carte utilise la même flèche vers la droite.
  transform: rotate(180deg);
}
</style>
