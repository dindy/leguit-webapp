<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { Category, Organizer } from '../services/mobilizon'
import { useCategoryShortcutsStore } from '../stores/categoryShortcuts'
import { useEventsStore } from '../stores/events'
import { useOrganizerShortcutsStore } from '../stores/organizerShortcuts'
import { normalizeSearchTerm, useTextShortcutsStore } from '../stores/textShortcuts'
import CategoryPicker from './CategoryPicker.vue'
import CustomShortcut from './CustomShortcut.vue'
import FilterDrawer from './FilterDrawer.vue'
import OrganizerPicker from './OrganizerPicker.vue'
import TextSearchPicker from './TextSearchPicker.vue'

const eventsStore = useEventsStore()
const categoryStore = useCategoryShortcutsStore()
const organizerStore = useOrganizerShortcutsStore()
const textStore = useTextShortcutsStore()
const isOpen = ref(false)
const shortcutGroup = ref<HTMLElement | null>(null)
const shortcuts = computed(() => [
  ...categoryStore.shortcuts.map((category) => ({
    key: `category-${category.id}`,
    name: category.name,
    image: null,
    selected: eventsStore.selectedCategories.includes(category.id),
    select: () => toggleCategory(category),
    remove: () => categoryStore.remove(category),
  })),
  ...organizerStore.shortcuts.map((organizer) => ({
    key: `organizer-${organizer.id}`,
    name: organizer.name,
    image: organizer.avatarUrl,
    selected: eventsStore.selectedOrganizers.includes(organizer.id),
    select: () => toggleOrganizer(organizer),
    remove: () => organizerStore.remove(organizer),
  })),
  ...textStore.shortcuts.map((term) => ({
    key: `text-${term}`,
    name: `« ${term} »`,
    image: null,
    selected: normalizeSearchTerm(eventsStore.selectedText) === normalizeSearchTerm(term),
    select: () => toggleText(term),
    remove: () => textStore.remove(term),
  })),
])
const label = computed(() => Array.from(new Set([
  ...shortcuts.value.filter((shortcut) => shortcut.selected).map((shortcut) => shortcut.name),
  ...(eventsStore.selectedText.trim()
    && !textStore.shortcuts.some((term) =>
      normalizeSearchTerm(term) === normalizeSearchTerm(eventsStore.selectedText))
    ? [`« ${eventsStore.selectedText.trim()} »`]
    : []),
])).join(', ') || 'Tout')

const toggled = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]

function toggleCategory(category: Category) {
  categoryStore.add(category)
  eventsStore.selectCategories(toggled(eventsStore.selectedCategories, category.id))
}

function toggleOrganizer(organizer: Organizer) {
  organizerStore.add(organizer)
  eventsStore.selectOrganizers(toggled(eventsStore.selectedOrganizers, organizer.id))
}

function toggleText(term: string) {
  eventsStore.selectText(normalizeSearchTerm(eventsStore.selectedText) === normalizeSearchTerm(term) ? '' : term)
}

function openFilter() {
  textStore.startSession()
  isOpen.value = true
}

async function removeShortcut(shortcut: (typeof shortcuts.value)[number], index: number) {
  if (shortcut.selected) shortcut.select()
  shortcut.remove()
  await nextTick()
  // Le bouton supprimé avait le focus : on le déplace sur le raccourci voisin.
  const buttons = shortcutGroup.value?.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')
  buttons?.[Math.min(2 + index, buttons.length - 1)]?.focus()
}

const tabs = [
  { id: 'categories', label: 'Catégories' },
  { id: 'organizers', label: 'Organisateurs' },
  { id: 'search', label: 'Recherche' },
] as const

const selected = ref(0)
const tabList = ref<HTMLElement | null>(null)

function move(event: KeyboardEvent) {
  const next = {
    ArrowLeft: (selected.value + tabs.length - 1) % tabs.length,
    ArrowRight: (selected.value + 1) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  }[event.key]
  if (next === undefined) return
  event.preventDefault()
  selected.value = next
  tabList.value?.querySelectorAll('button')[next].focus()
}
</script>

