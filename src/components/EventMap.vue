<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { icon, map, marker, tileLayer, type Map as LeafletMap } from 'leaflet'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerRetinaIcon from 'leaflet/dist/images/marker-icon-2x.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import 'leaflet/dist/leaflet.css'

const props = defineProps<{
  latitude: number
  longitude: number
  label: string
}>()
const container = ref<HTMLDivElement | null>(null)
const tileError = ref(false)
let eventMap: LeafletMap | undefined

// La carte est recréée pour chaque lieu et libérée lorsque le détail disparaît.
onMounted(() => {
  if (!container.value) return
  const position: [number, number] = [props.latitude, props.longitude]
  eventMap = map(container.value, {
    zoomControl: false,
    dragging: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false,
    touchZoom: false,
  }).setView(position, 14)
  const tiles = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  })
  tiles.on('tileerror', () => {
    if (!tileError.value) console.error('Impossible de charger la carte OpenStreetMap.')
    tileError.value = true
  })
  tiles.addTo(eventMap)
  marker(position, {
    alt: props.label,
    interactive: false,
    keyboard: false,
    icon: icon({
      iconUrl: markerIcon,
      iconRetinaUrl: markerRetinaIcon,
      shadowUrl: markerShadow,
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      shadowSize: [41, 41],
    }),
  }).addTo(eventMap)
})

onBeforeUnmount(() => eventMap?.remove())
</script>

<template>
  <div class="event-map">
    <div ref="container" class="event-map__tiles" role="region" :aria-label="`Carte : ${label}`"></div>
    <p v-if="tileError" role="status">La carte est partiellement ou totalement indisponible.</p>
  </div>
</template>

<style scoped lang="scss">
.event-map {
  width: 100%;
}

.event-map__tiles {
  width: 100%;
  aspect-ratio: 738 / 287;
  min-height: 8.375rem;
  border-radius: 0.9375rem;
  z-index: 0;
}

.event-map p {
  margin-bottom: 0;
}
</style>
