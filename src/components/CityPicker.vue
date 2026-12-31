<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { City } from '../utils/where'
import AppIcon from './AppIcon.vue'
import CitySearch from './CitySearch.vue'

const props = defineProps<{ active: boolean }>()
const emit = defineEmits<{ select: [city: City] }>()

// En dessous du point de rupture desktop, la recherche occupe une page dédiée.
const query = window.matchMedia?.('(max-width: 47.99rem)')
const compact = ref(query?.matches ?? false)
const syncCompact = () => { compact.value = query?.matches ?? false }
onMounted(() => query?.addEventListener('change', syncCompact))
onBeforeUnmount(() => query?.removeEventListener('change', syncCompact))

const trigger = ref<HTMLButtonElement | null>(null)
const page = ref<HTMLDialogElement | null>(null)
const pageSearch = ref<InstanceType<typeof CitySearch> | null>(null)

function openPage() {
  pageSearch.value?.reset()
  // Ouverture synchrone avec l'appui pour que le clavier virtuel puisse s'afficher.
  page.value?.showModal()
  // Le panneau est encore hors écran : le focus ne doit pas provoquer de défilement.
  page.value?.querySelector('input')?.focus({ preventScroll: true })
}

function closeOnBackdrop(event: MouseEvent) {
  const bounds = page.value?.getBoundingClientRect()
  if (bounds && (event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom)) {
    closePage()
  }
}

function closePage() {
  if (!page.value?.open) return
  page.value.close()
  trigger.value?.focus({ preventScroll: true })
}

function select(city: City) {
  closePage()
  emit('select', city)
}

watch(() => props.active, (active) => { if (!active) page.value?.close() })
</script>

<template>
  <div class="city-picker">
    <template v-if="compact">
      <button ref="trigger" class="city-picker__trigger" type="button" aria-haspopup="dialog" aria-label="Rechercher une ville" @click="openPage">
        <AppIcon name="search" />Ville
      </button>
      <dialog
        ref="page"
        class="city-picker__page"
        aria-labelledby="city-page-title"
        @cancel.prevent="closePage"
        @click.self="closeOnBackdrop"
        @keydown.esc.stop.prevent="closePage"
      >
        <header class="city-picker__header">
          <button class="button button--round" type="button" aria-label="Revenir au filtre Où ?" @click="closePage">
            <AppIcon name="arrowLeft" />
          </button>
          <h2 id="city-page-title">Ville ?</h2>
        </header>
        <CitySearch ref="pageSearch" variant="page" @select="select" />
      </dialog>
    </template>
    <CitySearch v-else variant="dropdown" @select="emit('select', $event)" />
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;
@use '../styles/drawer';

.city-picker__trigger {
  @include text.style(control-label);

  display: flex;
  align-items: center;
  gap: $space-2;
  width: 100%;
  min-height: $button-round-size;
  padding: $space-2;
  border: 1px solid var(--color-dark);
  border-radius: 1rem;
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
  color: var(--color-dark);
  font-weight: 300;
}

.city-picker__trigger:focus-visible {
  outline: 2px solid var(--color-dark);
  outline-offset: 4px;
}

.city-picker__page {
  @include drawer.filter-drawer;
}

// Le filtre « Où ? » assombrit déjà la page : ne pas doubler le voile.
.city-picker__page[open]::backdrop {
  background-color: transparent;
}

.city-picker__header {
  display: flex;
  align-items: center;
  gap: $space-4;
  margin-bottom: $space-8;
}

.city-picker__header h2 {
  @include text.style(form-title);

  margin: 0;
}
</style>
