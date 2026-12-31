<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { fetchCategories, type Category } from '../services/mobilizon'
import AppIcon from './AppIcon.vue'
import SearchField from './SearchField.vue'

const props = defineProps<{ active: boolean; selected: string[] }>()
defineEmits<{ toggle: [category: Category] }>()

const categories = ref<Category[]>([])
const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
const query = ref('')

// La recherche ignore la casse et les accents.
const simplify = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr-FR')
const matches = computed(() => {
  const search = simplify(query.value.trim())
  return categories.value.filter(({ name }) => simplify(name).includes(search))
})

async function load() {
  if (status.value === 'loading' || status.value === 'success') return
  status.value = 'loading'
  try {
    categories.value = await fetchCategories()
    status.value = 'success'
  } catch (error) {
    console.error('Impossible de charger les catégories Mobilizon.', error)
    status.value = 'error'
  }
}

watch(() => props.active, (active) => {
  if (active) void load()
  else query.value = ''
})
</script>

<template>
  <div class="category-picker">
    <SearchField
      id="category-search"
      v-model="query"
      label="Rechercher une catégorie"
      placeholder="Catégorie"
      boxed
    />
    <p v-if="status === 'loading'" class="loading" role="status">
      <AppIcon class="loading__spinner" name="spinner" />
      Chargement des catégories…
    </p>
    <div v-else-if="status === 'error'" class="toast" role="alert">
      <p>Impossible de charger les catégories. Vérifiez votre connexion et réessayez.</p>
      <button class="button button--shortcut" type="button" @click="load">Réessayer</button>
    </div>
    <template v-else-if="status === 'success'">
      <p class="category-picker__message" role="status">{{ matches.length ? '' : 'Aucune catégorie trouvée.' }}</p>
      <div class="category-picker__list" role="group" aria-label="Catégories">
        <button
          v-for="category in matches"
          :key="category.id"
          class="button button--shortcut category-picker__option"
          :class="{ 'button--selected': selected.includes(category.id) }"
          type="button"
          :aria-pressed="selected.includes(category.id)"
          @click="$emit('toggle', category)"
        >
          {{ category.name }}
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.category-picker {
  margin-top: $space-6;
}

.category-picker__message:empty {
  margin: 0;
}

.category-picker__list {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  margin-top: $space-6;
}

.category-picker__option {
  min-height: $button-round-size;
  text-align: left;
}
</style>
