<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'

const route = useRoute()
const root = ref<HTMLElement | null>(null)
const details = ref<HTMLDetailsElement | null>(null)
const trigger = ref<HTMLElement | null>(null)
const dialog = ref<HTMLDialogElement | null>(null)
const isDesktop = ref(false)
let previousOverflow: string | null = null

function lockScroll() {
  if (previousOverflow !== null) return
  previousOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
}

function unlockScroll() {
  if (previousOverflow === null) return
  document.documentElement.style.overflow = previousOverflow
  previousOverflow = null
}

function closeFilter(restoreFocus = true) {
  if (details.value) details.value.open = false
  if (dialog.value?.open) dialog.value.close()
  unlockScroll()
  if (restoreFocus) trigger.value?.focus({ preventScroll: true })
}

function syncOpen() {
  if (!details.value?.open) {
    if (dialog.value?.open) dialog.value.close()
    unlockScroll()
  } else if (!isDesktop.value && dialog.value && !dialog.value.open) {
    lockScroll()
    dialog.value.showModal()
  }
}

// Le CSS reste la source du seuil responsive, y compris au changement de taille.
function syncLayout() {
  const desktop = root.value !== null &&
    getComputedStyle(root.value).getPropertyValue('--when-filter-desktop').trim() === '1'
  if (desktop === isDesktop.value) return
  isDesktop.value = desktop
  if (!details.value?.open) return

  if (desktop) {
    if (dialog.value?.open) dialog.value.close()
    unlockScroll()
    trigger.value?.focus({ preventScroll: true })
  } else if (dialog.value && !dialog.value.open) {
    lockScroll()
    dialog.value.showModal()
  }
}

function closeOnOutsideClick(event: PointerEvent) {
  if (details.value?.open && isDesktop.value && event.target instanceof Node && !root.value?.contains(event.target)) {
    closeFilter(false)
  }
}

function closeOnEscape(event: KeyboardEvent) {
  if (details.value?.open && event.key === 'Escape') {
    event.preventDefault()
    closeFilter()
  }
}

watch(() => route.path, () => closeFilter(false))
onMounted(() => {
  syncLayout()
  window.addEventListener('resize', syncLayout)
  document.addEventListener('pointerdown', closeOnOutsideClick)
  document.addEventListener('keydown', closeOnEscape)
})
onBeforeUnmount(() => {
  closeFilter(false)
  window.removeEventListener('resize', syncLayout)
  document.removeEventListener('pointerdown', closeOnOutsideClick)
  document.removeEventListener('keydown', closeOnEscape)
})
</script>

<template>
  <div ref="root" class="when-filter">
    <details ref="details" @toggle="syncOpen">
      <summary
        ref="trigger"
        class="button when-filter__trigger"
        aria-label="Quand ? : À venir"
        :aria-controls="isDesktop ? undefined : 'when-dialog'"
        :aria-haspopup="isDesktop ? undefined : 'dialog'"
      >
        <span class="when-filter__label">
          <AppIcon name="calendar" />
          <span>À venir</span>
        </span>
        <span class="when-filter__control">
          <span class="when-filter__caret"><AppIcon name="caretBottom" /></span>
        </span>
      </summary>
      <div id="when-panel" class="when-filter__panel" role="region" aria-label="Quand ?" />
    </details>

    <dialog
      id="when-dialog"
      ref="dialog"
      class="when-filter__dialog"
      aria-labelledby="when-title"
      @cancel.prevent="closeFilter()"
    >
      <header class="when-filter__header">
        <button class="button button--round" type="button" aria-label="Fermer le filtre Quand ?" autofocus @click="closeFilter()">
          <AppIcon name="arrowLeft" />
        </button>
        <h2 id="when-title">Quand ?</h2>
      </header>
    </dialog>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;

.when-filter {
  --when-filter-desktop: 0;
}

.when-filter__trigger {
  @include text.style(control-label);

  position: relative;
  min-height: $button-round-size;
  gap: 0.625rem;
  padding: $space-2;
  border-radius: 1rem;
  color: var(--color-dark);
  list-style: none;
  cursor: pointer;
}

.when-filter__trigger::-webkit-details-marker {
  display: none;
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

details[open] .when-filter__caret :deep(.app-icon) {
  transform: rotate(180deg);
}

.when-filter__trigger .when-filter__caret :deep(.app-icon path) {
  stroke: var(--color-dark);
}

.when-filter__panel {
  display: none;
}

.when-filter__dialog {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: $space-8;
  border: 0;
  background: var(--color-dark-clear);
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

@media (min-width: $breakpoint-desktop) {
  .when-filter {
    --when-filter-desktop: 1;
    --when-filter-shadow: color-mix(in srgb, var(--color-dark) 25%, var(--color-dark-clear));

    position: relative;
    z-index: 2;
  }

  // Le panneau reste masqué, mais son animation est réinitialisée entre deux ouvertures.
  details:not([open])::details-content {
    content-visibility: visible;
  }

  details[open] .when-filter__trigger {
    z-index: 1;
    // Garde la même géométrie lorsque le panneau est ouvert.
    border-bottom-color: transparent;
    border-radius: 1rem 1rem 0 0;
    color: var(--color-dark);
    background: var(--color-surface-clear);
    box-shadow: 4px 0 0 var(--when-filter-shadow);
  }

  details[open] .when-filter__trigger :deep(.app-icon path) {
    stroke: var(--color-dark);
  }

  details[open] .when-filter__trigger::before {
    position: absolute;
    top: 100%;
    right: -1px;
    left: -1px;
    height: $space-4;
    border-inline: 1px solid var(--color-dark);
    background: var(--color-surface-clear);
    box-shadow: 4px 0 0 var(--when-filter-shadow);
    content: '';
  }

  details[open] .when-filter__trigger::after {
    position: absolute;
    top: calc(100% + #{$space-4});
    right: 0;
    left: 0;
    height: $space-1;
    background: var(--color-surface-clear);
    content: '';
  }

  details[open] .when-filter__panel {
    display: block;
    position: absolute;
    top: calc(100% + #{$space-4} + -1px);
    left: 0;
    width: min(35rem, calc(100vw - #{$space-8}));
    height: 20rem;
    border: 1px solid var(--color-dark);
    border-radius: 0 1rem 1rem 1rem;
    background: var(--color-surface-clear);
    box-shadow: 4px 4px 0 var(--when-filter-shadow);
  }

  details[open] .when-filter__trigger::before,
  details[open] .when-filter__trigger::after,
  details[open] .when-filter__panel {
    animation: when-filter-opening 200ms ease;
  }
}

@keyframes when-filter-opening {
  from {
    background-color: var(--color-dark);
  }
  to {
    background-color: var(--color-surface-clear);
  }
}

@media (prefers-reduced-motion: reduce) {
  .when-filter__caret :deep(.app-icon) {
    transition: none;
  }

  details[open] .when-filter__trigger::before,
  details[open] .when-filter__trigger::after,
  details[open] .when-filter__panel {
    animation: none;
  }
}
</style>
