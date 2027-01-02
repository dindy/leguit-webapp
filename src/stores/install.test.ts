import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOADS_BEFORE_MESSAGE, REFUSAL_DELAY, SHOW_DELAY, useInstallStore } from './install'

let pinia: Pinia

function createStore() {
  pinia = createPinia()
  setActivePinia(pinia)
  return useInstallStore()
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile Safari/537.36',
  )
})
afterEach(() => {
  disposePinia(pinia)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('install store', () => {
  it('attend 3 jours entre deux messages et 30 jours après un refus', () => {
    const store = createStore()
    const attempt = () => {
      store.request()
      store.show()
      return store.messageVisible
    }
    expect(attempt()).toBe(true)
    store.messageVisible = false
    vi.advanceTimersByTime(SHOW_DELAY - 1)
    expect(attempt()).toBe(false)
    vi.advanceTimersByTime(1)
    expect(attempt()).toBe(true)
    store.refuse()
    vi.advanceTimersByTime(REFUSAL_DELAY - 1)
    expect(attempt()).toBe(false)
    vi.advanceTimersByTime(1)
    expect(attempt()).toBe(true)
  })

  it('remet le compteur de chargements à zéro à l’affichage', () => {
    const store = createStore()
    for (let load = 1; load < LOADS_BEFORE_MESSAGE; load++) store.recordLoad()
    expect(store.pending).toBe(false)
    store.recordLoad()
    expect(store.pending).toBe(true)
    store.show()
    expect(JSON.parse(localStorage.getItem('leguit:install')!).loads).toBe(0)
  })

  it('utilise une seule fois la demande du navigateur, puis affiche les instructions', async () => {
    const store = createStore()
    const prompt = vi.fn().mockResolvedValue(undefined)
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt, userChoice: Promise.resolve({ outcome: 'dismissed' }),
    })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    await store.install()
    expect(store.instructionsOpen).toBe(false)
    await store.install()
    expect(prompt).toHaveBeenCalledOnce()
    expect(store.instructionsOpen).toBe(true)
    window.dispatchEvent(new Event('appinstalled'))
    expect(store.available).toBe(false)
  })
})
