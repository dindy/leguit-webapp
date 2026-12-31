export const whenShortcuts = ['À venir', 'Aujourd’hui', 'Demain', 'Ce week-end'] as const
export type WhenShortcut = typeof whenShortcuts[number]

export interface WhenRange {
  beginsOn: string
  before: string | null
}

export function getWhenRange(shortcut: WhenShortcut, now = new Date()): WhenRange {
  if (shortcut === 'À venir') return { beginsOn: now.toISOString(), before: null }

  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let days = 1
  if (shortcut === 'Demain') start.setDate(start.getDate() + 1)
  if (shortcut === 'Ce week-end') {
    start.setDate(start.getDate() + (start.getDay() === 0 ? -1 : 6 - start.getDay()))
    days = 2
  }
  const end = new Date(start)
  end.setDate(end.getDate() + days)
  return { beginsOn: start.toISOString(), before: end.toISOString() }
}
