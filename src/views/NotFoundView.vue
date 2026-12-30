<!-- Les routes inconnues proposent un retour explicite vers l'accueil. -->
<template>
  <div>
    <h1 class="nested-page-title">Page introuvable</h1>
    <RouterLink :to="{ name: 'home' }">Retour à l’accueil</RouterLink>
  </div>
</template>
