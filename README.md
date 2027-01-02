# Appli du Guit

## Présentation

L'application du Guit est une application web qui permet aux utilisateurs de filtrer et de rechercher des événements en fonction de différents critères tels que le moment, le lieu et le type d'événement. Elle offre également des fonctionnalités pour gérer les favoris et accéder à une sélection d'événements.

## Sources des événements

Les événements sont issus d'une instance Mobilizon. L'application communique avec cette instance via son API GraphQL et ne nécessite pas dêtre authentifiée pour accéder aux données publiques.

L'URL de l'instance Mobilizon utilisée par l'application doit être configurée dans le fichier de configuration de l'application.

## Fonctionnalités principales

### Progressive Web App (PWA)

L'application est une Progressive Web App (PWA), ce qui signifie qu'elle peut être installée sur un appareil mobile et fonctionner hors ligne, offrant ainsi une expérience utilisateur fluide et réactive.

Les événements chargés par l'utilisateur restent en cache, permettant ainsi un accès rapide et une consultation hors ligne. Ils sont supprimés du cache lorsque la date de fin (ou à défaut la date de début) est passée de plus d'une semaine ou lorsque le cache est plein.

### Interface utilisateur

L'interface est conçue pour mettre en avant les illustrations (cover) des événements sans jamais les déformer ou les rogner. Sur les écrans larges où plus d'une colonne peuvent être affichées, une présentation en colonnes de type "masonry" sera utilisée avec la technique CSS présentée ici : https://tobiasahlin.com/blog/masonry-with-css/. Elle affiche jusqu'à quatre colonnes, avec des éléments de rupture masqués aux technologies d'assistance. De cette façon les événements seront présentés dans l'ordre chronologique tout en optimisant l'utilisation de l'espace disponible.

L'application veille à respecter les critères d'accessibilité, afin que tous les utilisateurs, y compris ceux ayant des besoins spécifiques, puissent naviguer et interagir avec l'interface de manière efficace et agréable. Si des formulaires utilisent des éléments interactifs, ceux-ci seront conçus pour être accessibles via le clavier et compatibles avec les lecteurs d'écran.

Les messages d'erreur et les notifications sont affichés de manière claire et concise pour informer l'utilisateur des actions réussies ou des problèmes rencontrés lors de l'utilisation de l'application via une interface de type toaster.

L'application sera intégrée en CSS sans utiliser de frameworks externes type Bootstrap ou Tailwind. Les éléments de l'interface seront reproduits à partir des maquettes Figma : https://www.figma.com/design/Cts3PLmPs0lBRwuH2kaOTb/Appli-du-Guit?node-id=0-1&t=Qa8in4NN3jczjiBL-1. Ces maquettes sont accessibles via le serveur MCP pour consultation et référence lors de l'intégration.

Les styles suivent une approche mobile first : les règles de base ciblent les petits écrans et les adaptations aux écrans plus larges utilisent des media queries `min-width`. Les seuils responsive sont centralisés dans `src/styles/_variables.scss`.

Les espacements utilisent l'échelle Sass `$space-*` de `src/styles/_variables.scss`, fondée sur un pas de `0.25rem` (4 px pour une taille racine de 16 px). Les dimensions et les textes utilisent des `rem` pour suivre la taille racine ; les valeurs particulières de la maquette restent précises lorsqu'elles ne suivent pas cette grille. Les traits, bordures et ajustements fins peuvent rester en pixels.

Sur desktop, un second clic sur le raccourci « Mes favoris » ou « Sélection du Guit » actif ramène à l'accueil.

### Ecrans de l'application

#### Ecran d'accueil 

L'écran d'accueil présente la liste des événements en colonne avec un infinite scroll.

Par défaut les événements sont triés :
* par date croissante à partir de la datetime actuelle
* par proximité géographique si la donnée est accessible

Des critères de filtrage supplémentaires peuvent être appliqués via les filtres de recherche (voir section dédiée).

