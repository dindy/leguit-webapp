import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { detectPlatform, isStandalone } from '../utils/platform'

const STORAGE_KEY = 'leguit:install'
const DAY = 24 * 60 * 60 * 1000
export const SHOW_DELAY = 3 * DAY
export const REFUSAL_DELAY = 30 * DAY
export const LOADS_BEFORE_MESSAGE = 10

// Événement propre à Chromium, absent des types standards.
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface InstallMemory {
  shownAt: number | null
  refusedAt: number | null
  loads: number
  installed: boolean
}

function readMemory(): InstallMemory {
  const empty: InstallMemory = { shownAt: null, refusedAt: null, loads: 0, installed: false }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<InstallMemory> | null
    return {
      shownAt: typeof saved?.shownAt === 'number' ? saved.shownAt : null,
      refusedAt: typeof saved?.refusedAt === 'number' ? saved.refusedAt : null,
      loads: typeof saved?.loads === 'number' ? saved.loads : 0,
      installed: saved?.installed === true,
    }
  } catch (cause) {
    console.error('Impossible de lire l’état d’installation.', cause)
    return empty
  }
}

export const useInstallStore = defineStore('install', () => {
  const platform = detectPlatform()
  const standalone = isStandalone()
  const memory = ref(readMemory())
  const promptEvent = shallowRef<BeforeInstallPromptEvent | null>(null)
  const pending = ref(false)
  const messageVisible = ref(false)
  const instructionsOpen = ref(false)
  const available = computed(() => platform !== 'desktop' && !standalone && !memory.value.installed)

  function save(changes: Partial<InstallMemory>) {
    memory.value = { ...memory.value, ...changes }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memory.value))
    } catch (cause) {
      console.error('Impossible de sauvegarder l’état d’installation.', cause)
    }
  }

  function canShow() {
    const { shownAt, refusedAt } = memory.value
    return available.value
      && (shownAt === null || Date.now() - shownAt >= SHOW_DELAY)
      && (refusedAt === null || Date.now() - refusedAt >= REFUSAL_DELAY)
  }

  // Une condition est remplie : l'affichage attend que l'écran soit libre.
  function request() {
    if (!messageVisible.value && canShow()) pending.value = true
  }

  function show() {
    if (!pending.value) return
    pending.value = false
    if (!canShow()) return
    messageVisible.value = true
    save({ shownAt: Date.now(), loads: 0 })
  }

  function recordLoad() {
    if (!available.value) return
    save({ loads: memory.value.loads + 1 })
    if (memory.value.loads >= LOADS_BEFORE_MESSAGE) request()
  }

  function refuse() {
    messageVisible.value = false
    save({ refusedAt: Date.now() })
  }

  async function install() {
    messageVisible.value = false
    pending.value = false
    const event = promptEvent.value
    if (!event) {
      instructionsOpen.value = true
      return
    }
    // Chaque événement ne permet qu'un seul appel à prompt().
    promptEvent.value = null
    try {
      await event.prompt()
      await event.userChoice
    } catch (cause) {
      console.error('Impossible d’ouvrir la demande d’installation.', cause)
      instructionsOpen.value = true
    }
  }

  function capturePrompt(event: Event) {
    // Sur ordinateur, le navigateur garde sa propre proposition.
    if (platform === 'desktop') return
    event.preventDefault()
    promptEvent.value = event as BeforeInstallPromptEvent
    // Chromium ne le réémet que si l'application n'est pas, ou plus, installée.
    save({ installed: false })
  }

  function markInstalled() {
    promptEvent.value = null
    pending.value = false
    messageVisible.value = false
    instructionsOpen.value = false
    save({ installed: true })
  }

  window.addEventListener('beforeinstallprompt', capturePrompt)
  window.addEventListener('appinstalled', markInstalled)
  onScopeDispose(() => {
    window.removeEventListener('beforeinstallprompt', capturePrompt)
    window.removeEventListener('appinstalled', markInstalled)
  })

  return {
    platform, standalone, available, pending, messageVisible, instructionsOpen,
    request, show, recordLoad, refuse, install,
  }
})
