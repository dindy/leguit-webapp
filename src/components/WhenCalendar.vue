<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useEventsStore } from '../stores/events'
import { useWhenShortcutsStore } from '../stores/whenShortcuts'
import { getWhenRange, toDayKey } from '../utils/when'

// La date est renouvelée à chaque ouverture du formulaire.
const props = defineProps<{ today: Date }>()
const eventsStore = useEventsStore()
const shortcutsStore = useWhenShortcutsStore()
// Début en attente d'une date de fin ; oublié à la réouverture du formulaire.
const rangeStart = ref<string | null>(null)

const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const todayKey = computed(() => toDayKey(props.today))

const months = computed(() => {
  const year = props.today.getFullYear()
  const month = props.today.getMonth()
  const currentMonday = props.today.getDate() - (props.today.getDay() + 6) % 7

  return [0, 1, 2].map((offset) => {
    const first = new Date(year, month + offset, 1)
    const firstDay = offset === 0 ? Math.max(1, currentMonday) : 1
    const lastDay = new Date(year, month + offset + 1, 0).getDate()
    const label = monthName.format(first)

    return {
      label: label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1),
      column: (new Date(year, month + offset, firstDay).getDay() + 6) % 7 + 1,
      days: Array.from({ length: lastDay - firstDay + 1 }, (_, index) => {
        const date = new Date(year, month + offset, firstDay + index)
        return { key: toDayKey(date), number: date.getDate(), label: fullDate.format(date) }
      }),
    }
  })
})

// « À venir » n'a pas de fin : aucune période n'est alors mise en évidence.
const selected = computed(() => {
  const { beginsOn, before } = getWhenRange(eventsStore.selectedWhen, props.today)
  if (!before) return null
  const end = new Date(before)
  end.setDate(end.getDate() - 1)
  return { from: toDayKey(new Date(beginsOn)), to: toDayKey(end) }
})

const hoveredDay = ref<string | null>(null)

// Aperçu de la période entre le premier et le second clic.
const preview = computed(() => {
  const from = rangeStart.value
  const to = hoveredDay.value
  return from && to && to > from ? { from, to } : null
})

const highlighted = computed(() => preview.value ?? selected.value)

function isWithin(range: { from: string, to: string } | null, key: string) {
  return range !== null && key >= range.from && key <= range.to
}

function selectDay(key: string) {
  const start = rangeStart.value
  if (key === start) return
  const endsRange = start !== null && key > start
  rangeStart.value = endsRange ? null : key
  const days = endsRange ? { from: start, to: key } : { from: key, to: null }
  shortcutsStore.record(days, props.today)
  eventsStore.selectWhen(days)
}

watch(() => props.today, () => { rangeStart.value = null })
watch(() => eventsStore.selectedWhen, (selection) => {
  // Un raccourci choisi entre les deux clics abandonne la période en cours.
  if (typeof selection === 'string' || selection.from !== rangeStart.value || selection.to !== null) {
    rangeStart.value = null
  }
})
</script>

<template>
  <div class="calendar" role="group" aria-label="Calendrier" @pointerleave="hoveredDay = null">
    <div class="calendar__grid calendar__weekdays" aria-hidden="true">
      <span v-for="(weekday, index) in ['L', 'M', 'M', 'J', 'V', 'S', 'D']" :key="index">{{ weekday }}</span>
    </div>
    <section v-for="month in months" :key="month.label" :aria-label="month.label">
      <h3 class="calendar__month">{{ month.label }}</h3>
      <div class="calendar__grid">
        <button
          v-for="(day, index) in month.days"
          :key="day.key"
          class="calendar__day"
          :class="{
            'calendar__day--today': day.key === todayKey,
            'calendar__day--selected': isWithin(highlighted, day.key),
            'calendar__day--preview': isWithin(preview, day.key) && day.key !== preview?.from,
            'calendar__day--start': day.key === highlighted?.from,
            'calendar__day--end': day.key === highlighted?.to,
          }"
          :style="index === 0 ? { gridColumnStart: month.column } : undefined"
          type="button"
          :data-day="day.key"
          :disabled="day.key < todayKey"
          :aria-label="day.label"
          :aria-current="day.key === todayKey ? 'date' : undefined"
          :aria-pressed="isWithin(selected, day.key)"
          @click="selectDay(day.key)"
          @pointerenter="hoveredDay = day.key"
          @focus="hoveredDay = day.key"
        >
          {{ day.number }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.calendar {
  // Ombre opaque : les cellules voisines d'une période ne cumulent pas leurs transparences.
  --calendar-shadow: color-mix(in srgb, var(--color-dark) 25%, var(--color-surface-clear));

  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding: $space-4;
  border: 1px solid var(--color-dark);
  border-radius: 0.9375rem;
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
  font-size: 0.75rem;
  line-height: normal;
}

.calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.calendar__weekdays {
  color: var(--color-text-clear);
  text-align: center;
}

.calendar__month {
  margin: 0;
  padding: $space-2;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.1875rem;
}

.calendar__day {
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 90px;
  background: transparent;
  color: var(--color-dark);
}

.calendar__day:disabled {
  color: var(--color-dark-clear);
  cursor: default;
}

.calendar__day--today {
  background: var(--color-clear);
  font-weight: 800;
}

@media (hover: hover) {
  .calendar__day:hover:not(:disabled, .calendar__day--selected) {
    background: var(--color-surface-clear);
    box-shadow: 2px 2px 0 #9e9e9e;
  }
}

.calendar__day--selected {
  border-radius: 0;
  background: var(--color-dark);
  box-shadow: 4px 4px 0 var(--calendar-shadow);
  color: var(--color-surface-clear);
  font-weight: 600;
}

.calendar__day--preview {
  background: var(--color-text-clear);
}

.calendar__day--selected:disabled {
  color: var(--color-surface-clear);
}

.calendar__day--start {
  border-top-left-radius: 90px;
  border-bottom-left-radius: 90px;
}

.calendar__day--end {
  border-top-right-radius: 90px;
  border-bottom-right-radius: 90px;
}

.calendar__day:focus-visible {
  position: relative;
  outline: 2px solid var(--color-dark);
  outline-offset: 2px;
}
</style>
