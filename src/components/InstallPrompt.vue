<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { useEventsStore } from '../stores/events'
import { useFavoritesStore } from '../stores/favorites'
import { useInstallStore } from '../stores/install'
import { useFavoritesTransfer } from '../utils/favoritesTransfer'
import { supportsCookieCopy, type InstallPlatform } from '../utils/platform'

const FAVORITE_DELAY = 10_000

const install = useInstallStore()
const favorites = useFavoritesStore()
const events = useEventsStore()
const dialog = ref<HTMLDialogElement | null>(null)
const copyStatus = ref('')
const appUrl = new URL(import.meta.env.BASE_URL, window.location.href).href
const ios = install.platform.startsWith('ios-')
const needsOtherBrowser = install.platform === 'webview' || install.platform === 'other'

const instructions: Record<InstallPlatform, string[]> = {
  desktop: [],
  'ios-safari': [
    'Touchez le bouton Partager (il peut se trouver dans le menu « … »).',
    'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».',
  ],
  'ios-chrome': [
    'Touchez le bouton Partager, à droite de la barre d’adresse.',
    'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».',
  ],
  'ios-firefox': [
    'Ouvrez le menu de Firefox, puis « Partager ».',
    'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».',
  ],
  'ios-edge': [
    'Ouvrez le menu d’Edge, puis « Partager ».',
    'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».',
  ],
  'android-firefox': [
    'Ouvrez le menu « ⋮ » de Firefox.',
    'Choisissez « Installer » ou « Ajouter à l’écran d’accueil », puis confirmez.',
  ],
  'android-chromium': [
    'Ouvrez le menu de votre navigateur (« ⋮ » ou « ☰ »).',
    'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil », puis confirmez.',
  ],
  webview: [
    'Appuyez sur les trois points, souvent en haut à droite.',
    'Choisissez « Ouvrir dans Safari » ou « Ouvrir dans Chrome ».',
  ],
  other: [
    'Copiez le lien de l’application.',
    'Ouvrez-le avec Firefox ou Chrome, puis installez l’application depuis ce navigateur.',
  ],
}

const favoritesNotice = computed(() => {
  if (!ios || !favorites.events.length) return ''
  return supportsCookieCopy()
    ? 'Vos favoris devraient être repris au premier lancement de l’application (100 au maximum). Ceux ajoutés ensuite dans le navigateur ne le seront pas.'
    : 'Votre version d’iOS ne permet pas de transférer vos favoris : ajoutez-les de nouveau dans l’application.'
})

// Le message cède la place aux notifications de favoris, affichées au même endroit.
const messageShown = computed(() => install.messageVisible && !favorites.confirmation && !favorites.error)

useFavoritesTransfer(install.platform, install.standalone)

watch(() => events.completedLoads, () => install.recordLoad())

// Un favori retiré avant la fin du délai ne déclenche pas le message.
const favoriteTimers = new Map<string, number>()
watch(() => favorites.confirmation, (confirmation) => {
  if (!confirmation) return
  const { uuid, action } = confirmation
  window.clearTimeout(favoriteTimers.get(uuid))
  favoriteTimers.delete(uuid)
  if (action === 'added') favoriteTimers.set(uuid, window.setTimeout(() => install.request(), FAVORITE_DELAY))
})
onBeforeUnmount(() => favoriteTimers.forEach((timer) => window.clearTimeout(timer)))

// Attend qu'aucun panneau ni autre notification n'occupe l'écran.
function showWhenFree() {
  if (document.visibilityState === 'hidden') return
  if (document.querySelector('dialog[open], .toast') || favorites.confirmation) return
  install.show()
}

watch(() => install.pending, (pending, _previous, onCleanup) => {
  if (!pending) return
  const timer = window.setInterval(showWhenFree, 1000)
  onCleanup(() => window.clearInterval(timer))
  showWhenFree()
}, { immediate: true })

watch(() => install.instructionsOpen, async (open) => {
  copyStatus.value = ''
  await nextTick()
  if (open) dialog.value?.showModal()
  else if (dialog.value?.open) dialog.value.close()
})

async function copyLink() {
  try {
    await navigator.clipboard.writeText(appUrl)
    copyStatus.value = 'Lien copié.'
  } catch (cause) {
    console.error('Impossible de copier le lien.', cause)
    copyStatus.value = 'Copie impossible : sélectionnez l’adresse ci-dessus.'
  }
}
</script>

<template>
  <div class="visually-hidden" role="status" aria-live="polite">
    <span v-if="messageShown">Vous pouvez installer l’application.</span>
  </div>

  <section v-if="messageShown" class="toast install-toast" aria-label="Installation de l’application">
    <p>
      Installez l’application pour accéder au Guit depuis votre écran d’accueil.
      Vos favoris seront disponibles hors-ligne. Pas de téléchargement via le store.
    </p>
    <div class="install__actions">
      <button class="button button--shortcut" type="button" @click="install.install()">
        <AppIcon name="appbarInstall" />Installer
      </button>
      <button class="button button--shortcut" type="button" @click="install.refuse()">Non merci</button>
    </div>
  </section>

  <dialog
    ref="dialog"
    class="install-dialog"
    aria-labelledby="install-title"
    @close="install.instructionsOpen = false"
  >
    <div class="install-dialog__header">
      <h2 id="install-title">Installer l’app</h2>
      <button
        class="button button--round"
        type="button"
        aria-label="Fermer les instructions"
        autofocus
        @click="install.instructionsOpen = false"
      >
        <AppIcon name="cross" />
      </button>
    </div>
    <ol>
      <li v-for="step in instructions[install.platform]" :key="step">{{ step }}</li>
    </ol>
    <p v-if="favoritesNotice">{{ favoritesNotice }}</p>
    <template v-if="needsOtherBrowser">
      <p class="install-dialog__url">{{ appUrl }}</p>
      <button class="button button--shortcut" type="button" @click="copyLink">Copier le lien</button>
      <p role="status">{{ copyStatus }}</p>
    </template>
  </dialog>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;

.install__actions {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
}

// Une erreur de chargement dans la vue reste visible sous la proposition.
:global(main:has(.toast[role='alert']) ~ .install-toast) {
  top: $space-4;
  bottom: auto;
}

.install-dialog {
  width: min(24.5625rem, calc(100% - #{$space-8}));
  max-height: calc(100dvh - #{$space-8});
  padding: $space-4;
  border: 1px solid var(--color-dark);
  border-radius: 0.9375rem;
  background: var(--color-surface-clear);
  color: var(--color-dark);
  box-shadow: var(--shadow-drop);
}

.install-dialog::backdrop {
  background-color: rgb(32 32 32 / 50%);
}

.install-dialog__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-4;
}

.install-dialog__header h2 {
  @include text.style(form-title);

  margin: 0;
}

.install-dialog li + li {
  margin-top: $space-2;
}

.install-dialog__url {
  overflow-wrap: anywhere;
  user-select: all;
}
</style>
