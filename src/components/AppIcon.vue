<script setup lang="ts">
import { computed } from 'vue'
import arrowLeft from '../assets/icons/arrow-left.svg?raw'
import appbarExternal from '../assets/icons/appbar-external.svg?raw'
import appbarHome from '../assets/icons/appbar-home.svg?raw'
import appbarInstall from '../assets/icons/appbar-install.svg?raw'
import calendar from '../assets/icons/calendar.svg?raw'
import caretBottom from '../assets/icons/caret-bottom.svg?raw'
import cross from '../assets/icons/cross.svg?raw'
import external from '../assets/icons/external.svg?raw'
import heart from '../assets/icons/heart.svg?raw'
import home from '../assets/icons/home.svg?raw'
import marker from '../assets/icons/marker.svg?raw'
import menu from '../assets/icons/menu.svg?raw'
import search from '../assets/icons/search.svg?raw'
import spinner from '../assets/icons/spinner.svg?raw'
import star from '../assets/icons/star.svg?raw'

const icons = {
  arrowLeft,
  appbarExternal,
  appbarHome,
  appbarInstall,
  calendar,
  caretBottom,
  cross,
  external,
  heart,
  home,
  marker,
  menu,
  search,
  spinner,
  star,
}

const props = defineProps<{ name: keyof typeof icons }>()
// Les SVG embarqués restent proportionnés ; retirer leurs identifiants évite les collisions.
const svg = computed(() => icons[props.name]
  .replace('preserveAspectRatio="none"', 'preserveAspectRatio="xMidYMid meet"')
  .replace(/\s+id="[^"]*"/g, ''))
</script>

<template>
  <span class="app-icon" aria-hidden="true" v-html="svg"></span>
</template>

<style scoped lang="scss">
.app-icon {
  display: inline-flex;
  flex: none;
  width: 1rem;
  height: 1rem;
  padding: 0.5px;
}

.app-icon :deep(svg) {
  width: 100%;
  height: 100%;
}

.app-icon :deep(path) {
  // Garde une épaisseur de trait constante malgré la mise à l'échelle des SVG.
  stroke-width: 1.5px;
  vector-effect: non-scaling-stroke;
}
</style>
