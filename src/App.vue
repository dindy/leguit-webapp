<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppBar from './components/AppBar.vue'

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
  <main id="main-content" ref="mainContent" class="page-container" tabindex="-1">
    <RouterView />
  </main>
</template>

<style scoped lang="scss">
.skip-link {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  padding: 0.75rem;
  color: var(--color-dark);
  background: var(--color-surface-clear);
  transform: translateY(-100%);
}

.skip-link:focus {
  transform: translateY(0);
}

a:focus-visible {
  outline: 2px solid var(--color-dark);
  outline-offset: 4px;
}
</style>