<template>
  <div class="what-filter">
    <FilterDrawer id="what" title="Quoi ?" icon="search" :label="label" @open="openFilter" @close="isOpen = false">
      <div ref="shortcutGroup" class="filter__shortcuts" role="group" aria-label="Raccourcis Quoi ?">
        <button
          class="button button--shortcut what-filter__shortcut"
          :class="{ 'button--selected': !eventsStore.selectedCategories.length }"
          :aria-pressed="!eventsStore.selectedCategories.length"
          type="button"
          @click="eventsStore.selectCategories([])"
        >
          Toutes les catégories
        </button>
        <button
          class="button button--shortcut what-filter__shortcut"
          :class="{ 'button--selected': !eventsStore.selectedOrganizers.length }"
          :aria-pressed="!eventsStore.selectedOrganizers.length"
          type="button"
          @click="eventsStore.selectOrganizers([])"
        >
          Tous les organisateurs
        </button>
        <CustomShortcut
          v-for="(shortcut, index) in shortcuts"
          :key="shortcut.key"
          :label="shortcut.name"
          :image="shortcut.image"
          :selected="shortcut.selected"
          @select="shortcut.select()"
          @remove="removeShortcut(shortcut, index)"
        />
      </div>
      <div ref="tabList" class="what-filter__tabs" role="tablist" aria-label="Critères" @keydown="move">
        <button
          v-for="(tab, index) in tabs"
          :id="`what-tab-${tab.id}`"
          :key="tab.id"
          class="what-filter__tab"
          type="button"
          role="tab"
          :aria-selected="selected === index"
          :aria-controls="`what-panel-${tab.id}`"
          :tabindex="selected === index ? 0 : -1"
          @click="selected = index"
        >
          {{ tab.label }}
        </button>
      </div>
      <div
        v-for="(tab, index) in tabs"
        v-show="selected === index"
        :id="`what-panel-${tab.id}`"
        :key="tab.id"
        role="tabpanel"
        :aria-labelledby="`what-tab-${tab.id}`"
        tabindex="0"
      >
        <CategoryPicker
          v-if="tab.id === 'categories'"
          :active="isOpen && selected === index"
          :selected="eventsStore.selectedCategories"
          @toggle="toggleCategory"
        />
        <OrganizerPicker
          v-else-if="tab.id === 'organizers'"
          :active="isOpen && selected === index"
          :selected="eventsStore.selectedOrganizers"
          @toggle="toggleOrganizer"
        />
        <TextSearchPicker
          v-else-if="tab.id === 'search'"
          :active="isOpen && selected === index"
          :value="eventsStore.selectedText"
          @update:value="eventsStore.selectText"
          @save="textStore.record"
        />
      </div>
    </FilterDrawer>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;

.what-filter :deep(.filter__dialog .filter__shortcuts) {
  gap: $space-2;
}

// Plusieurs critères ne doivent pas élargir indéfiniment le déclencheur.
.what-filter :deep(.filter__trigger .filter__trigger-label) {
  max-width: 8rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.what-filter__shortcut {
  min-height: $button-round-size;
}

.what-filter__tabs {
  display: flex;
  justify-content: space-between;
  gap: $space-2;
  margin-top: $space-8;
}

.what-filter__tab {
  @include text.style(tab-label);

  padding: 0 0 $space-1;
  border: 0;
  border-bottom: 3px solid var(--color-dark-clear);
  background: transparent;
  color: var(--color-text-clear);
  cursor: pointer;
}

.what-filter__tab[aria-selected='true'] {
  border-bottom-color: var(--color-dark);
  color: var(--color-dark);
}

.what-filter__tab:focus-visible {
  outline: 2px solid var(--color-dark);
  outline-offset: 4px;
}
</style>
