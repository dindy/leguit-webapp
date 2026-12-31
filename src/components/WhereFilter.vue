<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useEventsStore } from '../stores/events'
import { useWhereShortcutsStore } from '../stores/whereShortcuts'
import { encodeGeohash, MAX_RADIUS, MIN_RADIUS, RADIUS_STEP, type City } from '../utils/where'
import AppIcon from './AppIcon.vue'
import CityPicker from './CityPicker.vue'
import CustomShortcut from './CustomShortcut.vue'
import FilterDrawer from './FilterDrawer.vue'

const eventsStore = useEventsStore()
const shortcutsStore = useWhereShortcutsStore()
const label = computed(() => {
  const { location, city } = eventsStore.selectedWhere
  return city ?? (location ? 'À proximité' : 'Partout')
})

// L'état du formulaire peut devancer le filtre appliqué : curseur en mouvement ou localisation en cours.
const nearby = ref(false)
const city = ref<City | null>(null)
const everywhere = computed(() => !nearby.value && !city.value)
const radius = ref(eventsStore.selectedWhere.radius)
const location = ref<string | null>(null)
const shortcutGroup = ref<HTMLElement | null>(null)
const locating = ref(false)
const error = ref('')
const isOpen = ref(false)
let request = 0

function apply() {
  eventsStore.selectWhere(city.value
    ? { location: city.value.location, radius: radius.value, city: city.value.name }
    : { location: nearby.value ? location.value : null, radius: radius.value })
}

function open() {
  isOpen.value = true
  error.value = ''
  // Une localisation encore en cours conserve son affichage.
  if (locating.value) return
  const selection = eventsStore.selectedWhere
  city.value = selection.city && selection.location ? { name: selection.city, location: selection.location } : null
  location.value = city.value ? null : selection.location
  nearby.value = location.value !== null
  radius.value = selection.radius
}

// Remplace toute sélection, y compris une localisation encore en cours.
function choose(selection: City | null) {
  request++
  locating.value = false
  error.value = ''
  nearby.value = false
  location.value = null
  city.value = selection
  apply()
}

function selectFoundCity(found: City) {
  shortcutsStore.add(found)
  choose(found)
}

async function removeShortcut(shortcut: City, index: number) {
  const wasActive = city.value?.location === shortcut.location
  shortcutsStore.remove(shortcut)
  if (wasActive) choose(null)
  await nextTick()
  // Le bouton supprimé avait le focus : on le déplace sur le raccourci voisin.
  const buttons = shortcutGroup.value?.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')
  buttons?.[Math.min(2 + index, buttons.length - 1)]?.focus()
}

function finishLocating(current: number, result: string | null, message = '') {
  if (current !== request) return
  locating.value = false
  location.value = result
  nearby.value = result !== null
  error.value = message
  apply()
}

function selectNearby() {
  const current = ++request
  nearby.value = true
  city.value = null
  error.value = ''
  locating.value = true
  if (!navigator.geolocation) {
    finishLocating(current, null, 'La géolocalisation n’est pas disponible sur ce navigateur.')
    return
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => finishLocating(current, encodeGeohash(coords.latitude, coords.longitude)),
    (failure) => {
      console.warn('Géolocalisation impossible :', failure.message)
      finishLocating(current, null, failure.code === 1
        ? 'Accès à votre position refusé. Autorisez la géolocalisation pour utiliser « À proximité ».'
        : 'Impossible de vous localiser. Réessayez.')
    },
    { timeout: 10_000, maximumAge: 300_000 },
  )
}

onBeforeUnmount(() => { request++ })
</script>

