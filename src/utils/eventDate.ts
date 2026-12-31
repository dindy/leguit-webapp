import type { EventDetails, EventPreview } from '../services/mobilizon'

// Conserve le fuseau de l'organisateur et signale les fuseaux inconnus.
function timeZoneFor(event: EventPreview): string | undefined {
  const timeZone = event.timezone ?? undefined
  if (timeZone) {
    try {
      new Intl.DateTimeFormat('fr-FR', { timeZone })
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      console.warn('Fuseau horaire d’événement invalide :', timeZone)
      return undefined
    }
  }
  return timeZone
}

function timeLabel(date: Date, timeZone: string | undefined): string {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone,
  }).formatToParts(date)
  const hour = parts.find((part) => part.type === 'hour')?.value
  const minute = parts.find((part) => part.type === 'minute')?.value
  return `${hour}h${minute === '00' ? '' : minute}`
}

export function formatEventPreviewDate(event: EventPreview): string | null {
  if (!event.beginsOn) return null
  const date = new Date(event.beginsOn)
  if (Number.isNaN(date.getTime())) {
    console.warn('Date d’événement invalide :', event.beginsOn)
    return null
  }
  const timeZone = timeZoneFor(event)
  const day = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone,
  }).format(date).replaceAll('.', '').toLocaleUpperCase('fr-FR')
  return event.showStartTime ? `${day} · ${timeLabel(date, timeZone)}` : day
}

// Les heures masquées par l'organisateur ne sont jamais affichées dans la période.
export function formatEventDetailsDate(event: EventDetails): string | null {
  if (!event.beginsOn) return null
  const start = new Date(event.beginsOn)
  const end = event.endsOn ? new Date(event.endsOn) : null
  if (Number.isNaN(start.getTime()) || (end && Number.isNaN(end.getTime()))) {
    console.warn('Période d’événement invalide.')
    return null
  }
  const timeZone = timeZoneFor(event)
  const dayFormatter = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone,
  })
  const yearFormatter = new Intl.DateTimeFormat('fr-FR', { year: 'numeric', timeZone })
  const showYear = end !== null && yearFormatter.format(start) !== yearFormatter.format(end)
  const dateLabel = (date: Date) => `${dayFormatter.format(date)}${showYear ? ` ${yearFormatter.format(date)}` : ''}`
  const startLabel = `${dateLabel(start)}${event.showStartTime ? ` à ${timeLabel(start, timeZone)}` : ''}`
  if (!end || end.getTime() === start.getTime()) return startLabel
  const dayKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone })
  if (dayKey.format(start) === dayKey.format(end)) {
    if (event.showStartTime && event.showEndTime) {
      return `${dateLabel(start)} de ${timeLabel(start, timeZone)} à ${timeLabel(end, timeZone)}`
    }
    return event.showEndTime ? `${dateLabel(start)} jusqu’à ${timeLabel(end, timeZone)}` : startLabel
  }
  const endLabel = `${dateLabel(end)}${event.showEndTime ? ` à ${timeLabel(end, timeZone)}` : ''}`
  return `Du ${startLabel} au ${endLabel}`
}
