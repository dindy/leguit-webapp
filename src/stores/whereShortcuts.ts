import { defineStore } from 'pinia'
import type { City } from '../utils/where'
import { persistedShortcuts } from './persistedShortcuts'

function isCity(value: unknown): value is City {
  if (typeof value !== 'object' || value === null) return false
  const { name, location } = value as Record<string, unknown>
  return typeof name === 'string' && typeof location === 'string'
}

export const useWhereShortcutsStore = defineStore('whereShortcuts', () =>
  persistedShortcuts('leguit:where-shortcuts', 'lieu', isCity, (city) => city.location))
