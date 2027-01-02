<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'
import Logo from './Logo.vue'
import WhatFilter from './WhatFilter.vue'
import WhenFilter from './WhenFilter.vue'
import WhereFilter from './WhereFilter.vue'
import { useInstallStore } from '../stores/install'

const route = useRoute()
const install = useInstallStore()
const menuOpen = ref(false)
const menuDialog = ref<HTMLDialogElement | null>(null)
const menuButton = ref<HTMLButtonElement | null>(null)
// Le lien public pointe vers l'instance configurée, sans son chemin d'API ni ses paramètres.
const instanceUrl = new URL(import.meta.env.VITE_MOBILIZON_API_URL ?? 'https://leguit.org/api')
instanceUrl.pathname = instanceUrl.pathname.replace(/\/api\/?$/, '/')
instanceUrl.search = ''
instanceUrl.hash = ''
const nestedTitle = computed(() => {
  if (route.name === 'favorites') return 'Mes favoris'
  if (route.name === 'recommendations') return 'Sélection du Guit'
  if (route.name === 'event-details') return 'Détail de l’événement'
  if (route.name === 'not-found') return 'Page introuvable'
  return ''
})

function openMenu() {
  if (menuDialog.value) {
    menuDialog.value.showModal()
    menuOpen.value = true
  }
}

function closeMenu() {
  if (menuDialog.value?.open) {
    menuDialog.value.close()
  }
  menuOpen.value = false
}

function installFromMenu() {
  closeMenu()
  void install.install()
}

function closeOnBackdrop(event: MouseEvent) {
  // Un clic sur le backdrop cible aussi le dialogue : ses coordonnées distinguent l'extérieur.
  const bounds = menuDialog.value?.getBoundingClientRect()
  if (bounds && (event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom)) {
    closeMenu()
  }
}

function closeOnDesktop() {
  // Ferme le dialogue mobile si le redimensionnement rend son bouton invisible.
  if (menuOpen.value && menuButton.value && getComputedStyle(menuButton.value).display === 'none') {
    closeMenu()
  }
}

watch(() => route.path, closeMenu)
onMounted(() => window.addEventListener('resize', closeOnDesktop))
onBeforeUnmount(() => window.removeEventListener('resize', closeOnDesktop))
</script>

<template>
  <header class="appbar">
    <div class="appbar__content page-container">
      <div class="appbar__leading" :class="{ 'appbar__leading--nested': nestedTitle }">
        <RouterLink
          v-if="nestedTitle"
          class="button button--round appbar__back"
          :to="{ name: 'home' }"
          aria-label="Retour à l’accueil"
        >
          <AppIcon name="arrowLeft" />
        </RouterLink>
        <RouterLink class="appbar__logo" :to="{ name: 'home' }" aria-label="Appli du Guit : accueil">
          <Logo alt="" />
        </RouterLink>
      </div>
      <span class="appbar__title" aria-hidden="true">
        <span class="appbar__mobile-title">{{ nestedTitle || 'Suivez le guit' }}</span>
        <span class="appbar__desktop-title">Suivez le guit</span>
      </span>
      <button
        ref="menuButton"
        class="button button--round appbar__menu-button"
        type="button"
        aria-label="Ouvrir le menu"
        aria-haspopup="dialog"
        :aria-expanded="menuOpen"
        aria-controls="app-menu"
        @click="openMenu"
      >
        <AppIcon name="menu" />
      </button>
      <nav class="appbar__desktop-nav" aria-label="Navigation principale">
        <RouterLink :to="{ name: 'home' }">
          <AppIcon name="appbarHome" />Accueil
        </RouterLink>
        <a :href="instanceUrl.href"><AppIcon name="appbarExternal" />Instance Mobilizon</a>
        <a href="https://info.leguit.org"><AppIcon name="appbarExternal" />Qui sommes-nous ?</a>
        <!-- Les tablettes larges n'ont pas de menu : l'installation reste proposée ici. -->
        <button v-if="install.available" class="install-link" type="button" @click="install.install()">
          <AppIcon name="appbarInstall" />Installer l'app
        </button>
      </nav>
    </div>
  </header>

  <div
    v-if="route.name !== 'event-details'"
    class="page-container app-controls"
    :class="{ 'app-controls--filter': route.name === 'home' || route.name === 'recommendations' }"
  >
    <WhenFilter v-if="route.name === 'home' || route.name === 'recommendations'" />
    <WhereFilter v-if="route.name === 'home'" />
    <WhatFilter v-if="route.name === 'home'" />
    <nav class="desktop-shortcuts" aria-label="Accès rapide">
      <!-- Un raccourci actif permet de revenir à l'accueil tout en restant visuellement sélectionné. -->
      <RouterLink
        class="button button--shortcut"
        :class="{ 'button--selected': route.name === 'favorites' }"
        :to="{ name: route.name === 'favorites' ? 'home' : 'favorites' }"
        :aria-label="route.name === 'favorites' ? 'Retour à l’accueil depuis Mes favoris' : undefined"
      >
        <AppIcon name="star" />Mes favoris
      </RouterLink>
      <RouterLink
        class="button button--shortcut"
        :class="{ 'button--selected': route.name === 'recommendations' }"
        :to="{ name: route.name === 'recommendations' ? 'home' : 'recommendations' }"
        :aria-label="route.name === 'recommendations' ? 'Retour à l’accueil depuis Sélection du Guit' : undefined"
      >
        <AppIcon name="heart" />Sélection du Guit
      </RouterLink>
    </nav>
  </div>

  <dialog
    id="app-menu"
    ref="menuDialog"
    class="menu"
    aria-labelledby="menu-title"
    @cancel.prevent="closeMenu"
    @close="menuOpen = menuDialog?.open ?? false"
    @click.self="closeOnBackdrop"
    @keydown.esc.stop.prevent="closeMenu"
  >
    <div class="menu__header">
      <h2 id="menu-title">Menu</h2>
      <button class="button button--round" type="button" aria-label="Fermer le menu" autofocus @click="closeMenu">
        <AppIcon name="cross" />
      </button>
    </div>
    <nav class="menu__links" aria-label="Navigation principale">
      <RouterLink :to="{ name: 'home' }" @click="closeMenu">
        <AppIcon name="appbarHome" />Accueil
      </RouterLink>
      <RouterLink :to="{ name: 'favorites' }" @click="closeMenu">
        <AppIcon name="star" />Mes favoris
      </RouterLink>
      <RouterLink :to="{ name: 'recommendations' }" @click="closeMenu">
        <AppIcon name="heart" />Sélection du Guit
      </RouterLink>
      <a :href="instanceUrl.href"><AppIcon name="appbarExternal" />Instance Mobilizon</a>
      <a href="https://info.leguit.org"><AppIcon name="appbarExternal" />Qui sommes-nous ?</a>
      <button v-if="install.available" class="install-link" type="button" @click="installFromMenu">
        <AppIcon name="appbarInstall" />Installer l'app
      </button>
    </nav>
  </dialog>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;
