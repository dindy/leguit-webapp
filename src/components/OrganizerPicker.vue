<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { searchOrganizers, type Organizer } from '../services/mobilizon'
import SearchField from './SearchField.vue'

const props = defineProps<{ active: boolean; selected: string[] }>()
defineEmits<{ toggle: [organizer: Organizer] }>()

const query = ref('')
const organizers = ref<Organizer[]>([])
const total = ref(0)
const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
let timer: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | undefined

// La recherche Mobilizon n'est pertinente qu'avec un nom suffisamment précis.
const tooShort = () => query.value.trim().length < 2

function cancel() {
  clearTimeout(timer)
  controller?.abort()
}

async function search() {
  cancel()
  const current = new AbortController()
  controller = current
  status.value = 'loading'
  try {
    const result = await searchOrganizers(query.value, current.signal)
    if (current.signal.aborted) return
    organizers.value = result.organizers
    total.value = result.total
    status.value = 'success'
  } catch (error) {
    if (current.signal.aborted) return
    console.error('Impossible de rechercher les organisateurs Mobilizon.', error)
    organizers.value = []
    status.value = 'error'
  }
}

function update(value: string) {
  cancel()
  query.value = value
  if (tooShort()) {
    organizers.value = []
    status.value = 'idle'
    return
  }
  // Les résultats précédents restent visibles pendant la saisie.
  status.value = 'loading'
  timer = setTimeout(search, 250)
}

watch(() => props.active, (active) => {
  if (active) {
    if (!tooShort()) void search()
    return
  }
  cancel()
  query.value = ''
  organizers.value = []
  status.value = 'idle'
}, { immediate: false })

onBeforeUnmount(cancel)
</script>

<template>
  <div class="organizer-picker">
    <SearchField
      id="organizer-search"
      :model-value="query"
      label="Rechercher un organisateur"
      placeholder="Organisateur"
      :loading="status === 'loading'"
      boxed
      @update:model-value="update"
    />
    <div v-if="status === 'error'" class="toast" role="alert">
      <p>Impossible de rechercher les organisateurs. Vérifiez votre connexion et réessayez.</p>
      <button class="button button--shortcut" type="button" @click="search">Réessayer</button>
    </div>
    <template v-else>
      <p class="filter__message" role="status">
        <template v-if="query.trim().length < 2">Saisissez au moins 2 caractères.</template>
        <template v-else-if="status === 'success' && !organizers.length">Aucun organisateur trouvé.</template>
        <template v-else-if="status === 'success' && total > organizers.length">
          {{ organizers.length }} organisateurs sur {{ total }} : précisez votre recherche.
        </template>
      </p>
      <div class="filter__options" role="group" aria-label="Organisateurs">
        <button
          v-for="organizer in organizers"
          :key="organizer.id"
          class="button button--shortcut filter__option"
          :class="{ 'button--selected': selected.includes(organizer.id) }"
          type="button"
          :aria-pressed="selected.includes(organizer.id)"
          @click="$emit('toggle', organizer)"
        >
          <img v-if="organizer.avatarUrl" class="filter__avatar" :src="organizer.avatarUrl" alt="">
          {{ organizer.name }}
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.organizer-picker {
  margin-top: $space-6;
}
</style>
