import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import FavoritesView from '../views/FavoritesView.vue'
import RecommendationsView from '../views/RecommendationsView.vue'
import EventDetailsView from '../views/EventDetailsView.vue'
import NotFoundView from '../views/NotFoundView.vue'

// Les routes nommées servent aux liens de navigation ; la dernière intercepte les URL inconnues.
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/favoris', name: 'favorites', component: FavoritesView },
  { path: '/selection', name: 'recommendations', component: RecommendationsView },
  // La fiche est embarquée au chargement initial pour rester accessible hors connexion.
  { path: '/evenements/:uuid', name: 'event-details', component: EventDetailsView },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView },
]

export default createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: (_to, _from, savedPosition) => savedPosition ?? { top: 0 },
})