<template>
  <div class="where-filter">
    <FilterDrawer id="where" title="Où ?" icon="marker" :label="label" @open="open" @close="isOpen = false">
      <div ref="shortcutGroup" class="filter__shortcuts" role="group" aria-label="Raccourcis de lieu">
        <button
          class="button button--shortcut where-filter__shortcut"
          :class="{ 'button--selected': everywhere }"
          :aria-pressed="everywhere"
          type="button"
          @click="choose(null)"
        >
          Partout
        </button>
        <button
          class="button button--shortcut where-filter__shortcut"
          :class="{ 'button--selected': nearby }"
          :aria-pressed="nearby"
          type="button"
          @click="selectNearby"
        >
          <AppIcon :name="locating ? 'spinner' : 'marker'" :class="{ 'loading__spinner': locating }" />À proximité
        </button>
        <CustomShortcut
          v-for="(shortcut, index) in shortcutsStore.shortcuts"
          :key="shortcut.location"
          icon="marker"
          :label="shortcut.name"
          :selected="city?.location === shortcut.location"
          @select="choose(shortcut)"
          @remove="removeShortcut(shortcut, index)"
        />
      </div>
      <!-- Annonce sans occuper de place, pour ne pas décaler le curseur. -->
      <p class="visually-hidden" role="status">{{ locating ? 'Localisation en cours…' : '' }}</p>
      <div class="where-filter__radius">
        <label for="where-radius">
          {{ everywhere ? 'Dans un rayon illimité' : `Dans un rayon de ${radius} km` }}
        </label>
        <input
          id="where-radius"
          type="range"
          :min="MIN_RADIUS"
          :max="MAX_RADIUS"
          :step="RADIUS_STEP"
          :value="everywhere ? MAX_RADIUS : radius"
          :aria-valuetext="everywhere ? 'Illimité' : `${radius} km`"
          :disabled="everywhere"
          @input="radius = Number(($event.target as HTMLInputElement).value)"
          @change="apply"
        >
      </div>
      <CityPicker class="where-filter__city" :active="isOpen" @select="selectFoundCity" />
      <div v-if="error && isOpen" class="toast" role="alert">
        <p>{{ error }}</p>
        <button class="button button--shortcut" type="button" @click="error = ''">Fermer</button>
      </div>
    </FilterDrawer>
    <!-- Hors du dialogue quand l'échec survient après sa fermeture. -->
    <div v-if="error && !isOpen" class="toast" role="alert">
      <p>{{ error }}</p>
      <button class="button button--shortcut" type="button" @click="error = ''">Fermer</button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;

$thumb-size: 1.1875rem;

.where-filter :deep(.filter__dialog .filter__shortcuts) {
  gap: $space-2;
}

.where-filter__city {
  margin-top: $space-6;
}

.where-filter__shortcut {
  min-height: $button-round-size;
  gap: $space-1;
}

.where-filter__radius {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  margin-top: $space-8;
}

.where-filter__radius label {
  @include text.style(control-label);
}

.where-filter__radius input {
  width: 100%;
  height: $space-8;
  margin: 0;
  appearance: none;
  background: transparent;
  cursor: pointer;
}

.where-filter__radius input:disabled {
  cursor: default;
}

.where-filter__radius input:focus-visible {
  outline: 2px solid var(--color-dark);
  outline-offset: 4px;
}

// Les pseudo-éléments des deux moteurs doivent rester dans des règles séparées.
.where-filter__radius input::-webkit-slider-runnable-track {
  height: 3px;
  background: var(--color-dark);
}

.where-filter__radius input::-moz-range-track {
  height: 3px;
  background: var(--color-dark);
}

.where-filter__radius input::-webkit-slider-thumb {
  width: $thumb-size;
  height: $thumb-size;
  margin-top: calc((3px - #{$thumb-size}) / 2);
  appearance: none;
  border: 3px solid var(--color-dark);
  border-radius: 50%;
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
}

.where-filter__radius input::-moz-range-thumb {
  box-sizing: border-box;
  width: $thumb-size;
  height: $thumb-size;
  border: 3px solid var(--color-dark);
  border-radius: 50%;
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
}

.where-filter__radius input:disabled::-webkit-slider-runnable-track {
  background: var(--color-text-clear);
}

.where-filter__radius input:disabled::-moz-range-track {
  background: var(--color-text-clear);
}

.where-filter__radius input:disabled::-webkit-slider-thumb {
  border-color: var(--color-text-clear);
}

.where-filter__radius input:disabled::-moz-range-thumb {
  border-color: var(--color-text-clear);
}
</style>