Pour chaque événement, un aperçu rapide est disponible directement depuis l'écran d'accueil, permettant à l'utilisateur de visualiser les informations essentielles sans avoir à accéder à l'écran de détail (sous réserve que certaines informations puissent être absentes) :
* Cover
* Organisateur
* Date
* Titre
* Catégorie
* Tags
* Adresse

#### Ecran de détail d'événement

L'écran de détail d'événement présente toutes les informations relatives à un événement sélectionné (sous-réserve que certaines informations puissent être absentes) :
* Cover
* Organisateur
* Date
* Titre
* Catégorie
* Tags
* Description
* Adresse
* Position sur la map
* Lien Google Maps
* Lien feuille des prix
* Lien billetterie
* Lien de la page de l'événement
* Lien Mobilizon de l'événement
* Lien Mobilizon du groupe

Un bouton Favoris est disponible pour permettre à l'utilisateur d'ajouter ou de retirer un événement de ses favoris. Si un événement est retiré des favoris, il n'est retiré de l'écran qu'au prochain affichage de l'écran pour permettre à l'utilisateur de le replacer dans les favoris s'il l'a retiré par erreur.

#### Ecran Mes Favoris

L'écran Mes Favoris présente la liste des événements que l'utilisateur a ajoutés à ses favoris. Les événements sont affichés de manière similaire à l'écran d'accueil, avec un aperçu rapide des informations essentielles. L'utilisateur peut accéder aux détails d'un événement en cliquant dessus.

Les favoris et leurs aperçus sont stockés uniquement dans le navigateur, sans compte ni synchronisation entre appareils. Un favori retiré reste visible jusqu'à la prochaine ouverture de l'écran pour permettre son rétablissement.
Une notification confirme chaque ajout ou retrait pendant cinq secondes et propose un lien vers les favoris après un ajout, sauf sur l'écran des favoris.

#### Ecran Sélection du Guit

L'écran Sélection du Guit présente les événements du groupe Le Guit culturel de l'instance Mobilizon. L'identifiant du groupe Mobilizon est renseigné via un fichier de configuration de l'application.

Les événements sont affichés de manière similaire à l'écran d'accueil, avec un aperçu rapide des informations essentielles. L'utilisateur peut accéder aux détails d'un événement en cliquant dessus.

Cet écran permet à l'utilisateur de filtrer les événements avec le filtre "Quand ?", permettant de sélectionner des événements selon leur date ou période. Les autres filtres ne sont pas disponibles pour cet écran.

### Filtres de recherche

#### Filtres "Quand" ?

Ce filtre permet de sélectionner les événements en fonction de leur date en renseignant une date de début de filtre et optionnellement une date de fin de filtre grâce à un calendrier. 

Quand seulement une date de début de filtre est renseignée, l'application affiche tous les événements dont la date de début est égale à cette date. Quand une date de fin de filtre est également renseignée, l'application affiche tous les événements dont la date de début est comprise entre la date de début et la date de fin de filtre.

En haut de l'écran figure une liste de raccourcis avec des *raccourcis par défaut* et éventuellement des *raccourcis personnalisés*.

Les *raccourcis par défaut* permettent de sélectionner des périodes courantes :
* A venir
* Aujourd'hui
* Demain
* Ce week-end

Le raccourci "A venir" permet de sélectionner tous les événements dont la date de début est postérieure à la date actuelle. Il est sélectionné par défaut.

Les *raccourcis personnalisés* permettent de sélectionner des périodes précédemment choisies par l'utilisateur. Ces items peuvent être supprimés individuellement par l'utilisateur. 

La liste des raccourcis est affichée dans l'ordre suivant : d'abord les raccourcis par défaut, puis les raccourcis personnalisés dans l'ordre chronologique de leur ajout.

La liste des raccourcis doit toujours mettre en surbrillance le raccourci actuellement sélectionné, afin que l'utilisateur puisse facilement identifier la période active.

