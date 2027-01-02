<script setup lang="ts">
import DOMPurify from 'dompurify'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import EventMap from '../components/EventMap.vue'
import FavoriteButton from '../components/FavoriteButton.vue'
import { fetchEventDetails, type EventDetails } from '../services/mobilizon'
import { useFavoritesStore } from '../stores/favorites'
import { useInstallStore } from '../stores/install'
import { formatEventDetailsDate } from '../utils/eventDate'

const route = useRoute()
const favorites = useFavoritesStore()
const install = useInstallStore()
const event = ref<EventDetails | null>(null)
const status = ref<'loading' | 'success' | 'not-found' | 'error'>('loading')
const retry = ref(0)

// Invalide les réponses précédentes lorsque l'URL change ou que la vue est quittée.
watch([() => route.params.uuid, retry], async ([uuid], _previous, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  event.value = null
  status.value = 'loading'
  try {
    if (typeof uuid !== 'string' || !uuid) throw new Error('Identifiant d’événement manquant.')
    let result: EventDetails | null
    try {
      result = await fetchEventDetails(uuid)
    } catch (error) {
      const cached = favorites.detailFor(uuid)
      if (!cached) throw error
      result = cached
    }
    if (!current) return
    event.value = result
    if (result) favorites.cacheDetails(result)
    status.value = result ? 'success' : 'not-found'
  } catch (error) {
    if (!current) return
    console.error('Impossible de charger le détail de l’événement.', error)
    status.value = 'error'
  }
}, { immediate: true })

// Après 10 secondes de consultation, propose d'installer l'application.
watch(() => event.value?.uuid, (uuid, _previous, onCleanup) => {
  if (!uuid) return
  const timer = window.setTimeout(() => install.request(), 10_000)
  onCleanup(() => window.clearTimeout(timer))
})

const dateLabel = computed(() => event.value ? formatEventDetailsDate(event.value) : null)
// Le HTML fédéré conserve sa mise en forme sans autoriser scripts ni attributs dangereux.
const description = computed(() => DOMPurify.sanitize(event.value?.description ?? '', {
  ALLOWED_TAGS: ['div', 'p', 'br', 'strong', 'em', 'b', 'i', 'u', 's', 'a', 'ul', 'ol', 'li',
    'blockquote', 'h2', 'h3', 'h4', 'pre', 'code', 'img'],
  ALLOWED_ATTR: ['href', 'title', 'src', 'alt'],
}))
const mapUrl = computed(() => {
  if (!event.value) return null
  const { coordinates, address } = event.value
  const query = coordinates ? `${coordinates.latitude},${coordinates.longitude}` : address
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null
})
const links = computed(() => {
  if (!event.value) return []
  const details = event.value
  return [
    { label: 'Ouvrir dans Google Maps', url: mapUrl.value },
    ...details.priceUrls.map((url, index) => ({
      label: details.priceUrls.length > 1 ? `Feuille des prix ${index + 1}` : 'Feuille des prix', url,
    })),
    { label: 'Billetterie', url: details.ticketUrl },
    { label: 'Page de l’événement', url: details.websiteUrl },
    { label: 'Voir sur Mobilizon', url: details.eventUrl },
    { label: 'Groupe sur Mobilizon', url: details.organizerUrl },
  ].filter((link): link is { label: string; url: string } => Boolean(link.url))
})
</script>

