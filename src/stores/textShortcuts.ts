import { defineStore } from 'pinia'
import { ref } from 'vue'

export const normalizeSearchTerm = (value: string) => value
  .normalize('NFKC')
  .trim()
  .replace(/\s+/g, ' ')
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .toLocaleLowerCase('fr-FR')

function isSearchTerm(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value === value.trim()
}

const STORAGE_KEY = 'leguit:text-shortcuts'

function readShortcuts(): string[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(parsed) || !parsed.every(isSearchTerm)) {
      throw new Error('Raccourcis de recherche invalides.')
    }
    return parsed
  } catch (error) {
    console.error('Impossible de lire les raccourcis de recherche.', error)
    return null
  }
}

export const useTextShortcutsStore = defineStore('textShortcuts', () => {
  const shortcuts = ref(readShortcuts() ?? [])
  // Le raccourci créé pendant l'ouverture courante est remplacé à chaque nouvelle saisie.
  let currentKey: string | null = null

  function save(updated: string[]) {
    shortcuts.value = updated
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch (error) {
      console.error('Impossible d’enregistrer les raccourcis de recherche.', error)
    }
  }

  function startSession() {
    currentKey = null
  }

  function record(term: string) {
    const value = term.trim().replace(/\s+/g, ' ')
    if (!value) {
      if (currentKey !== null) {
        save(shortcuts.value.filter((shortcut) => normalizeSearchTerm(shortcut) !== currentKey))
        currentKey = null
      }
      return
    }
    const key = normalizeSearchTerm(value)
    const index = shortcuts.value.findIndex((shortcut) => normalizeSearchTerm(shortcut) === currentKey)
    const updated = shortcuts.value.filter((_, position) => position !== index)
    if (updated.some((shortcut) => normalizeSearchTerm(shortcut) === key)) {
      currentKey = null
    } else {
      updated.splice(index < 0 ? updated.length : index, 0, value)
      currentKey = key
    }
    save(updated)
  }

  function remove(term: string) {
    const key = normalizeSearchTerm(term)
    if (key === currentKey) currentKey = null
    save(shortcuts.value.filter((shortcut) => normalizeSearchTerm(shortcut) !== key))
  }

  return { shortcuts, startSession, record, remove }
})
