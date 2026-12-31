export const whenShortcuts = ['À venir', 'Aujourd’hui', 'Demain', 'Ce week-end'] as const
export type WhenShortcut = typeof whenShortcuts[number]

export interface WhenRange {
  beginsOn: string
  before: string | null
}

// Jours locaux au format AAAA-MM-JJ, comparables comme des chaînes.
export interface WhenDays {
  from: string
  to: string | null
}

export type WhenSelection = WhenShortcut | WhenDays

export function toDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`
}

export function fromDayKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function getWhenRange(selection: WhenSelection, now = new Date()): WhenRange {
  if (selection === 'À venir') return { beginsOn: now.toISOString(), before: null }

  if (typeof selection !== 'string') {
    const end = fromDayKey(selection.to ?? selection.from)
    end.setDate(end.getDate() + 1)
    return { beginsOn: fromDayKey(selection.from).toISOString(), before: end.toISOString() }
  }

  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let days = 1
  if (selection === 'Demain') start.setDate(start.getDate() + 1)
  if (selection === 'Ce week-end') {
    // Du vendredi au dimanche, en cours ou à venir.
    start.setDate(start.getDate() + (start.getDay() === 0 ? -2 : 5 - start.getDay()))
    days = 3
  }
  const end = new Date(start)
  end.setDate(end.getDate() + days)
  return { beginsOn: start.toISOString(), before: end.toISOString() }
}

// Une période choisie au calendrier peut correspondre à un raccourci par défaut.
export function matchShortcut(selection: WhenSelection, now = new Date()): WhenShortcut | null {
  if (typeof selection === 'string') return selection
  const range = getWhenRange(selection, now)
  return whenShortcuts.find((shortcut) => {
    const candidate = getWhenRange(shortcut, now)
    return candidate.before === range.before && candidate.beginsOn === range.beginsOn
  }) ?? null
}

const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const singleDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })

export function getDaysLabel({ from, to }: WhenDays): string {
  if (to && to !== from) return `${shortDate.format(fromDayKey(from))} – ${shortDate.format(fromDayKey(to))}`
  const label = singleDate.format(fromDayKey(from))
  return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1)
}

export function getWhenLabel(selection: WhenSelection, now = new Date()): string {
  return matchShortcut(selection, now) ?? getDaysLabel(selection as WhenDays)
}
