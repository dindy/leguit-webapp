<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useEventsStore } from '../stores/events'
import { getDaysKey, useWhenShortcutsStore } from '../stores/whenShortcuts'
import { getDaysLabel, getWhenLabel, matchShortcut, toDayKey, whenShortcuts, type WhenDays } from '../utils/when'
import AppIcon from './AppIcon.vue'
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
const trigger = ref<HTMLButtonElement | null>(null)
const dialog = ref<HTMLDialogElement | null>(null)
const isOpen = ref(false)
let scrollLock: { x: number; y: number; position: string; top: string; left: string; width: string } | null = null

function lockScroll() {
  if (scrollLock) return
  const body = document.body
  scrollLock = {
    x: window.scrollX,
    y: window.scrollY,
    position: body.style.position,
    top: body.style.top,
    left: body.style.left,
    width: body.style.width,
  }
  // Fige la page sans masquer la barre de défilement du document.
  body.style.position = 'fixed'
  body.style.top = `${-scrollLock.y}px`
  body.style.left = `${-scrollLock.x}px`
  body.style.width = '100%'
}

function unlockScroll() {
  if (!scrollLock) return
  const { x, y, position, top, left, width } = scrollLock
  scrollLock = null
  const body = document.body
  body.style.position = position
  body.style.top = top
  body.style.left = left
  body.style.width = width
  if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y)
}

function closeFilter(restoreFocus = true) {
  if (dialog.value?.open) dialog.value.close()
  isOpen.value = false
  unlockScroll()
  if (restoreFocus) trigger.value?.focus({ preventScroll: true })
}

function openFilter() {
  if (dialog.value && !dialog.value.open) {
    today.value = new Date()
    shortcutsStore.startSession(today.value)
    const selection = eventsStore.selectedWhen
    if (typeof selection !== 'string' && (selection.to ?? selection.from) < toDayKey(today.value)) {
      eventsStore.selectWhen('À venir')
    }
    dialog.value.showModal()
    lockScroll()
    isOpen.value = true
  }
}

function syncDialog() {
  // Un événement de fermeture différé ne doit pas refermer un dialogue déjà rouvert.
  if (!dialog.value?.open) {
    isOpen.value = false
    unlockScroll()
  }
}

function closeOnBackdrop(event: MouseEvent) {
  const bounds = dialog.value?.getBoundingClientRect()
  if (bounds && (event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom)) {
    closeFilter()
  }
}

watch(() => route.path, () => closeFilter(false))
onBeforeUnmount(() => closeFilter(false))
</script>

<template>
  <div class="when-filter">
    <button
      ref="trigger"
      class="button when-filter__trigger"
      type="button"
      :aria-label="`Quand ? : ${label}`"
      aria-controls="when-dialog"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      @click="openFilter"
    >
      <span class="when-filter__label">
        <AppIcon name="calendar" />
        <span>{{ label }}</span>
      </span>
      <span class="when-filter__control">
        <span class="when-filter__caret"><AppIcon name="caretBottom" /></span>
      </span>
    </button>

    <dialog
      id="when-dialog"
      ref="dialog"
      class="when-filter__dialog"
      aria-labelledby="when-title"
      @cancel.prevent="closeFilter()"
      @close="syncDialog"
      @click.self="closeOnBackdrop"
      @keydown.esc.stop.prevent="closeFilter()"
    >
      <header class="when-filter__header">
        <button class="button button--round" type="button" aria-label="Fermer le filtre Quand ?" autofocus @click="closeFilter()">
          <AppIcon name="arrowLeft" />
        </button>
        <h2 id="when-title">Quand ?</h2>
      </header>
      <div v-if="route.name === 'home'" ref="shortcutGroup" class="when-filter__shortcuts" role="group" aria-label="Raccourcis de date">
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
          class="button button--shortcut when-filter__custom"
          :class="{ 'button--selected': activeCustom === getDaysKey(shortcut) }"
        >
          <button
            class="when-filter__custom-select"
            type="button"
            :aria-pressed="activeCustom === getDaysKey(shortcut)"
            @click="eventsStore.selectWhen(shortcut)"
          >
            {{ getDaysLabel(shortcut) }}
          </button>
          <button
            class="when-filter__custom-remove"
            type="button"
            :aria-label="`Supprimer le raccourci ${getDaysLabel(shortcut)}`"
            @click="removeShortcut(shortcut, index)"
          >
            <AppIcon name="cross" />
          </button>
        </span>
      </div>
      <WhenCalendar v-if="route.name === 'home'" class="when-filter__calendar" :today="today" />
    </dialog>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;
@use '../styles/drawer';

.when-filter__trigger {
  @include text.style(control-label);

  min-height: $button-round-size;
  gap: 0.625rem;
  padding: $space-2;
  border-radius: 1rem;
  color: var(--color-dark);
}

.when-filter__label {
  display: inline-flex;
  align-items: center;
  gap: $space-2;
}

.when-filter__control {
  display: inline-flex;
  padding-left: $space-2;
}

.when-filter__caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: $space-6;
  height: $space-6;
  border-radius: 50%;
  background: var(--color-clear);
}

.when-filter__caret :deep(.app-icon) {
  width: 0.5rem;
  height: 0.25rem;
  padding: 0;
  transition: transform 200ms ease;
}

.when-filter__trigger[aria-expanded='true'] .when-filter__caret :deep(.app-icon) {
  transform: rotate(180deg);
}

.when-filter__trigger .when-filter__caret :deep(.app-icon path) {
  stroke: var(--color-dark);
}

.when-filter__dialog {
  @include drawer.drawer;

  // Plus large que le menu pour conserver des dates faciles à toucher.
  width: min(24.5625rem, calc(100% - #{$space-8}));
  padding-inline: clamp(#{$space-4}, 6vw, #{$space-8});
  overscroll-behavior: contain;
}

.when-filter__calendar {
  margin-top: $space-8;
}

.when-filter__header {
  display: flex;
  align-items: center;
  gap: $space-4;
}

.when-filter__header h2 {
  @include text.style(form-title);

  margin: 0;
}

.when-filter__shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
  margin-top: $space-8;
}

.when-filter__custom {
  align-items: stretch;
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
  padding: $space-3 0.3125rem $space-3 $space-3;
}

.when-filter__custom-remove {
  display: inline-flex;
  align-items: center;
  padding: 0 $space-3 0 0.3125rem;
}

.when-filter__custom-remove .app-icon {
  padding: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .when-filter__caret :deep(.app-icon) {
    transition: none;
  }
}
</style>
