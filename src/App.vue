<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppBar from './components/AppBar.vue'
import AppIcon from './components/AppIcon.vue'

const route = useRoute()
const mainContent = ref<HTMLElement | null>(null)

// Après navigation, déplace le focus vers le nouveau contenu pour les utilisateurs au clavier.
watch(() => route.path, async () => {
  await nextTick()
  mainContent.value?.focus()
})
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
