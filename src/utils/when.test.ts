import { describe, expect, it } from 'vitest'
import { getWhenRange } from './when'

describe('date shortcuts', () => {
  it('uses the current instant or complete local calendar days', () => {
    const now = new Date(2026, 11, 31, 16, 30)
    expect(getWhenRange('À venir', now)).toEqual({ beginsOn: now.toISOString(), before: null })
    expect(getWhenRange('Aujourd’hui', now)).toEqual({
      beginsOn: new Date(2026, 11, 31).toISOString(),
      before: new Date(2027, 0, 1).toISOString(),
    })
    expect(getWhenRange('Demain', now)).toEqual({
      beginsOn: new Date(2027, 0, 1).toISOString(),
      before: new Date(2027, 0, 2).toISOString(),
    })
  })

  it('selects Saturday and Sunday for weekdays and both days of the current weekend', () => {
    const expected = {
      beginsOn: new Date(2026, 2, 28).toISOString(),
      before: new Date(2026, 2, 30).toISOString(),
    }
    for (const day of [27, 28, 29]) {
      expect(getWhenRange('Ce week-end', new Date(2026, 2, day, 12))).toEqual(expected)
    }
    expect(getWhenRange('Ce week-end', new Date(2026, 2, 30, 12))).toEqual({
      beginsOn: new Date(2026, 3, 4).toISOString(),
      before: new Date(2026, 3, 6).toISOString(),
    })
  })

  it('uses local midnights across a daylight-saving transition', () => {
    const range = getWhenRange('Aujourd’hui', new Date(2026, 2, 29, 12))
    expect(range.beginsOn).toBe(new Date(2026, 2, 29).toISOString())
    expect(range.before).toBe(new Date(2026, 2, 30).toISOString())
  })
})
