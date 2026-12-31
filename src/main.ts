import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fontsource/inter/latin-300.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-800.css'
import App from './App.vue'
import router from './router'
import './styles/main.scss'

// Initialise l'application avec son état partagé et sa navigation.
createApp(App).use(createPinia()).use(router).mount('#app')
