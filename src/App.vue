<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppBar from './components/AppBar.vue'
import AppIcon from './components/AppIcon.vue'
import InstallPrompt from './components/InstallPrompt.vue'
import { useFavoritesStore } from './stores/favorites'

const route = useRoute()
const favorites = useFavoritesStore()
const mainContent = ref<HTMLElement | null>(null)
const confirmationToast = ref<HTMLElement | null>(null)

// Après navigation, déplace le focus vers le nouveau contenu pour les utilisateurs au clavier.
watch(() => route.path, async () => {
  await nextTick()
  mainContent.value?.focus()
})

function closeConfirmation() {
  // Conserve la position de lecture lorsque le focus quitte la notification.
  if (confirmationToast.value?.contains(document.activeElement)) mainContent.value?.focus({ preventScroll: true })
  favorites.confirmation = null
}

// Chaque nouvelle action redémarre le délai et annule celui de la notification précédente.
watch(() => favorites.confirmation, (confirmation, _previous, onCleanup) => {
  if (!confirmation) return
  const timer = window.setTimeout(() => {
    if (favorites.confirmation?.id === confirmation.id) closeConfirmation()
  }, 5000)
  onCleanup(() => window.clearTimeout(timer))
}, { immediate: true })
</script>

<template>
  <a class="skip-link" href="#main-content">Aller au contenu</a>
  <AppBar />
  <main
    id="main-content"
    ref="mainContent"
    class="page-container"
    :class="{ 'page-container--event': route.name === 'event-details' }"
    tabindex="-1"
  >
    <RouterLink
      v-if="route.name === 'event-details'"
      class="button button--round event-back"
      :to="{ name: 'home' }"
      aria-label="Retour à l’accueil"
    >
      <AppIcon name="arrowLeft" />
    </RouterLink>
    <RouterView />
  </main>
  <!-- La région reste présente pour annoncer chaque confirmation aux lecteurs d'écran. -->
  <div class="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
    <span v-if="favorites.confirmation && !favorites.error" :key="favorites.confirmation.id">
      {{ favorites.confirmation.action === 'added' ? 'Événement ajouté aux favoris.' : 'Événement retiré des favoris.' }}
    </span>
  </div>
  <div v-if="favorites.error" class="toast" role="alert">
    <p>{{ favorites.error }}</p>
    <button
      class="button button--shortcut"
      type="button"
      @click="favorites.loaded ? favorites.error = null : favorites.loadFavorites()"
    >
      {{ favorites.loaded ? 'Fermer' : 'Réessayer' }}
    </button>
  </div>
  <div v-else-if="favorites.confirmation" ref="confirmationToast" class="toast toast-confirmation">
    <div class="toast-confirmation__content">
      <p>
        {{ favorites.confirmation.action === 'added' ? 'Événement ajouté aux favoris.' : 'Événement retiré des favoris.' }}
      </p>
      <RouterLink
        v-if="favorites.confirmation.action === 'added' && route.name !== 'favorites'"
        class="button button--shortcut"
        :to="{ name: 'favorites' }"
        @click="closeConfirmation"
      >
        Voir mes favoris
      </RouterLink>
    </div>
    <button
      class="button button--round toast-confirmation__close"
      type="button"
      aria-label="Fermer la notification"
      @click="closeConfirmation"
    >
      <AppIcon name="cross" />
    </button>
  </div>
  <InstallPrompt />
</template>

<style scoped lang="scss">
@use './styles/variables' as *;

.skip-link {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  padding: $space-3;
  color: var(--color-dark);
  background: var(--color-surface-clear);
  transform: translateY(-100%);
}

.skip-link:focus {
  transform: translateY(0);
}

.page-container--event {
  padding: 0;
}

.event-back {
  display: none;
}

.toast-confirmation {
  display: flex;
  align-items: flex-start;
  gap: $space-2;
}

.toast-confirmation__content {
  flex: 1;
  min-width: 0;
}

.toast-confirmation__content p:last-child {
  margin-bottom: 0;
}

.toast-confirmation__close {
  margin-left: auto;
}

// Une erreur de chargement dans la vue doit rester visible sous la confirmation.
main:has(:deep(.toast[role='alert'])) ~ .toast-confirmation {
  top: $space-4;
  bottom: auto;
}

@media (min-width: $breakpoint-desktop) {
  .page-container--event {
    // Deux colonnes latérales identiques gardent la carte centrée sans recouvrir son contenu.
    display: grid;
    grid-template-columns: $button-round-size minmax(0, 1fr) $button-round-size;
    align-items: start;
    gap: $space-4;
    padding: $space-8 $space-4;
  }

  .event-back {
    display: inline-flex;
  }
}

a:focus-visible {
  outline: 2px solid var(--color-dark);
  outline-offset: 4px;
}
</style>
