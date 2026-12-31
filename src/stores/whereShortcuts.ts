import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { City } from '../utils/where'

const STORAGE_KEY = 'leguit:where-shortcuts'

function isCity(value: unknown): value is City {
  if (typeof value !== 'object' || value === null) return false
  const { name, location } = value as Record<string, unknown>
  return typeof name === 'string' && typeof location === 'string'
}

function readShortcuts(): City[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(parsed) || !parsed.every(isCity)) throw new Error('Raccourcis de lieu invalides.')
    return parsed
  } catch (error) {
    console.error('Impossible de lire les raccourcis de lieu.', error)
    return []
  }
}

export const useWhereShortcutsStore = defineStore('whereShortcuts', () => {
  const shortcuts = ref<City[]>(readShortcuts())

  function save(updated: City[]) {
    shortcuts.value = updated
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch (error) {
      console.error('Impossible d’enregistrer les raccourcis de lieu.', error)
    }
  }

  function add(city: City) {
    if (!shortcuts.value.some(({ location }) => location === city.location)) save([...shortcuts.value, city])
  }

  function remove(city: City) {
    save(shortcuts.value.filter(({ location }) => location !== city.location))
  }

  return { shortcuts, add, remove }
})