Le raccourci sélectionné et le calendrier doivent toujours être synchronisés, de sorte que la période affichée dans le calendrier corresponde à la période représentée par le raccourci sélectionné.

Un raccourci personnalisé n'est ajouté à la liste des raccourcis que si il ne correspond pas déjà à un raccourci personnalisé ou à un raccourci par défaut. Lorsque l'écran des Filtres "Où ?" est affiché et que l'utilisateur modifie les dates via le calendrier, un nouveau raccourci personnalisé est créé si nécessaire mais un seul raccourci (*raccourci personnalisé courant*) peut apparaître dans la liste. C'est ce même raccourci qui est modifié si l'utilisateur change à nouveau les dates. Si l'utilisateur ferme et revient sur l'écran, un nouveau raccourci personnalisé pourra être créé.

A chaque ouverture de l'écran des Filtres "Quand ?", les raccourcis antérieures à la date actuelle sont supprimés de la liste des raccourcis personnalisés.

#### Filtres "Où" ?

Ce filtre permet de sélectionner les événements en fonction de leur localisation. 

En haut de l'écran figure une liste de raccourcis avec des *raccourcis par défaut* et éventuellement des *raccourcis personnalisés*.

Les raccourcis *par défaut* sont :
* Partout
* À proximité

Le raccourci "Partout" permet de sélectionner tous les événements, quelle que soit leur localisation. Il est sélectionné par défaut.
Le raccourci "À proximité" permet de sélectionner tous les événements situés à proximité de l'utilisateur. Sa sélection déclenche la localisation de l'utilisateur afin de filtrer les événements en conséquence. 

Les *raccourcis personnalisés* permettent de sélectionner des localisations précédemment choisies par l'utilisateur. Ces items peuvent être supprimés individuellement par l'utilisateur. Ces raccourcis ne sont ajoutés à la liste des raccourcis que si ils ne correspondent pas déjà à un raccourci personnalisé.

En-dessous des raccourcis figure un slider qui permet de définir la distance maximale autour de la zone sélectionnée. Si le raccourci "Partout" est sélectionné, le slider est désactivé et le curseur est placé au maximum car la distance n'a pas d'impact.

En-dessous un champ de recherche permet à l'utilisateur de rechercher une localisation. Seules des villes peuvent apparaître dans les résultats de recherche même si l'utilisateur saisit d'autres types de lieux.

Sur mobile la sélection du champ de recherche déclenche l'affichage d'une page dédiée à la recherche afin de faciliter la saisie et la visualisation des résultats. Cette page permet à l'utilisateur de saisir une ville et de visualiser les résultats correspondants de manière optimisée pour les petits écrans.

Lorsqu'une ville est sélectionnée dans les résultats de recherche, elle est ajoutée aux raccourcis personnalisés si elle n'y figure pas déjà. 

Le filtre est appliqué à chaque modification (au relâchement pour le slider). Si une requête est déjà en cours, elle est annulée.


#### Filtres "Quoi ?"

Le filtre "Quoi ?" permet de filtrer les événements en fonction de 3 critères :
* La catégorie de l'événement
* L'organisateur de l'événement
* Une recherche textuelle

En haut de l'écran figure une liste des raccourcis permettant de filtrer rapidement les événements. Deux *raccourcis par défaut* sont présents : 
* Toutes les catégories 
* Tous les organisateurs

Viennent ensuite les raccourcis personnalisés qui correspondent aux catégories et organisateurs précédemment choisis par l'utilisateur. Ces raccourcis peuvent être supprimés individuellement par l'utilisateur. Plusieurs raccourcis peuvent être sélectionnés simultanément mais la sélection d'une catégorie doit déselectionner le raccourci par défaut "Toutes les catégories" et inversement. De même, la sélection d'un organisateur doit déselectionner le raccourci par défaut "Tous les organisateurs" et inversement.

