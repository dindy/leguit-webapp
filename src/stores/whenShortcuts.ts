import { defineStore } from 'pinia'
import { ref } from 'vue'
import { matchShortcut, toDayKey, type WhenDays } from '../utils/when'

const STORAGE_KEY = 'leguit:when-shortcuts'
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/

export function getDaysKey({ from, to }: WhenDays) {
  return `${from}/${to ?? ''}`
}

function isDays(value: unknown): value is WhenDays {
  if (typeof value !== 'object' || value === null) return false
  const { from, to } = value as Record<string, unknown>
  return typeof from === 'string' && DAY_KEY.test(from)
    && (to === null || (typeof to === 'string' && DAY_KEY.test(to)))
}

function readShortcuts(): WhenDays[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(parsed) || !parsed.every(isDays)) throw new Error('Raccourcis de date invalides.')
    return parsed
  } catch (error) {
    console.error('Impossible de lire les raccourcis de date.', error)
    return null
  }
}

export const useWhenShortcutsStore = defineStore('whenShortcuts', () => {
  const shortcuts = ref<WhenDays[]>(readShortcuts() ?? [])
  // Raccourci créé pendant l'ouverture en cours du formulaire : les dates suivantes le remplacent.
  let currentKey: string | null = null

  function save(updated: WhenDays[]) {
    shortcuts.value = updated
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch (error) {
      console.error('Impossible d’enregistrer les raccourcis de date.', error)
    }
  }

  function startSession(today: Date) {
    currentKey = null
    const todayKey = toDayKey(today)
    const saved = readShortcuts() ?? shortcuts.value
    save(saved.filter(({ from, to }) => (to ?? from) >= todayKey))
  }

  function record(days: WhenDays, today: Date) {
    const key = getDaysKey(days)
    const index = shortcuts.value.findIndex((shortcut) => getDaysKey(shortcut) === currentKey)
    const updated = shortcuts.value.filter((_, position) => position !== index)
    if (matchShortcut(days, today) || updated.some((shortcut) => getDaysKey(shortcut) === key)) {
      currentKey = null
    } else {
      updated.splice(index < 0 ? updated.length : index, 0, days)
      currentKey = key
    }
    save(updated)
  }

  function remove(days: WhenDays) {
    const key = getDaysKey(days)
    if (key === currentKey) currentKey = null
    save(shortcuts.value.filter((shortcut) => getDaysKey(shortcut) !== key))
  }

  return { shortcuts, startSession, record, remove }
})
