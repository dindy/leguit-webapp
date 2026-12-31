<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { canSearchCities, searchCities } from '../services/geocoding'
import type { City } from '../utils/where'
import SearchField from './SearchField.vue'

// « dropdown » : liste attachée au champ ; « page » : résultats en boutons sur une page dédiée.
const props = defineProps<{ variant: 'dropdown' | 'page' }>()
const emit = defineEmits<{ select: [city: City] }>()

const id = computed(() => `city-search-${props.variant}`)
const list = ref<HTMLElement | null>(null)
const query = ref('')
const results = ref<City[]>([])
const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
const active = ref(-1)
const dismissed = ref(false)
const expanded = computed(() => !dismissed.value && results.value.length > 0)
const message = computed(() => {
  if (dismissed.value || !query.value.trim()) return ''
  if (!canSearchCities(query.value)) return 'Saisissez au moins 3 caractères.'
  return status.value === 'success' && !results.value.length ? 'Aucune ville trouvée.' : ''
})
const announcement = computed(() => {
  if (status.value === 'loading') return 'Recherche en cours…'
  if (!expanded.value) return ''
  return results.value.length > 1 ? `${results.value.length} villes trouvées` : '1 ville trouvée'
})

let timer: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | undefined

function cancel() {
  clearTimeout(timer)
  controller?.abort()
}

async function search() {
  const current = new AbortController()
  controller = current
  try {
    const cities = await searchCities(query.value, current.signal)
    if (current.signal.aborted) return
    results.value = cities
    status.value = 'success'
  } catch (error) {
    if (current.signal.aborted) return
    console.error('Impossible de rechercher une ville.', error)
    results.value = []
    status.value = 'error'
  }
}

function update(value: string) {
  cancel()
  query.value = value
  active.value = -1
  dismissed.value = false
  if (!canSearchCities(value)) {
    results.value = []
    status.value = 'idle'
    return
  }
  // Les résultats précédents restent visibles pendant la saisie.
  status.value = 'loading'
  timer = setTimeout(search, 250)
}

function select(city: City) {
  update('')
  emit('select', city)
}

async function move(step: number) {
  if (!results.value.length) return
  dismissed.value = false
  const count = results.value.length
  active.value = active.value < 0 ? (step > 0 ? 0 : count - 1) : (active.value + step + count) % count
  await nextTick()
  list.value?.children[active.value]?.scrollIntoView?.({ block: 'nearest' })
}

function confirm() {
  const city = expanded.value ? results.value[Math.max(active.value, 0)] : undefined
  // Des résultats en attente de mise à jour ne correspondent pas encore à la saisie.
  if (city && status.value === 'success') select(city)
}

function escape(event: KeyboardEvent) {
  // Échap ferme d'abord la liste, sans fermer le filtre.
  if (props.variant !== 'dropdown' || !expanded.value) return
  event.preventDefault()
  event.stopPropagation()
  dismissed.value = true
  active.value = -1
}

onBeforeUnmount(cancel)
defineExpose({ reset: () => update('') })
</script>

<template>
  <div class="city-search" :class="`city-search--${variant}`">
    <div class="city-search__box">
      <SearchField
        :id="id"
        :model-value="query"
        label="Rechercher une ville"
        placeholder="Ville"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="expanded"
        :aria-controls="`${id}-list`"
        :aria-activedescendant="expanded && active >= 0 ? `${id}-option-${active}` : undefined"
        :loading="status === 'loading'"
        :boxed="variant === 'page'"
        @update:model-value="update"
        @focus="dismissed = false"
        @blur="dismissed = variant === 'dropdown'"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="confirm"
        @keydown.esc="escape"
      />
      <ul v-show="expanded" :id="`${id}-list`" ref="list" class="city-search__results" role="listbox" aria-label="Villes">
        <li
          v-for="(city, index) in results"
          :id="`${id}-option-${index}`"
          :key="`${city.location}-${city.name}`"
          class="city-search__option"
          :class="[
            variant === 'page' ? 'button button--shortcut' : '',
            { 'city-search__option--active': active === index, 'button--selected': variant === 'page' && active === index },
          ]"
          role="option"
          :aria-selected="active === index"
          @mousedown.prevent
          @click="select(city)"
        >
          {{ city.name }}
        </li>
      </ul>
      <p v-if="message" class="city-search__message">{{ message }}</p>
    </div>
    <p class="visually-hidden" role="status">{{ announcement || message }}</p>
    <div v-if="status === 'error'" class="toast" role="alert">
      <p>La recherche de villes est indisponible. Vérifiez votre connexion.</p>
      <button class="button button--shortcut" type="button" @click="update(query)">Réessayer</button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;

.city-search--dropdown .city-search__box {
  overflow: hidden;
  border: 1px solid var(--color-dark);
  border-radius: 1rem;
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
}

// Le curseur de saisie signale le focus, renforcé par l'ombre réduite des éléments actifs.
.city-search--dropdown .city-search__box:has(input:focus-visible) {
  box-shadow: var(--shadow-drop-active);
}

.city-search__results {
  margin: 0;
  padding: 0;
  list-style: none;
}

.city-search__option {
  cursor: pointer;
}

.city-search--dropdown .city-search__results {
  @include text.style(category-label);

  max-height: 13.125rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: $space-1;
}

.city-search--dropdown .city-search__option {
  padding: $space-1;
  border-radius: $space-2;
}

.city-search--dropdown .city-search__option--active,
.city-search--dropdown .city-search__option:hover {
  background: var(--color-clear);
}

.city-search--page .city-search__results {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-2;
  margin-top: $space-4;
}

.city-search__message {
  @include text.style(category-label);

  margin: 0;
  padding: $space-2;
}
</style>
