# Instructions du projet Appli du Guit

## Vue d'ensemble

- Appli du Guit est une application web Vue.js permettant de rechercher, filtrer et consulter des événements issus d'une instance Mobilizon.
- Utilise TypeScript, Vue.js, Pinia pour le state management centralisé, SASS pour les styles et des composants Vue réutilisables.
- L'application est une PWA hors ligne. Conserve les événements chargés en cache et supprime ceux dont la date de fin (ou la date de début à défaut) est dépassée de plus d'une semaine, ainsi que les données lorsque le cache est plein.
- Les données publiques sont récupérées depuis l'API GraphQL de l'instance Mobilizon configurée dans l'application. Ne pas supposer d'authentification pour les données publiques.
- Les services externes principaux sont Mobilizon pour les événements, catégories et organisateurs, OpenStreetMap pour la cartographie, Matomo pour les statistiques, et l'API de géocodage de la Géoplateforme (data.geopf.fr, successeur d'adresse.data.gouv.fr) pour le géocodage des villes.

## Contraintes techniques

- Respecte les conventions existantes du dépôt et privilégie les composants réutilisables.
- Lors de chaque création ou modification de code, ajoute ou actualise des commentaires concis en français pour comprendre rapidement le rôle du code et expliquer les passages complexes. Évite de commenter chaque ligne ou de répéter l'évidence, et supprime les commentaires devenus inexacts.
- Utilise TypeScript avec un typage explicite et évite les types `any` inutiles.
- Utilise Pinia pour l'état partagé et réactif; garde les données locales dans les composants uniquement si elles ne sont pas partagées.
- Utilise Vue.js et SASS. N'ajoute pas Bootstrap, Tailwind ou autre framework CSS externe.
- Adopte une approche mobile first : définis d'abord les styles pour les petits écrans, puis les adaptations pour les écrans plus larges avec des media queries `min-width`. Centralise les seuils responsive dans `src/styles/_variables.scss`.
- Intègre les écrans à partir des maquettes Figma fournies dans le README, sans déformation ni rognage des illustrations.
- Sur les écrans larges à plusieurs colonnes, utilise une présentation masonry en CSS tout en conservant l'ordre chronologique des événements.
- Implémente les tests automatisés adaptés aux changements apportés et vérifie les comportements principaux avant de finaliser.

## Interface et accessibilité

- Présente les covers sans les déformer ou les rogner.
- Trie par défaut les événements par date croissante à partir de maintenant, puis par proximité géographique lorsque les données sont disponibles.
- Affiche les notifications et erreurs sous forme de toasters clairs et concis.
- Garantit la navigation au clavier et la compatibilité avec les lecteurs d'écran pour tous les éléments interactifs, notamment les formulaires.
- Fournit des états lisibles pour les éléments sélectionnés, désactivés, chargés, vides et en erreur.
- Sur mobile, optimise les écrans de recherche et utilise une page dédiée lorsque cela facilite la saisie et la consultation des résultats.

## Écrans

### Accueil

- Affiche les événements en colonne avec un infinite scroll.
- Fournit un aperçu rapide contenant lorsqu'ils sont disponibles: cover, organisateur, date, titre, catégorie, tags et adresse.
- N'accède pas au détail pour obtenir les informations que l'aperçu peut afficher directement.

### Détail d'événement

- Affiche les informations disponibles: cover, organisateur, date, titre, catégorie, tags, description, adresse, position cartographique, liens Google Maps, feuille des prix, billetterie, page de l'événement, page Mobilizon de l'événement et du groupe.
- Fournit un bouton Favoris permettant d'ajouter ou retirer l'événement.
- Lorsqu'un événement est retiré des favoris, laisse-le affiché jusqu'au prochain affichage de l'écran afin de permettre une annulation éventuelle.

### Mes favoris

- Affiche les événements favoris avec la même présentation rapide que l'accueil.
- Permet d'accéder au détail de chaque événement.

### Sélection du Guit

