import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fontsource/inter/latin-300.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-800.css'
import App from './App.vue'
import router from './router'
import { useInstallStore } from './stores/install'
import './styles/main.scss'

const pinia = createPinia()
// Écoute la demande d'installation avant le montage pour ne pas la manquer.
useInstallStore(pinia)

// Initialise l'application avec son état partagé et sa navigation.
createApp(App).use(pinia).use(router).mount('#app')
