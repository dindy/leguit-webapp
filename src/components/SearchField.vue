<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'

defineOptions({ inheritAttrs: false })
defineProps<{ id: string; label: string; placeholder: string; modelValue: string; loading?: boolean; boxed?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const input = ref<HTMLInputElement | null>(null)

function clear() {
  emit('update:modelValue', '')
  input.value?.focus()
}
</script>

<template>
  <div class="search-field" :class="{ 'search-field--boxed': boxed }">
    <label class="search-field__icon" :for="id">
      <AppIcon :name="loading ? 'spinner' : 'search'" :class="{ 'loading__spinner': loading }" />
      <span class="visually-hidden">{{ label }}</span>
    </label>
    <input
      v-bind="$attrs"
      :id="id"
      ref="input"
      :value="modelValue"
      type="text"
      :placeholder="placeholder"
      autocomplete="off"
      spellcheck="false"
      enterkeyhint="search"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    >
    <button v-if="modelValue" class="button__control search-field__clear" type="button" aria-label="Effacer la recherche" @click="clear">
      <span class="button__circle"><AppIcon name="cross" /></span>
    </button>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;
@use '../styles/typography' as text;

.search-field {
  display: flex;
  align-items: center;
  min-height: calc(#{$button-round-size} - 2px);
  padding-inline: $space-2;
}

.search-field--boxed {
  min-height: $button-round-size;
  border: 1px solid var(--color-dark);
  border-radius: 1rem;
  background: var(--color-surface-clear);
  box-shadow: var(--shadow-drop);
}

// Le curseur de saisie signale le focus, renforcé par l'ombre réduite des éléments actifs.
.search-field--boxed:has(input:focus-visible) {
  box-shadow: var(--shadow-drop-active);
}

.search-field__icon {
  display: inline-flex;
}

.search-field input {
  @include text.style(control-label);

  flex: 1;
  align-self: stretch;
  min-width: 0;
  padding: 0 $space-2;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--color-dark);
}

.search-field input::placeholder {
  color: var(--color-dark);
  font-weight: 300;
}

.search-field__clear {
  align-self: stretch;
  padding: 0 0 0 $space-2;
  border: 0;
  border-radius: 0.75rem;
  background: transparent;
}

.search-field__clear:focus-visible {
  outline: 2px solid var(--color-dark);
  outline-offset: -2px;
}

.search-field__clear .button__circle .app-icon {
  width: 0.5rem;
  height: 0.5rem;
  padding: 0;
}

.search-field__clear .app-icon :deep(path) {
  transition: stroke 200ms ease;
}
</style>
