import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-700.css'
import App from './App.vue'
import './styles/main.scss'

createApp(App).use(createPinia()).mount('#app')