<template>
  <p v-if="status === 'loading'" class="event-details__loading loading" role="status">
    <AppIcon class="loading__spinner" name="spinner" />
    Chargement de l’événement…
  </p>
  <div v-else-if="status === 'error'" class="toast" role="alert">
    <p>Impossible de charger l’événement. Vérifiez votre connexion et réessayez.</p>
    <button class="button button--shortcut" type="button" @click="retry++">Réessayer</button>
  </div>
  <div v-else-if="status === 'not-found'" class="event-details__message">
    <h1>Événement introuvable</h1>
    <RouterLink class="button button--external" :to="{ name: 'home' }">Retour à l’accueil</RouterLink>
  </div>
  <article v-else-if="event" class="event-details">
    <img v-if="event.picture" class="event-details__cover" :src="event.picture.url" :alt="event.picture.alt" />
    <div class="event-details__content">
      <div class="event-details__header">
        <div
          v-if="event.organizer"
          class="event-details__organizer"
          :class="{ 'event-details__organizer--text-only': !event.organizer.avatarUrl }"
        >
          <img v-if="event.organizer.avatarUrl" class="event-details__avatar" :src="event.organizer.avatarUrl" alt="" />
          <span>{{ event.organizer.name }}</span>
        </div>
        <FavoriteButton class="event-details__favorite" :event="event" />
      </div>
      <time v-if="dateLabel && event.beginsOn" class="event-details__date" :datetime="event.beginsOn">
        {{ dateLabel }}
      </time>
      <h1 class="event-details__title">{{ event.title }}</h1>
      <div v-if="event.category || event.tags.length" class="event-details__tags">
        <span v-if="event.category" class="event-details__category">{{ event.category }}</span>
        <span v-for="(tag, index) in event.tags" :key="`${index}-${tag}`" class="event-details__tag">#{{ tag }}</span>
      </div>
      <div v-if="description" class="event-details__description" v-html="description"></div>
      <div v-if="event.address || event.coordinates" class="event-details__location">
        <div v-if="event.address" class="event-details__address">
          <AppIcon class="event-details__marker" name="marker" />
          <span>{{ event.address }}</span>
        </div>
        <EventMap
          v-if="event.coordinates"
          :key="`${event.coordinates.latitude},${event.coordinates.longitude}`"
          :latitude="event.coordinates.latitude"
          :longitude="event.coordinates.longitude"
          :label="event.address || event.title"
        />
      </div>
      <a
        v-for="link in links"
        :key="`${link.label}-${link.url}`"
        class="button button--external"
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="`${link.label} (nouvel onglet)`"
      >
        <AppIcon name="external" />{{ link.label }}
      </a>
    </div>
  </article>
</template>

<style scoped lang="scss">
@use '../styles/typography' as text;
@use '../styles/variables' as *;
@use '../styles/event-parts' as parts;

.event-details {
  max-width: 48rem;
  margin-inline: auto;
  background: var(--color-surface-clear);
}

.event-details__cover {
  width: 100%;
  height: auto;
}

.event-details__content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-4;
  padding: $space-6;
}

.event-details__header {
  display: flex;
  align-items: center;
  gap: $space-2;
  width: 100%;
}

.event-details__organizer {
  @include parts.organizer;
}

.event-details__organizer--text-only {
  justify-content: center;
  padding-inline: $space-2;
  text-align: center;
}

.event-details__avatar {
  @include parts.avatar;
}

.event-details__favorite {
  margin-left: auto;
}

.event-details__date {
  @include text.style(date-label);
}

.event-details__title {
  @include text.style(event-title);
  margin: 0;
  overflow-wrap: anywhere;
}

.event-details__tags {
  @include parts.tags;
}

.event-details__category,
.event-details__tag {
  @include parts.tag;
}

.event-details__category {
  @include text.style(category-label);
}

.event-details__tag {
  @include text.style(tag-label);
}

.event-details__description {
  @include text.style(event-description);
  width: 100%;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.event-details__description :deep(p) {
  margin: 0 0 $space-2;
}

.event-details__description :deep(p:last-child) {
  margin-bottom: 0;
}

.event-details__description :deep(pre) {
  white-space: pre-wrap;
}

.event-details__location {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  width: 100%;
}

.event-details__address {
  @include parts.address;
}

.event-details__marker {
  @include parts.marker;
}

.event-details__marker :deep(path) {
  stroke: var(--color-text-clear);
}

.event-details__loading,
.event-details__message {
  margin: $space-8;
}

@media (min-width: $breakpoint-desktop) {
  .event-details {
    @include parts.card;
  }
}

</style>