@use '../styles/drawer';

.appbar {
  background: var(--color-surface-clear);
  border-bottom: 1px solid var(--color-dark);
}

.appbar__content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-2;
  min-height: 3.6875rem;
  padding: $space-2 $space-4;
}

.appbar__leading {
  display: flex;
  flex: 0 0 $button-round-size;
  align-items: center;
}

.appbar__leading--nested .appbar__logo {
  display: none;
}

.appbar__title,
.menu__header h2 {
  margin: 0;
}

.appbar__title {
  @include text.style(page-title);

  min-width: 0;
  overflow-wrap: anywhere;
  text-align: center;
}

.appbar__desktop-title {
  display: none;
}

.menu__header h2 {
  @include text.style(form-title);

  max-width: 100%;
  overflow-wrap: anywhere;
}

.appbar__desktop-nav,
.desktop-shortcuts {
  display: none;
}

.app-controls--filter {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: $space-4;
  padding: $space-4 $space-4 0;
}

.menu {
  @include drawer.drawer;
}

.menu__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: $space-2;
  margin-bottom: $space-14;
}

.menu__links {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-8;
}

.menu__links .app-icon {
  mix-blend-mode: multiply;
}

.install-link {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.menu__links a,
.menu__links .install-link,
.appbar__desktop-nav a,
.appbar__desktop-nav .install-link {
  @include text.style(main-menu-item-label);

  display: inline-flex;
  align-items: center;
  gap: $space-2;
  max-width: 100%;
  color: var(--color-dark);
  overflow-wrap: anywhere;
  text-decoration: none;
}

.menu__links a[aria-current='page'],
.appbar__desktop-nav a[aria-current='page'] {
  text-decoration: underline;
  text-underline-offset: 0.25em;
}

a:focus-visible {
  outline: 2px solid var(--color-dark);
  outline-offset: 4px;
}

@media (min-width: $breakpoint-desktop) {
  .appbar__content {
    justify-content: flex-start;
    gap: $space-4;
  }

  .appbar__leading--nested .appbar__logo {
    display: block;
  }

  .appbar__back,
  .appbar__menu-button {
    display: none;
  }

  .appbar__mobile-title {
    display: none;
  }

  .appbar__desktop-title {
    display: inline;
  }

  .appbar__desktop-nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: $space-6;
    min-width: 0;
    margin-left: auto;
  }

  .desktop-shortcuts {
    display: flex;
    justify-content: flex-end;
    gap: $space-4;
    margin-left: auto;
  }

  .desktop-shortcuts .button--shortcut {
    min-height: $button-round-size;
    padding-block: $space-2;
  }

  .app-controls {
    display: flex;
    align-items: flex-start;
    gap: $space-4;
    padding: $space-8 $space-4 0;
    flex-wrap: nowrap;
  }

  // Tout reste sur une ligne : « Quoi ? » se réduit en premier, les raccourcis jamais.
  .app-controls > :not(.desktop-shortcuts) {
    min-width: 0;
  }

  .app-controls > .what-filter {
    flex-shrink: 100;
    min-width: 7rem;
  }

  .desktop-shortcuts {
    flex: none;
    white-space: nowrap;
  }
}
</style>