Un raccourci personnalisé correspondant à la recherche textuelle effectuée par l'utilisateur peut également être créé et ajouté aux raccourcis personnalisés.

En-dessous des raccourcis se trouvent 3 onglets correspondant aux critères de filtrage :
* Catégories
* Organisateurs
* Recherche

L'onglet "Catégories" contient un champ de recherche synchrone sur les catégories de l'instance Mobilizon et permet à l'utilisateur de sélectionner une ou plusieurs catégories pour filtrer les événements.

L'onglet "Organisateurs" contient un champ de recherche asynchrone sur les organisateurs de l'instance Mobilizon et permet à l'utilisateur de sélectionner un ou plusieurs organisateurs pour filtrer les événements.

L'onglet "Recherche" contient un champ de recherche textuelle permettant à l'utilisateur de filtrer les événements en fonction de mots-clés présents dans le titre ou la description des événements.

Chaque modification du filtre "Quoi ?" est appliquée immédiatement ; une requête déjà en cours est annulée.

## Technologies utilisées

L'application est développée en TypeScript avec VueJS et un State Management centralisé pour gérer l'état de l'application de manière cohérente et réactive (Pinia). 

L'application intègre également des composants réutilisables pour assurer une interface utilisateur cohérente et faciliter la maintenance du code. Les composants sont stylisés en CSS sans utiliser de frameworks externes. Les styles sont écrits en SASS.

Des tests automatisés sont mis en place pour garantir la fiabilité et la robustesse de l'application.

## Services utilisés

L'application utilise Open Street Map pour le service de cartographie.

L'application utilise Matomo pour le suivi et l'analyse des interactions des utilisateurs.

L'application utilise le service de géocodage de la Géoplateforme (https://data.geopf.fr/geocodage), qui remplace l'API adresse.data.gouv.fr, pour la recherche de villes, limitée aux communes des départements 24, 32, 33, 40, 47, 64 et 65.

L'application utilise l'instance Mobilizon https://leguit.org via son [API](https://leguit.org/api) comme source pour récupérer les événements et les informations associées aux catégories et aux organisateurs.

## Développement et PWA

Installez les dépendances avec `npm ci`, puis lancez `npm run dev`. Pour vérifier la PWA, exécutez `npm run build` puis `npm run preview` : le service worker est activé dans le build de production, sur HTTPS ou sur localhost.

Après une première visite en ligne, l'interface, ses polices et ses ressources sont accessibles hors connexion. Les images consultées sont également mises en cache, dans la limite de 150 images. Le navigateur peut supprimer ce cache lorsque son quota de stockage est atteint.

L'accueil charge les événements à venir par pages de 24 depuis l'API Mobilizon configurée par `VITE_MOBILIZON_API_URL`, au fur et à mesure du défilement. Les favoris sont disponibles hors connexion : leurs aperçus sont conservés localement, le détail complet est préchargé à l'ajout aux favoris, et le module de la fiche ainsi que les images déjà chargées restent dans le cache de la PWA. Le serveur Vite de développement n'émule pas le cache hors ligne complet ; ce comportement doit être vérifié avec un build servi via `npm run preview`.

Les cartes affichent les informations disponibles : illustration, organisateur, date, catégorie, tags et adresse. Elles donnent accès au détail de l'événement ; leur étoile reste désactivée tant que les favoris ne sont pas implémentés.

Chaque carte mène à `/evenements/:uuid`, accessible également directement : le détail est chargé depuis Mobilizon et présente les informations et liens disponibles. La description HTML est assainie avant affichage ; si des coordonnées sont fournies, une carte OpenStreetMap les affiche. Les tuiles de carte ne sont pas conservées dans le cache d'images de l'application. L'étoile du détail reste désactivée en attendant la fonctionnalité favoris.

Sur desktop, le détail reprend l'encadrement des cartes ; les raccourcis sont masqués et le retour à l'accueil est aligné avec le haut de la carte.

