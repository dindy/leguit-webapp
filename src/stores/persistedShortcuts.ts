import { ref, type Ref } from 'vue'

// Liste de raccourcis personnalisés conservée dans le navigateur, sans doublon.
export function persistedShortcuts<T>(
  storageKey: string,
  kind: string,
  isValid: (value: unknown) => value is T,
  keyOf: (item: T) => string,
) {
  function read(): T[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
      if (!Array.isArray(parsed) || !parsed.every(isValid)) throw new Error(`Raccourcis de ${kind} invalides.`)
      return parsed
    } catch (error) {
      console.error(`Impossible de lire les raccourcis de ${kind}.`, error)
      return []
    }
  }

  const shortcuts = ref(read()) as Ref<T[]>

  function save(updated: T[]) {
    shortcuts.value = updated
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated))
    } catch (error) {
      console.error(`Impossible d’enregistrer les raccourcis de ${kind}.`, error)
    }
  }

  function add(item: T) {
    if (!shortcuts.value.some((other) => keyOf(other) === keyOf(item))) save([...shortcuts.value, item])
  }

  function remove(item: T) {
    save(shortcuts.value.filter((other) => keyOf(other) !== keyOf(item)))
  }

  return { shortcuts, add, remove }
}
