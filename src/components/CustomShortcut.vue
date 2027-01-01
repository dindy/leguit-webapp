<script setup lang="ts">
import AppIcon from './AppIcon.vue'

defineProps<{ label: string; icon?: 'calendar' | 'marker'; image?: string | null; selected: boolean }>()
defineEmits<{ select: []; remove: [] }>()
</script>

<template>
  <span class="button button--select custom-shortcut" :class="{ 'button--selected': selected }">
    <button
      class="button__label custom-shortcut__select"
      type="button"
      :title="label"
      :aria-pressed="selected"
      @click="$emit('select')"
    >
      <AppIcon v-if="icon" :name="icon" />
      <img v-if="image" class="filter__avatar" :src="image" alt="">
      <span class="custom-shortcut__text">{{ label }}</span>
    </button>
    <button
      class="button__control custom-shortcut__remove"
      type="button"
      :aria-label="`Supprimer le raccourci ${label}`"
      @click="$emit('remove')"
    >
      <span class="button__circle"><AppIcon name="cross" /></span>
    </button>
  </span>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

// Les marges internes sont portées par les deux boutons pour agrandir leur zone d'appui.
.custom-shortcut {
  align-items: stretch;
  gap: 0;
  padding: 0;
  min-width: 0;
  max-width: 100%;
}

.custom-shortcut button {
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
}

.custom-shortcut button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -4px;
}

.custom-shortcut__select {
  min-width: 0;
  padding: 0 0 0 $space-2;
  text-align: left;
}

// Le libellé reste sur une ligne et se termine par des points de suspension s'il manque de place.
.custom-shortcut__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

// L'icône, l'avatar et l'action de suppression ne rétrécissent pas avec le libellé.
.custom-shortcut__select > :not(.custom-shortcut__text),
.custom-shortcut__remove {
  flex-shrink: 0;
}

.custom-shortcut__remove {
  padding: 0 $space-2 0 1.125rem;
}

.custom-shortcut .button__circle .app-icon {
  width: 0.5rem;
  height: 0.5rem;
  padding: 0;
}
</style>
