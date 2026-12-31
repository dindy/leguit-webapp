<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useEventsStore } from '../stores/events'
import { getDaysKey, useWhenShortcutsStore } from '../stores/whenShortcuts'
import { getDaysLabel, getWhenLabel, matchShortcut, toDayKey, whenShortcuts, type WhenDays } from '../utils/when'
import AppIcon from './AppIcon.vue'
import FilterDrawer from './FilterDrawer.vue'
import WhenCalendar from './WhenCalendar.vue'

const route = useRoute()
const eventsStore = useEventsStore()
const today = ref(new Date())
const label = computed(() => route.name === 'home' ? getWhenLabel(eventsStore.selectedWhen, today.value) : 'À venir')
const shortcutsStore = useWhenShortcutsStore()
// Un seul raccourci est mis en évidence, le personnalisé s'il correspond exactement aux dates.
const activeCustom = computed(() => {
  const selection = eventsStore.selectedWhen
  if (typeof selection === 'string') return null
  const key = getDaysKey(selection)
  return shortcutsStore.shortcuts.some((shortcut) => getDaysKey(shortcut) === key) ? key : null
})
const activeShortcut = computed(() => activeCustom.value ? null : matchShortcut(eventsStore.selectedWhen, today.value))
const shortcutGroup = ref<HTMLElement | null>(null)

async function removeShortcut(shortcut: WhenDays, index: number) {
  const wasActive = activeCustom.value === getDaysKey(shortcut)
  shortcutsStore.remove(shortcut)
  if (wasActive) eventsStore.selectWhen('À venir')
  await nextTick()
  // Le bouton supprimé avait le focus : on le déplace sur le raccourci voisin.
  const buttons = shortcutGroup.value?.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')
  buttons?.[Math.min(whenShortcuts.length + index, buttons.length - 1)]?.focus()
}
function prepareFilter() {
  today.value = new Date()
  shortcutsStore.startSession(today.value)
  const selection = eventsStore.selectedWhen
  if (typeof selection !== 'string' && (selection.to ?? selection.from) < toDayKey(today.value)) {
    eventsStore.selectWhen('À venir')
  }
}
</script>

<template>
  <div class="when-filter">
    <FilterDrawer id="when" title="Quand ?" icon="calendar" :label="label" @open="prepareFilter">
      <div v-if="route.name === 'home'" ref="shortcutGroup" class="filter__shortcuts when-filter__shortcuts" role="group" aria-label="Raccourcis de date">
        <button
          v-for="shortcut in whenShortcuts"
          :key="shortcut"
          class="button button--shortcut"
          :class="{ 'button--selected': activeShortcut === shortcut }"
          :aria-pressed="activeShortcut === shortcut"
          type="button"
          @click="eventsStore.selectWhen(shortcut)"
        >
          {{ shortcut }}
        </button>
        <span
          v-for="(shortcut, index) in shortcutsStore.shortcuts"
          :key="getDaysKey(shortcut)"
          class="button button--select when-filter__custom"
          :class="{ 'button--selected': activeCustom === getDaysKey(shortcut) }"
        >
          <button
            class="button__label when-filter__custom-select"
            type="button"
            :aria-pressed="activeCustom === getDaysKey(shortcut)"
            @click="eventsStore.selectWhen(shortcut)"
          >
            <AppIcon name="calendar" />
            <span>{{ getDaysLabel(shortcut) }}</span>
          </button>
          <button
            class="button__control when-filter__custom-remove"
            type="button"
            :aria-label="`Supprimer le raccourci ${getDaysLabel(shortcut)}`"
            @click="removeShortcut(shortcut, index)"
          >
            <span class="button__circle"><AppIcon name="cross" /></span>
          </button>
        </span>
      </div>
      <WhenCalendar v-if="route.name === 'home'" class="when-filter__calendar" :today="today" />
    </FilterDrawer>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.when-filter__calendar {
  margin-top: $space-8;
}

// Les marges internes sont portées par les deux boutons pour agrandir leur zone d'appui.
.when-filter__custom {
  align-items: stretch;
  gap: 0;
  padding: 0;
}

.when-filter__custom button {
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
}

.when-filter__custom button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -4px;
}

.when-filter__custom-select {
  padding: 0 0 0 $space-2;
}

.when-filter__custom-remove {
  padding: 0 $space-2 0 1.125rem;
}

.when-filter__custom .button__circle .app-icon {
  width: 0.5rem;
  height: 0.5rem;
  padding: 0;
}
</style>
