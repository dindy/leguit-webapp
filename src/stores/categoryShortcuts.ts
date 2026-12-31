import { defineStore } from 'pinia'
import type { Category } from '../services/mobilizon'
import { persistedShortcuts } from './persistedShortcuts'

function isCategory(value: unknown): value is Category {
  if (typeof value !== 'object' || value === null) return false
  const { id, name } = value as Record<string, unknown>
  return typeof id === 'string' && typeof name === 'string'
}

export const useCategoryShortcutsStore = defineStore('categoryShortcuts', () =>
  persistedShortcuts('leguit:category-shortcuts', 'catégorie', isCategory, (category) => category.id))