- Affiche les événements du groupe Le Guit culturel, dont l'identifiant Mobilizon doit venir de la configuration de l'application.
- Utilise uniquement le filtre « Quand ? » sur cet écran.

## Filtres

Applique les filtres « Quand ? » et « Où ? » à chaque modification, en annulant la requête en cours. Applique le filtre « Quoi ? » à la fermeture de son écran : ne modifie pas les résultats tant que l'écran n'est pas fermé, sauf pour l'état visuel temporaire demandé par l'utilisateur.

### Quand ?

- Permet de choisir une date de début et éventuellement une date de fin dans un calendrier.
- Avec seulement une date de début, filtre les événements commençant exactement ce jour.
- Avec une date de fin, inclut les événements dont la date de début est comprise dans l'intervalle.
- Propose les raccourcis par défaut « À venir », « Aujourd'hui », « Demain » et « Ce week-end » (du vendredi au dimanche).
- Sélectionne « À venir » par défaut.
- Conserve les raccourcis personnalisés après les raccourcis par défaut, dans l'ordre chronologique d'ajout.
- Synchronise toujours le raccourci sélectionné avec les dates du calendrier.
- Met en évidence le raccourci actuellement actif.
- Permet la suppression individuelle des raccourcis personnalisés.
- Un raccourci personnalisé n'est créé que s'il ne correspond pas à un raccourci existant.
- Pendant une ouverture de l'écran « Quand ? », utilise au plus un raccourci personnalisé courant modifié lorsque les dates changent. À la prochaine ouverture, un nouveau raccourci courant peut être créé.
- Supprime à l'ouverture les raccourcis personnalisés antérieurs à la date actuelle.

### Où ?

- Propose les raccourcis par défaut « Partout » et « À proximité ».
- Sélectionne « Partout » par défaut.
- « À proximité » déclenche la géolocalisation de l'utilisateur.
- Permet des raccourcis personnalisés de localisation; ceux-ci sont uniques et supprimables individuellement.
- Désactive le slider de distance pour « Partout » et place le curseur au maximum.
- Autorise les recherches de villes uniquement dans les résultats, même si la saisie décrit un autre type de lieu.
- Ajoute une ville sélectionnée aux raccourcis personnalisés si elle n'y existe pas déjà.
- Sur mobile, ouvre une page de recherche dédiée lors de la sélection du champ.
- Applique le filtre à chaque modification (au relâchement pour le slider).

### Quoi ?

- Permet de filtrer simultanément par catégories, organisateurs et texte.
- Propose les raccourcis par défaut « Toutes les catégories » et « Tous les organisateurs ».
- Plusieurs catégories ou organisateurs peuvent être sélectionnés simultanément.
- Sélectionner une catégorie désélectionne « Toutes les catégories »; inversement, sélectionner le raccourci par défaut désélectionne les catégories.
- Applique la même règle entre les organisateurs et « Tous les organisateurs ».
- Permet les raccourcis personnalisés uniques pour les catégories, les organisateurs et les recherches textuelles; ils sont supprimables individuellement.
- L'onglet Catégories utilise une recherche synchrone sur les catégories Mobilizon.
- L'onglet Organisateurs utilise une recherche asynchrone sur les organisateurs Mobilizon.
- L'onglet Recherche filtre les événements selon les mots-clés présents dans le titre ou la description.
- Applique le filtre à la fermeture de l'écran.

## Services et données

- Utilise l'URL de l'instance Mobilizon définie dans la configuration de l'application; ne modifie pas cette URL en dur dans les composants.
- Utilise les identifiants Mobilizon du groupe Le Guit depuis la configuration.
- Utilise l'API de géocodage de la Géoplateforme (`https://data.geopf.fr/geocodage`) pour les recherches de villes (limitées aux départements 24, 32, 33, 40, 47 et 64) et les données disponibles pour les résultats.
- Utilise OpenStreetMap pour les cartes.
- Conserve les choix utilisateur et les raccourcis selon les règles ci-dessus sans dupliquer les entrées équivalentes.
- Gère explicitement les données absentes, les erreurs réseau et les états de chargement.