import { onScopeDispose, watch } from 'vue'
import { fetchEventDetails } from '../services/mobilizon'
import { useFavoritesStore } from '../stores/favorites'
import type { InstallPlatform } from './platform'

// iOS sépare le stockage de l'application installée, mais y copie les cookies à l'installation.
const COOKIE = 'leguit_favorites'
// Un cookie est limité à environ 4 Ko, soit une centaine d'UUID.
export const MAX_TRANSFERRED = 100
const MAX_AGE = 7 * 24 * 60 * 60

function writeCookie(uuids: string[]) {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  const age = uuids.length ? MAX_AGE : 0
  document.cookie = `${COOKIE}=${uuids.join('.')}; Max-Age=${age}; Path=${import.meta.env.BASE_URL}; SameSite=Lax${secure}`
}

function readCookie() {
  const entry = document.cookie.split('; ').find((cookie) => cookie.startsWith(`${COOKIE}=`))
  return entry ? entry.slice(COOKIE.length + 1).split('.').filter(Boolean) : []
}

export function useFavoritesTransfer(platform: InstallPlatform, standalone: boolean) {
  if (!platform.startsWith('ios-')) return
  const favorites = useFavoritesStore()

  if (!standalone) {
    // Dans le navigateur, le cookie suit les favoris, les prochains événements en priorité.
    watch(() => favorites.events, (events) => {
      if (!favorites.loaded) return
      const today = new Date().toISOString()
      const upcoming = (date: string | null) => date !== null && date >= today
      const sorted = [...events].sort((a, b) => Number(upcoming(b.beginsOn)) - Number(upcoming(a.beginsOn))
        || (a.beginsOn ?? '').localeCompare(b.beginsOn ?? ''))
      writeCookie(sorted.slice(0, MAX_TRANSFERRED).map((event) => event.uuid))
    }, { immediate: true })
    return
  }

  let importing = false
  async function importFavorites() {
    const uuids = readCookie()
    if (importing || !uuids.length) return
    importing = true
    const remaining: string[] = []
    for (const uuid of uuids) {
      if (favorites.isFavorite(uuid)) continue
      try {
        const details = await fetchEventDetails(uuid)
        if (details && !favorites.importFavorite(details)) remaining.push(uuid)
      } catch (cause) {
        console.error('Impossible de transférer un favori.', cause)
        remaining.push(uuid)
      }
    }
    // Seuls les échecs sont conservés : un favori retiré ensuite ne réapparaît pas.
    writeCookie(remaining)
    importing = false
  }

  void importFavorites()
  window.addEventListener('online', importFavorites)
  onScopeDispose(() => window.removeEventListener('online', importFavorites))
}