Les vues principales sont accessibles aux chemins `/`, `/favoris` et `/selection`. Le serveur de production doit servir `index.html` pour les chemins de l'application afin de permettre l'accès direct et le rechargement des pages.

Sur l'accueil et la sélection, le bouton « Quand ? » ouvre un menu latéral sur mobile et desktop. Les raccourcis « À venir », « Aujourd'hui », « Demain » et « Ce week-end » filtrent immédiatement les événements selon leur date de début locale ; la liste est masquée pendant le chargement. Un calendrier présente le mois en cours (à partir de la semaine courante) et les deux suivants : un premier clic sélectionne un jour, un second clic sur une date postérieure définit la fin de la période, dont un aperçu s'affiche au survol. Le week-end va du vendredi au dimanche. Les dates choisies au calendrier sont mémorisées comme raccourcis personnalisés, supprimables, dans le stockage local du navigateur ; supprimer le raccourci actif revient à « À venir ». La sélection du Guit ne propose que ce filtre et affiche les événements attribués au groupe défini par `VITE_MOBILIZON_GROUP_ID`.

Sur l'accueil, le bouton « Quoi ? » permet de sélectionner plusieurs catégories (liste chargée depuis Mobilizon), plusieurs organisateurs (recherche parmi les groupes de l'instance, à partir de 2 caractères) et une recherche textuelle dans le titre ou la description. Le filtre est appliqué à chaque modification. Chaque choix devient un raccourci personnalisé, conservé sur l'appareil et supprimable ; « Toutes les catégories » et « Tous les organisateurs » annulent la sélection correspondante. Pendant une ouverture du filtre, une seule nouvelle recherche textuelle est mémorisée et ses modifications remplacent le même raccourci ; une ouverture suivante peut en créer un autre. Le champ vide annule ce critère. L'API de recherche ne filtrant pas par organisateur, ce critère est appliqué dans l'application, en parcourant les pages d'événements.

Sur l'accueil, le bouton « Où ? » propose « Partout » (par défaut) et « À proximité », qui demande la position de l'appareil (connexion HTTPS ou `localhost` requise), avec un rayon de 5 à 100 km (50 km par défaut). Ce filtre est appliqué à chaque modification (pour le curseur, au relâchement) et annule la requête en cours. La position est transmise à Mobilizon sous forme de geohash d'une précision d'environ 1 km et n'est pas mémorisée après rechargement. La recherche de villes (3 caractères minimum) filtre autour de la commune choisie, avec le même curseur de rayon ; chaque ville choisie devient un raccourci personnalisé, conservé sur l'appareil et supprimable.

Le lien « Instance Mobilizon » utilise l'URL définie par `VITE_MOBILIZON_API_URL` (par défaut `https://leguit.org/api`). Le lien « Qui sommes-nous ? » pointe vers `https://info.leguit.org`.

Les styles réutilisables des boutons, y compris leurs états au survol et actif, sont définis dans `src/styles/_buttons.scss` (`button button--round`, `button button--shortcut` ou `button button--external`). Le seuil desktop est centralisé dans `src/styles/_variables.scss`. La classe `page-container` aligne les zones principales sur une largeur et des marges intérieures communes en desktop.

Les styles typographiques nommés d'après Figma sont centralisés dans `src/styles/_typography.scss` et réutilisables avec le mixin Sass `style` (par exemple `@include text.style(event-title)` après `@use`).

Utilisez le composant `AppIcon` pour afficher les icônes du projet : leurs proportions sont conservées et leurs traits restent d'une épaisseur de 1,5 px. Ces icônes sont décoratives ; les contrôles qui les utilisent doivent disposer d'un libellé accessible.

## Stratégie UX pour l'installation de la PWA

L'installation n'est proposée que sur mobile et tablette. Sur ordinateur, ni message ni item de menu ne sont ajoutés.

### Proposition par message

