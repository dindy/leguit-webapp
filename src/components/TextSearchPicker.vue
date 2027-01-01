<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import SearchField from './SearchField.vue'

const props = defineProps<{ active: boolean; value: string }>()
const emit = defineEmits<{
  'update:value': [value: string]
  save: [value: string]
}>()
let timer: ReturnType<typeof setTimeout> | undefined

function save() {
  clearTimeout(timer)
  emit('save', props.value.trim())
}

function update(value: string) {
  emit('update:value', value)
  clearTimeout(timer)
  if (!value.trim()) {
    emit('save', '')
    return
  }
  // Évite de conserver chaque lettre pendant la saisie tout en appliquant le filtre immédiatement.
  timer = setTimeout(save, 500)
}

watch(() => props.active, (active) => {
  if (!active) save()
})

onBeforeUnmount(save)
</script>

<template>
  <div class="text-search-picker">
    <SearchField
      id="event-search"
      :model-value="value"
      label="Rechercher dans les événements"
      placeholder="Mots-clés"
      boxed
      @update:model-value="update"
      @blur="save"
      @keydown.enter="save"
    />
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.text-search-picker {
  margin-top: $space-6;
}
</style>
