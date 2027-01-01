<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'

defineProps<{ id: string; title: string; icon: 'calendar' | 'marker' | 'search'; label: string }>()
const emit = defineEmits<{ open: []; close: [] }>()

const route = useRoute()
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

// Signale une seule fois chaque fermeture, quelle que soit son origine.
function finishClose() {
  if (!isOpen.value) return
  isOpen.value = false
  unlockScroll()
  emit('close')
}

function closeFilter(restoreFocus = true) {
  if (dialog.value?.open) dialog.value.close()
  finishClose()
  if (restoreFocus) trigger.value?.focus({ preventScroll: true })
}

function openFilter() {
  if (dialog.value && !dialog.value.open) {
    emit('open')
    dialog.value.showModal()
    lockScroll()
    isOpen.value = true
  }
}

function syncDialog() {
  // Un événement de fermeture différé ne doit pas refermer un dialogue déjà rouvert.
  if (!dialog.value?.open) finishClose()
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
  <div class="filter">
    <button
      ref="trigger"
      class="button button--select filter__trigger"
      type="button"
      :aria-label="`${title} : ${label}`"
      :aria-controls="`${id}-dialog`"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      @click="openFilter"
    >
      <span class="button__label">
        <AppIcon :name="icon" />
        <span class="filter__trigger-label">{{ label }}</span>
      </span>
      <span class="button__control">
        <span class="button__circle filter__caret"><AppIcon name="caretBottom" /></span>
      </span>
    </button>

    <dialog
      :id="`${id}-dialog`"
      ref="dialog"
      class="filter__dialog"
      :aria-labelledby="`${id}-title`"
      @cancel.prevent="closeFilter()"
      @close="syncDialog"
      @click.self="closeOnBackdrop"
      @keydown.esc.stop.prevent="closeFilter()"
    >
      <header class="filter__header">
        <button class="button button--round" type="button" :aria-label="`Fermer le filtre ${title}`" autofocus @click="closeFilter()">
          <AppIcon name="arrowLeft" />
        </button>
        <h2 :id="`${id}-title`">{{ title }}</h2>
      </header>
      <slot />
    </dialog>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;
@use '../styles/drawer';

// Quand la place manque, seul le libellé du déclencheur est tronqué.
.filter__trigger {
  max-width: 100%;
}

.filter__trigger .button__label,
.filter__trigger-label {
  min-width: 0;
}

.filter__trigger-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter__trigger .button__label > :deep(.app-icon),
.filter__trigger .button__control {
  flex-shrink: 0;
}

.filter__caret :deep(.app-icon) {
  width: 0.5rem;
  height: 0.5rem;
  padding: 0;
  transform: rotate(-90deg);
  transition: transform 200ms ease;
}

.filter__trigger[aria-expanded='true'] .filter__caret :deep(.app-icon) {
  transform: rotate(90deg);
}

.filter__dialog {
  @include drawer.filter-drawer;
}

.filter__header {
  display: flex;
  align-items: center;
  gap: $space-4;
}

.filter__header h2 {
  @include text.style(form-title);

  margin: 0;
}

.filter__dialog :deep(.filter__shortcuts) {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
  margin-top: $space-8;
}

// Résultats sélectionnables des onglets de recherche.
.filter__dialog :deep(.filter__message:empty) {
  margin: 0;
}

.filter__dialog :deep(.filter__options) {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  margin-top: $space-6;
}

.filter__dialog :deep(.filter__option) {
  min-height: $button-round-size;
  text-align: left;
}

.filter__dialog :deep(.filter__avatar) {
  width: $space-6;
  height: $space-6;
  border-radius: 50%;
  background: var(--color-surface-clear);
  object-fit: contain;
}

@media (prefers-reduced-motion: reduce) {
  .filter__caret :deep(.app-icon) {
    transition: none;
  }
}
</style>