Un message est présenté à l'utilisateur pour lui proposer d'installer la PWA sous forme d'application mobile sous certaines conditions :
- la PWA n'est pas déjà installée en tant qu'application ;
- le message n'a pas déjà été affiché dans les 3 derniers jours (information gardée dans la mémoire du navigateur);
- l'utilisateur n'a pas répondu « Non merci » dans les 30 derniers jours ;
- aucun panneau, menu ou autre notification n'occupe l'écran (sinon l'affichage est reporté) ;
- une des actions suivantes a été réalisée :
    * l'utilisateur a ajouté un événement à ses favoris (attendre 10 secondes)
    * l'utilisateur a consulté les détails d'un événement (attendre 10 secondes) ;
    * l'utilisateur a déclenché au moins 10 appels à l'API (en comptant les appels de l'infinite scroll et le chargements des événements après modification d'un critère de filtre, ne pas compter le chargement des catégories). Le nombre d'appels est gardé dans la mémoire du navigateur.

Les délais de 10 secondes sont annulés si le favori est retiré ou si l'utilisateur quitte la fiche. Seuls les chargements réussis sont comptés, et le compteur est remis à zéro à chaque affichage du message.

Le message affiché sous forme de toast en utilisant le système actuel de notification est le suivant :
>Installez l'application pour accéder au Guit depuis votre écran d'accueil. Vos favoris seront disponibles hors-ligne. Pas de téléchargement via le store.

Deux boutons seront proposés :
- Installer
- Non merci

### Proposition dans le menu

Si la PWA n'a pas déjà été installée un item "Installer l'app" est ajouté au menu principal (et à la navigation des tablettes larges).

Une installation est reconnue lorsque l'application est lancée en mode autonome ou après l'événement `appinstalled`. Safari sur iOS ne permet pas de la détecter : la proposition y reste visible.

### Interception de l'événement du navigateur

L'application écoute l'événement `beforeinstallprompt` et intercepte la demande qui est mise en cache pour pouvoir être réutilisée ultérieurement. La méthode `preventDefault()` est appelée pour garder le contrôle sur l'UX de l'installation.

### Installation

Lorsque l'utilisateur clique sur le bouton "Installer" via le menu ou le message :
- Sur chromium, si un événement `beforeinstallprompt` a été émis, utiliser la méthode `prompt()` pour installer la PWA.
- Sur les navigateurs sur iOS / iPadOS (Safari, Chrome, Firefox, Edge), afficher les instructions adaptées au navigateur.
- Pour Firefox sur Android, afficher les instructions adaptées.
- Si la PWA est ouverte dans une webview, afficher un écran ou une bannière demandant à l'utilisateur d'ouvrir la page dans son navigateur par défaut ("Appuyez sur les trois points en haut à droite > Ouvrir dans Safari / Chrome"), accompagné d'un bouton "Copier le lien" pour faciliter la manipulation.
- Sur un navigateur Chromium Android sans événement `beforeinstallprompt`, afficher les instructions manuelles (menu du navigateur).
- Dans tous les autres cas, demander à l'utilisateur d'ouvrir l'application avec un autre navigateur (Firefox ou Chrome) avec un bouton "Copier le lien" pour faciliter la manipulation.

### Transfert des favoris sur iOS

L'application installée ne partage pas le `localStorage` du navigateur. Dans le navigateur iOS, les identifiants des favoris (100 au maximum, prochains événements en priorité) sont donc copiés dans un cookie valable 7 jours. Au lancement de l'application installée, leur détail est chargé puis ajouté aux favoris ; les échecs sont retentés au retour du réseau. Ce cookie est envoyé à l'hébergeur avec les requêtes et ne contient que des identifiants publics.

Limites : la copie n'a lieu qu'au moment de l'installation et nécessite iOS 17.2. Elle doit être vérifiée sur un appareil réel, en particulier depuis Chrome, Firefox et Edge.