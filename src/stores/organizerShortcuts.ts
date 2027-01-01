import { defineStore } from 'pinia'
import type { Organizer } from '../services/mobilizon'
import { persistedShortcuts } from './persistedShortcuts'

function isOrganizer(value: unknown): value is Organizer {
  if (typeof value !== 'object' || value === null) return false
  const { id, name, avatarUrl } = value as Record<string, unknown>
  return typeof id === 'string' && typeof name === 'string' && (avatarUrl === null || typeof avatarUrl === 'string')
}

export const useOrganizerShortcutsStore = defineStore('organizerShortcuts', () =>
  persistedShortcuts('leguit:organizer-shortcuts', 'organisateur', isOrganizer, (organizer) => organizer.id))
