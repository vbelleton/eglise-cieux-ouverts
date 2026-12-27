# FEATURES.md — Périmètre du site

Description stable du site tel qu'il existe (pas un changelog — pour l'historique des évolutions, `git log`). Sert de référence de périmètre : toute modification doit rester cohérente avec ce qui est décrit ici, et ce fichier doit être mis à jour quand le périmètre change réellement (pas à chaque session). Objectif principal : qu'un agent qui n'a pas le contexte d'une session précédente sache ce qui existe déjà avant de le recréer, le casser ou le dupliquer.

## Ce que c'est

Site vitrine de l'Église Cieux Ouverts (Morlaix) avec un éditeur de pages intégré façon Wix (drag-and-drop, édition en direct, sans build/déploiement pour changer le contenu). Nuxt 3 + Vue 3, persistance Firestore, déployé sur Cloudflare Pages.

## Pages publiques

Chaque page est composée de blocs (voir « Système de blocs »). Le contenu réel vit en Firestore (`pages/{slug}`), **pas** dans le code — le code ne définit que la structure/les defaults. Slugs réservés (`HARDCODED_SLUGS` dans `utils/blockTypes.js`) : `accueil`, `contact`, `messages`, `event-list`, `agenda`, `photos`, `membre`, `dons` — protégés en création/suppression depuis l'admin (pas en écriture, qui est le chemin d'édition normal).

- **Accueil** (`/`, `pages/index.vue`) — fetch `pages/accueil`. Structure réelle actuelle : 8 blocs dans cet ordre — `hero`, `bienvenue`, `rejoins`, `aspirations`, `vision`, `activities`, `nousRejoindre`, `contact`. **Incident passé** : ce document Firestore a été écrasé accidentellement à deux reprises pendant une session (contenu perdu, restauré depuis l'historique git + recette). Voir « Pièges de sauvegarde » ci-dessous pour la cause racine corrigée.
- **Contact** (`/contact`, `pages/contact.vue`) — bloc `contact` en mode page complète (formulaire + adresse + carte Google Maps intégrée).
- **Dons** (adresse réglable dans ⚙️ Config, `settings/config.adresseDons`, par défaut `dons`) — la page est servie par `pages/[slug].vue` depuis `pages/<adresse>`, éditable comme les autres pages. Changer l'adresse déplace le document et laisse l'ancienne adresse en redirection 301 (`utils/adresseDons.js`, `server/api/settings/index.put.ts`). Contenu de départ, tant que la page n'est pas enregistrée (`getDefaultDonsPage()`) : titre, verset (2 Co 9.7), bloc `virement` (titulaire, IBAN, BIC, banque, avec bouton « Copier » ; l'IBAN est copié sans espaces), appel à contacter. Les coordonnées bancaires sont les defaults du bloc `virement`, tirées du RIB LCL de l'église (le PDF du RIB n'est pas dans le dépôt). Lien « Dons » dans le menu par défaut : sur un menu déjà sauvegardé en Firestore, l'ajouter depuis l'éditeur de menu.
- **Magazine** (`/magazine`, `pages/magazine/index.vue` ; liseuse `/magazine/<id>`, `pages/magazine/[numero].vue`, `components/MagazineLiseuse.vue`) — un numéro par trimestre, à feuilleter comme sur Calameo : double page sur grand écran (couverture seule à droite), une page à la fois sur téléphone ; la page tourne en 3D (CSS, aucune bibliothèque), au glisser du doigt ou de la souris, au toucher d'un bord, aux flèches et au clavier (← → Début Fin Échap) ; vignettes de toutes les pages, zoom, plein écran (repli CSS sur iPhone), `?page=N` dans l'adresse, téléchargement du PDF si fourni. **Ajouter un numéro** : `node scripts/ajouter-magazine.mjs numero.pdf --id 2027-printemps --titre "…" --parution AAAA-MM-JJ [--pdf]` (poppler + cwebp/ImageMagick) : chaque page devient trois WebP (400, 1000, 1600 px) dans `public/magazines/<id>/`, le numéro est inscrit dans `utils/magazines.json` ; rien d'autre à modifier. Légèreté : seules la vue affichée et ses voisines sont téléchargées, à la taille de l'écran (densité plafonnée à 2×), la 1600 px seulement au zoom ou sur grand écran haute densité ; les fichiers de `/magazines/*` ne passent pas par la fonction serveur (quota) ni par le cache du service worker. Un numéro `exemple: true` (pages de démonstration) n'est listé que tant qu'aucun vrai numéro n'existe ; il est non indexé (`--retirer exemple` le supprime). Pas encore dans le menu ni le sitemap : à ajouter depuis l'éditeur de menu au premier vrai numéro. Sans JavaScript : pages les unes sous les autres. Tests : `tests/unit/magazine.spec.ts`, `tests/playwright/magazine.spec.ts`.
- **Agenda** (`/agenda`, `pages/agenda.vue`) — calendrier public des événements (voir « Événements »).
- **Billetterie/Événements** (`/event-list`, `pages/event-list.vue`) — par défaut : en-tête, bloc `evenements` (prochains événements du Worker) et présentation du **Parcours Alpha** (`textImage`, `PARCOURS_ALPHA_PROPS`). La page jamais éditée (ancien bloc unique « Aucun événement pour le moment », sauvegardé tel quel en Firestore) est remplacée à l'affichage par ce contenu par défaut — `upgradeLegacyBilletterie()` ; tout contenu réellement édité est laissé intact. `/billetterie` redirige vers `/event-list` (`routeRules` dans `nuxt.config.ts`).
- **Messages** (`/messages`, `pages/messages.vue`) — messages/prédications, bloc `textImage` + `youtube`.
- **Recherche cachée des prédications** (`/messages?recherche`, `components/RecherchePredications.vue`, affichée en tête de `pages/messages.vue` seulement avec ce paramètre et hors admin ; `/predications` redirige en 302) — moteur de recherche dans les vidéos de la chaîne YouTube `@eglisecieuxouverts` (titre + description, sans accents ni casse, mots surlignés, lecture dans une fenêtre). **Filtres cumulables** (`utils/filtresPredications.js`) : prédicateur, livre de la Bible, série de messages, année, ordre (pertinence / plus récentes / plus anciennes, épisode 1 d'abord dans une série) et thèmes (plusieurs à la fois, il faut les avoir tous) ; tout s'additionne à la recherche tapée. Prédicateur et série déduits des titres « Titre - Pst. Prénom Nom - date » (couples séparés, fautes de frappe d'un nom regroupées, série = même début de titre avec « partie N », « (2) », « 2/2 », « (suite) » ou sous-titre, au moins 2 vidéos), livres par `trouverPassages`, thèmes par mots du titre (ou 2 fois dans la description, liste `THEMES`). Chaque choix affiche le nombre de vidéos qu'il restera ; critères appliqués en puces retirables + « Tout effacer » ; sans résultat, « Sans … → N vidéos » ; la fenêtre d'une vidéo propose « Toute la série » et « Toutes les vidéos de … ». Sur téléphone, filtres repliés derrière un bouton « Filtres » (nombre de filtres actifs). Tout est gardé dans l'adresse (`&q=…&orateur=…&livre=…&serie=…&annee=…&themes=a,b&tri=…`). YouTube ne donne pas la durée dans la liste actuelle : pas de filtre par durée. Aucun lien du site n'y mène ; variante non indexée (`robots` noindex, canonical `/messages`). Chargement borné à 25 s côté navigateur puis erreur avec « Réessayer » et détail technique ; sans JavaScript, lien vers la chaîne. Vidéos lues par `/api/predications` (`server/utils/youtube.ts`, résultat mis en cache 30 min par isolat — jamais une promesse partagée entre requêtes, qui peut rester suspendue sur Workers) : avec `NUXT_YOUTUBE_API_KEY` (clé YouTube Data API v3) toute la chaîne, sans clé les 15 dernières (flux RSS). ID de chaîne codé en dur, `NUXT_YOUTUBE_CHANNEL_ID` le remplace. **Recherche dans les paroles** : chaîne connectée dans ⚙ Config (OAuth du propriétaire), sous-titres récupérés vidéo par vidéo (`server/utils/youtube-chaine.ts`, quota YouTube ≈ 40 vidéos par jour, bouton « Récupérer les sous-titres » ou au fil des visites), servis par `/api/predications/paroles` ; une carte indique « Dit N fois » et les moments cliquables (lecture à cet instant). Expression exacte d'abord ; si elle n'est jamais dite, repli sur les moments où tous les mots sont dits à moins de 15 mots d'écart, dans n'importe quel ordre (« Ces mots dits ensemble N fois », classés après). La page indique sur combien des vidéos porte la recherche dans les paroles (« sur N des M vidéos »).
- **Salle de prière VR cachée** (`/vr`, `pages/vr.vue`, monde `lib/vr/scene.js`, salle `lib/vr/salle.js`, three.js chargé à la demande) — on choisit son **lieu de prière** (`lib/vr/lieux/`, un module chargé à la demande par lieu, fondu au noir entre deux) : une chapelle (vitraux, rosace, croix, bougies, bancs), la salle de l'église (plafond de dalles blanches, poutres, parquet, mur entièrement vitré derrière des stores blancs, croix de bois lumineuse, bambous, chaises beiges ; les néons s'éteignent pendant la prière), un jardin d'oliviers au coucher du soleil (le temps de prière fait tomber la nuit, étoiles et lucioles), un bord de mer breton (granit rose, vagues, phare, goélands), une chambre sous les toits (parquet, fenêtres, lit, bibliothèque, guirlandes ; la lumière du jour baisse pendant la prière) ou le ciel au-dessus des nuages. Choix au pupitre (« Lieux ») ou dans la liste en haut de l'écran, retenu sur l'appareil (`localStorage` `vr-lieu`, ignoré si ce lieu n'est plus proposé). Tout est généré au code (aucun modèle 3D téléchargé). Le pupitre et les panneaux restent aux mêmes places d'un lieu à l'autre. En face, un pupitre avec la **Bible Louis Segond 1910** (domaine public, `public/bible/lsg/<livre>.json`, un fichier par livre chargé à la demande, généré par `node scripts/construire-bible.mjs` depuis le corpus eBible `fraLSG`) : livres, chapitres, pages, passage surligné ; « Lire » lit le chapitre à voix haute depuis le passage ouvert (synthèse vocale de l'appareil, `lib/vr/lecteurBible.js`, meilleure voix française disponible), verset par verset, le verset lu surligné et sa page tournée. « Lire » propose alors « Avec la voix » / « Surlignage seul » / « Annuler » (choix aussi dans la vue « Lieux », retenu sur l'appareil, `vr-voix`) : sans voix, le surlignage défile seul au rythme d'une lecture à voix basse (environ 2,6 mots par seconde) et la musique garde son volume ; c'est le seul mode proposé sur un appareil sans synthèse vocale. **Fond musical** « soaking » joué en direct par le navigateur (`lib/vr/musique.js`, Web Audio : nappes, basse, notes cristallines, réverbération ; aucun fichier ni droit d'auteur), quatre ambiances (Repos, Attente, Lumière, Nuit) au pupitre (« Lieux ») ou en haut de l'écran, choix retenu sur l'appareil (`vr-musique`) ; démarre au premier geste, se tait pendant une prédication, s'efface sous la lecture de la Bible. **Tableaux de maîtres du domaine public** liés au passage ouvert (`utils/vrTableaux.js`, liste choisie à la main : Rembrandt, Caravage, Léonard…), glissés dans la spirale avec leur légende, et en vignette en haut à droite de la page de la Bible (« Voir le tableau » : l'œuvre entière sur le pupitre, avec sa légende) ; image cherchée sur Wikimedia Commons par `/api/vr/tableau/:cle` (seules les reproductions marquées domaine public, mises en cache dans le KV sous `vr-tableaux/`). À gauche les prochains rendez-vous de l'agenda (Worker événements, un récurrent une seule fois, image de l'événement s'il en a une — sinon son emoji —, détail au clic) ; à droite les dernières prédications (`/api/predications`, vignettes via `/api/vr/vignette/:id`, même origine pour WebGL) : 4 par page, ◀ / ▶ pour les faire toutes défiler sans chercher (de même pour les résultats d'une recherche) ; un passage cité dans le titre ou la description (`trouverPassages`, `utils/livresBible.js` — dates et heures écartées) ouvre la Bible ; quand la prédication en cite plusieurs, une pastille par passage permet de passer de l'un à l'autre. Bouton « Rechercher » : même recherche que la page Prédications (titres, descriptions et paroles prononcées, `utils/rechercheVideos.js`, `/api/predications/paroles`), mots proposés sur le panneau ou champ de saisie à l'écran ; un résultat liste les moments où le mot est prononcé. « Écouter » joue le son de la prédication sans quitter la salle (lecteur youtube-nocookie invisible, commandé par `postMessage` ; un moment cliqué démarre à cet instant ; à l'écran, barre avec position et durée, curseur pour se déplacer, −30 s / +30 s, vitesse 0,75× à 1,5×, Pause, Arrêter ; au casque, barre de progression visable et −30 s / +30 s sur le panneau). Position renvoyée par le lecteur (`infoDelivery`) et retenue sur l'appareil (`vr-ecoutes`, 30 dernières) : une prédication laissée en cours propose « Reprendre à 12:34 » (3 s avant) ou « Du début » ; finie, elle est oubliée ; la carte à l'écran propose aussi la vidéo, qui arrête l'écoute. La Bible s'ouvre au départ sur le passage d'ouverture réglé dans l'admin, sinon sur celui de la dernière prédication qui en cite un, sinon sur un passage du jour. « Prier » (temps de prière) : panneaux effacés, lumière qui change, versets du chapitre un à un pendant la durée réglée (3 min par défaut). Monde procédural : graine = date du jour (arbres, rochers, nuages, pas et sens de la spirale, ordre des photos) ; les photos tournent en spirale descendante autour de la salle ; teinte du ciel tirée des couleurs des photos. Casque WebXR (gâchette ou pincement), mode casque carton (écran partagé + gyroscope, iPhone compris) ou écran (glisser, gyroscope au choix). Réglages dans la barre d'admin, bouton **🥽 Salle VR** (fenêtre à part, `components/admin/ReglagesVR.vue`, document Firestore **séparé** `settings/vr`, `GET/PUT /api/vr/reglages`, jamais enregistré si la lecture a échoué, ni si le passage d'ouverture n'est pas reconnu ; lien « Ouvrir la salle ») : titre affiché, passage d'ouverture, lieux proposés (au moins un) et lieu d'arrivée, durée du temps de prière (1 à 15 min), fond musical à l'arrivée, tableaux selon le passage, agenda, prédications, photos des activités du site (chacune peut être retirée : `photosSiteMasquees`, liste `VR_PHOTOS_SITE` dans `utils/vrReglages.js`), photos choisies (médiathèque/téléversement), et la liste des tableaux avec leur image, pour vérifier qu'ils se chargent. Une image du site « supprimée » dans la Médiathèque (`meta/site-hidden.json`) n'est plus montrée dans la salle non plus (`imagesRetirees`, renvoyé par `GET /api/vr/reglages` et jamais enregistré) ; la fenêtre Salle VR l'indique. La médiathèque indique « Salle VR » pour les photos affichées dans la salle (`utils/imageUsage.js`). Aucun lien du site, absent du sitemap, `noindex`, `layout: false` ; slug `vr` réservé. Tests : `tests/playwright/mode-vr.spec.ts`, `tests/unit/salle-priere-vr.spec.ts`.
- **Photos** (`/photos`, `pages/photos.vue`) — page supprimée volontairement : redirection 301 vers l'accueil. Les galeries passent par le bloc `gallery` sur n'importe quelle page.
- **Admin** (`/admin`, `pages/admin.vue`) — page de connexion dédiée, redirige vers `/?admin=true` après authentification. Ce n'est pas un dashboard séparé — toute l'édition se fait en admin mode sur les pages publiques elles-mêmes.
- **Espace membre** (`/membre`, `pages/membre.vue`) — voir « Espace membre » ci-dessous.
- **Pages custom** — un admin peut créer des pages additionnelles (slug libre) via le menu ; route catch-all `pages/[slug].vue`.
- **Pages d'erreur** (`error.vue`) — 404, accès réservé (401/403), panne serveur (5xx) : en-tête et pied de page du site, message adapté au code reçu (prop `error` de Nuxt), bouton « Réessayer » pour les pannes, liens vers Agenda, Événements, Messages et Contact (jamais vers la page cachée `/predications`), `noindex`. Hors ligne : `public/offline.html` (voir PWA).

## Système de blocs (schema-driven)

33 types de blocs (`utils/blockTypes.js` = source de vérité, vérifié) : `hero`, `bienvenue`, `activities`, `textImage`, `rejoins`, `aspirations`, `contact`, `nousRejoindre`, `richText`, `gallery`, `spacer`, `youtube`, `vision`, `fullWidthImage`, `equipe`, `louange`, `faq`, `iconGrid`, `stats`, `quote`, `bandeau`, `evenements`, `sectionTitle`, `callToAction`, `infosPratiques`, `temoignages`, `diaporama`, `colonnes`, `compteARebours`, `don`, `virement`, `audio`, `footer`.

- **Blocs ajoutés (titre de section, bouton, horaires, témoignages, colonnes, compte à rebours, don, audio)** : tout texte visible vient des props (aucun texte en dur). Liens et sources passent par `utils/safeLink.js` (`lienSur`, `sourceSure` : refus de `javascript:`/`data:`). Le compte à rebours utilise l'heure de l'appareil du visiteur ; l'audio lit une URL de fichier mp3 hébergé ailleurs (pas de téléversement audio). Le bloc `don` pointe par défaut vers `/dons`.

Chaque type déclare `label`, `icon`, `category`, `animations` (stratégie), `defaults`, `schema` (champs auto-générés dans la sidebar : `text`, `textarea`, `richtext`, `number`, `color`, `boolean`, `select`, `animation`, `image`, `array`, `images`).

- **Espace vide** (`spacer`) : simple espacement OU zone de contenu (texte + image) avec alignement horizontal/vertical réglable. Pas de glisser-déposer libre du contenu à l'intérieur — décision volontaire, contrôles d'alignement seulement. Rétrocompatible : un bloc vide sans texte/image reste une div nue (0 enfant DOM).
- **Diaporama d'affiches** (`diaporama`) : les affiches 16:9 projetées à l'église (`public/images/slides/`), qui défilent seules (6 s par défaut) avec flèches, points et bouton pause ; arrêt au survol, au clavier, onglet caché, et d'office si `prefers-reduced-motion` ; sur écran tactile, il s'arrête pour de bon dès qu'on le touche (le bouton passe à « Relancer »), et chaque point a une zone de 34 px autour de son dessin de 10 px (`pointer: coarse`). Chaque affiche a un texte alternatif, un lien facultatif, une date « Afficher jusqu'au », une date « Afficher à partir du » et une case « Pas encore publiée » (`brouillon`) : une affiche en brouillon ou dont la date de début n'est pas arrivée n'est vue d'aucun visiteur (`estNonPubliee`, `utils/diaporama.js`), mais l'aperçu admin la montre avec une étiquette « 🕓 » pour la vérifier avant sa sortie, et elle retient aussi l'affiche de l'agenda du même événement (une fiche qui a une image ne sort pas au public tant que l'affiche à la main qui l'annonce est en brouillon ou programmée) : le lendemain (jour de Paris, `utils/diaporama.js`), elle disparaît du site sans passer par l'admin, et aussi de l'aperçu admin (jamais d'affiche dépassée à l'écran, ni grisée) : seule la liste du bloc la garde, et l'encadré sous le diaporama dit combien sont à retirer. Bloc absent si aucune affiche valable. Sans JS : piste défilable au doigt, commandes masquées. Le jour de référence passe du SSR au client (`useState`) pour une hydratation identique. **Aligné sur l'agenda** (`utils/diaporama.js`) : (1) les prochains événements de l'agenda qui ont une image s'ajoutent d'office (réglage « Ajouter d'office… », 30 jours à l'avance par défaut), sauf réunions hebdomadaires (sauf si leur fiche est en affiche automatique, choix explicite : une affiche, à la prochaine séance), événements déjà annoncés par une affiche posée à la main (sauf si la fiche est en affiche automatique : c'est alors elle qui remplace l'affiche à la main, masquée partout, admin compris) et images dont le nom porte une autre date (`dateDansNomImage`) ; affichés par `ImageAgenda` (affiches automatiques par séance), avec titre, date et heure de l'agenda en légende si l'image n'est pas un modèle ; chargés côté client (requête partagée avec l'en-tête), datés et retirés le lendemain. (2) En admin, un encadré sous le diaporama compare chaque affiche posée à la main à l'événement qu'elle annonce (rapproché par les mots de son texte alternatif, ou même jour + un mot commun) : heure écrite dans le texte ≠ heure de l'agenda, pas de séance au jour de fin de l'affiche, affiche sans fin ni événement, séance écartée faute de bonne affiche à l'agenda, agenda injoignable. **Présentation** : un texte sous chaque affiche (`legendes`, champ « Texte sous l'affiche » de chaque slide, sinon début du texte alternatif ; pour une slide venue de l'agenda, titre + séance + rythme), dans un bandeau dont le fond et le texte se règlent (`legendeFond`, `legendeCouleur`) ; largeur maximale réglable (`largeurMax`, 900 px par défaut) et jamais plus haut qu'environ 70 % de la fenêtre. Les réunions de chaque semaine qui ont leur image sont reprises (`agendaHebdo`). **Mosaïque** (`mosaique`, activée par défaut) : toutes les affiches en miniatures (affiches automatiques dessinées à l'échelle 0,25), la slide montrée mise en évidence, un toucher y saute ; en rangée sous le diaporama, en colonne à droite à partir de 1000 px ; remplace les points ; la mosaïque défile d'elle-même pour garder la miniature active visible (jamais la page) ; masquée sans JS. **Téléchargement** (toujours affiché, pas encore réglable dans l'admin) : bouton « ⬇ Télécharger l'affiche » sous le diaporama, qui enregistre l'affiche montrée (image d'origine, ou pour une affiche automatique de l'agenda l'affiche dessinée en 1600×900 avec sa date et son heure) sous un nom lisible (`nomFichierSlide` : titre sans accents + date de la séance) ; si l'image ne peut pas être lue (autre site), elle s'ouvre dans un nouvel onglet. Le texte sous l'affiche grandit au besoin (hauteur minimale, toutes les slides à la même hauteur), jamais coupé. Une affiche à la main ne couvre que l'événement qu'elle annonce (meilleure correspondance, numéros de session ignorés). **Raccord avec le hero** (`assets/css/main.css`, sélecteurs `hero + diaporama`) : un diaporama placé juste après un `hero` remonte sur le bas de sa photo (le hero passe à 88 % de la hauteur de fenêtre, 74 % sur téléphone, au lieu de sa hauteur en pixels ; logo posé juste au-dessus de l'affiche, ciel et nuages au-dessus de lui) ; **réglable** dans l'admin (groupe « Mise en page » du diaporama, `utils/raccordBanniere.js`) : case « Faire remonter l'affiche sur la bannière », puis, séparément pour ordinateur et téléphone (≤ 600 px), hauteur de la bannière, remontée de l'affiche et écart logo / affiche, en % de la hauteur de l'écran (variables CSS `--raccord-*` posées sur les deux blocs par `useHead`) et la photo se fond dans le fond du diaporama (`--ciel`) — l'affiche est visible dès l'arrivée ; la hauteur et la couleur de fond réglées dans l'admin ne jouent plus pour ce couple. Tests : `tests/unit/diaporama.spec.ts`, `tests/playwright/diaporama-accueil.spec.ts`, `tests/playwright/accueil-hero-diaporama.spec.ts`.
- **Bandeau défilant** (`bandeau`) : texte qui défile en boucle (un message par ligne), cliquable vers un lien (par défaut `/event-list`), pause au survol, immobile si l'utilisateur a demandé moins d'animations (`prefers-reduced-motion`). En admin le clic sélectionne le bloc au lieu de naviguer.
- **Prochains événements** (`evenements`) : cartes des prochains événements du Worker (via `useChurchEvents`, côté client), une seule carte par événement récurrent (sa prochaine date), filtre tous/ponctuels/réguliers, nombre maximum, lien vers l'agenda. Squelette au rendu serveur, message distinct en cas d'erreur de chargement.
- **Visibilité par device** : chaque bloc peut être masqué indépendamment sur desktop/tablette/mobile (`block.visibility`).
- **Templates génériques** : les blocs ont des defaults neutres (pas de contenu church-specific codé en dur) pour rester réutilisables sur d'autres sites. Certains types (`textImage`, `richText`) proposent des modèles pré-remplis (`BLOCK_TYPES[type].templates`) au moment de l'ajout.

## Éditeur admin

- Activation : `?admin=true` sur n'importe quelle page (la toolbar affiche "Se connecter" si non authentifié).
- Drag-and-drop de blocs, undo/redo (50 entrées, Ctrl+Z / Ctrl+Shift+Z).
- Auto-save Firestore (debounce 3s) + bouton sauvegarde manuelle. Garde-fou : la sauvegarde est annulée (silencieusement pour l'auto-save, avec message pour la sauvegarde manuelle) si la page affichée a changé depuis le chargement des blocs édités — évite d'écrire le contenu d'une page sur le slug d'une autre.
- Prévisualisation responsive desktop/tablette/mobile (tablette/mobile = iframe ; **en direct** : la fenêtre parente envoie à l'iframe l'état en cours d'édition par `postMessage` à chaque modification, sans sauvegarde ni changement de page — l'iframe n'enregistre jamais ; `tests/playwright/apercu-direct-appareil.spec.ts`).
- **Logo de l'en-tête** (⚙️ Config, `symbole` ou `complet`) : avec `complet`, sur une page à grand logo (accueil) le nom se déploie quand le logo du hero passe sous l'en-tête (timeline de défilement), et **en changeant de page il se déploie ou se replie en 0,6 s** (masque `mask-image`, facteur `--nom-actif` transitionné, `avec-hero` posé par `SiteHeader.vue` d'après le DOM de `<main>`) au lieu de sauter : bord doux de 12 % (`--nom-bande`) à l'apparition sur une page sans hero ; sur l'accueil, bord net (au repos le nom reste entièrement masqué). Au changement de page, `SiteHeader.vue` **fige** la part visible dès `page:start` puis la fait glisser (WAAPI sur `--nom-visible`) vers celle de la nouvelle page : un nom déjà visible ne disparaît plus puis ne revient plus (page qui remonte en haut alors que le hero est encore là). Couvert par `tests/playwright/logo-entete-accueil.spec.ts`.
- **Logo de l'en-tête au premier chargement** : c'est le fichier réellement affiché (réglage ⚙️ Config) qui est préchargé dans `<head>` avant les modulepreload JS (`useHead` de `SiteHeader.vue`) — avec le logo complet, seul le symbole l'était et le vrai logo arrivait ~4 s plus tard que le reste du menu (mesuré en 4G lente, processeur ralenti : 6,4 s → 2 s). Test : `logo-premier-chargement.spec.ts`.
- **Bannière et lien d'évitement au premier chargement** : la bannière d'accueil a la teinte moyenne de sa photo par défaut (`#e2e5e6`, `BlockHero.vue`) avant l'arrivée des 900 Ko de `foule-croix.png` — sans elle, la zone restait blanche puis la photo se dessinait de haut en bas par-dessus (mesuré à la vidéo en 4G lente : bande grise qui grandit sous l'en-tête). Le lien « Aller au contenu » est transparent et insensible tant qu'il n'a pas le focus (`.skip-link:not(:focus)`, `main.css`), en plus de son décalage hors écran, pour qu'il ne se voie jamais par accident. L'en-tête lui-même ne change pas de taille au chargement (mesuré : aucun décalage de mise en page avant et après l'hydratation). Tests : `logo-premier-chargement.spec.ts`.
- **Place du nom dans le logo de l'en-tête, réservée dès le rendu serveur** : le choix « symbole » / « complet » est lu par le serveur dans `settings/menu` (copie tenue à jour par `PUT /api/settings`). Un menu enregistré avant que cette copie existe n'avait pas le champ : le serveur annonçait « symbole », puis le navigateur lisait `/api/settings`, apprenait « complet » et le logo s'élargissait d'un coup en poussant le menu. `GET /api/menu` retombe désormais sur `settings/config` quand la copie manque, et la recopie une fois (`utils/logoEnTete.js`, `choisirLogoEnTete`) ; sans lecture possible de `settings/config`, repli « symbole » sans rien recopier. Test : `tests/unit/logo-en-tete.spec.ts`. Reste hors de portée : si `/api/menu` lui-même échoue côté serveur, l'en-tête part sur « symbole » le temps que le navigateur lise les réglages.
- **Taille du logo de l'en-tête** (30 novembre, demande de Victor : « réduire la taille du logo ») : symbole 44 px (52 avant), logo complet 36 px (42), 30 px sous 1240 px (34), 28 px sur téléphone (32). Les proportions du fichier ne changent pas (`width`/`height` du HTML), la place du nom reste réservée.
- **Contour rouge du menu mobile** : le menu ouvert par un toucher donne le focus à son premier lien ; sur iPhone, le contour de `:focus-visible` (rouge) apparaissait sans clavier. L'en-tête passe en classe `souris` après un toucher (`pointerdown`) et le contour est masqué ; il reste visible dès qu'une touche est pressée (`handleEscape`). Tests : `contour-focus-menu-mobile.spec.ts` (Chromium ne montre pas le contour au toucher : le test garde la règle, il ne reproduit pas WebKit).
- **Pas de saut au chargement** (décalage de mise en page mesuré à 0 sur les pages principales, ordinateur et téléphone) : `/agenda` n'affiche ses vues qu'une fois la bonne choisie (préférence enregistrée / téléphone, `vuePrete`) et garde la place (`loading-msg-reserve`) ; les images du bloc texte + image réservent un ratio 4/3 avant leur chargement (`.ti-img`).
- **Admin sur téléphone** (écran ≤ 768 px, `AdminToolbar.vue`) : barre compacte (page, annuler/rétablir, ＋ bloc, 💾) et menu ☰ pour les autres outils ; toucher un bloc le sélectionne sans ouvrir le panneau (pastille « ✎ Modifier » en bas, pour éviter les ouvertures par effleurement) ; panneau d'édition d'un bloc ouvert par le bas à trois hauteurs (réduit / 60 % / plein écran, boutons ▾ ▴), bloc ramené au-dessus ; l'aperçu d'une animation fait défiler jusqu'au bloc (ordinateur aussi) et réduit le panneau le temps de le jouer ; zoom (saisie et pincement) bloqué pendant l'admin seulement (`touch-action` + `gesturestart`, car Safari ignore `maximum-scale`) ; sélecteur d'appareil (ordinateur/tablette/mobile) en tête du menu ☰, l'aperçu tablette (820 px, taille d'un iPad en portrait, pour que le site applique sa mise en page tablette) est réduit pour tenir dans l'écran. le bouton « enregistrer le bloc comme modèle » du panneau n'existe pas sur téléphone (seul le 💾 de la barre, qui enregistre la **page**, y est proposé ; pas non plus de « dupliquer » ; ↑ ↓ 🗑 sont légendés ; les confirmations de suppression passent par une fenêtre de la page, pas par `confirm()`) ; sur ordinateur il ouvre une modale (nom + partage), plus de `prompt`/`confirm` natifs. Couvert par `tests/playwright/admin-telephone.spec.ts`.
- **Admin dans une fenêtre étroite (ordinateur)** : dès que la barre d'outils ne tient plus dans la largeur (mesuré, pas un seuil fixe : ≈ 1250 px selon les boutons affichés), les outils secondaires (Versions, Pages, Admins, Demandes, Messages, Config, Événements, Salle VR, Tâches, Quitter) passent dans le menu ☰, comme sur téléphone ; la barre se redéplie quand la fenêtre est assez large. Couvert par `tests/playwright/admin-barre-etroite.spec.ts`.
- Historique des versions par page (bouton "🕐 Versions"), restauration possible — **mais** aucune version n'est créée tant que la page n'a jamais été sauvegardée une première fois explicitement ; ne pas supposer qu'un historique existe forcément.
- **Menu** (bouton menu/burger en admin) : modale centrée (pas un panneau latéral) — gestion des items, sous-menus, réorganisation, création/suppression de pages custom, fond du menu mobile.
- **Police par champ de texte** : sur chaque champ `text`/`textarea`/`richtext` **visuel** (titre, sous-titre, citation…) de la sidebar d'édition, un petit sélecteur de police apparaît à côté du label — inspiré de l'inspecteur Wix (sélectionner un élément → contrôle contextuel). Liste fermée de 8 polices Google Fonts (`utils/fonts.js`). Les champs non-visuels (liens, URLs, CSS de gradient, ID vidéo) sont exclus automatiquement par convention de nommage. Portée limitée aux champs de premier niveau (pas de descente dans les tableaux type activités/FAQ). **Il n'y a pas de réglage de police global** — chaque champ est indépendant, retombe sur `--font-heading`/`--font-body` (CSS, `assets/css/main.css`) si aucun override.
- **Éditeur de texte visuel** (`components/editor/fields/FieldRichText.vue`) : les champs `richtext` (bloc Texte riche, corps du bloc Texte + Image, éléments libres « Texte mis en forme ») s'éditent comme dans un traitement de texte, sans balise HTML visible — barre G / I / S, Titre, listes à puces et numérotée, lien, effacer la mise en forme ; collage en texte seul. Le contenu reste stocké en HTML (assaini à l'affichage) ; le bouton « </> HTML » montre le code pour les contenus avancés (cartes intégrées, mises en page avec styles). Ouvrir un bloc sans rien taper n'émet rien : le contenu enregistré n'est jamais réécrit. Testé dans `tests/playwright/editeur-texte-visuel.spec.ts` (ordinateur et iPhone).
- **Système de demandes développeur** ("💬 Demandes") : note attachable à un bloc (visible admin uniquement, jamais publique), liste centralisée cross-page cliquable pour revenir au bloc concerné — sert à signaler une demande qui nécessite du code, sans passer par un canal externe.
- **Gestion des administrateurs** ("👥 Admins") : ajout/retrait par email, Firestore `settings/admins`.
- **Sauvegardes** ("🛟 Sauvegardes", rôle admin uniquement) : copie de **tout** Firestore (toutes collections et sous-collections, découvertes automatiquement — aucune liste à tenir) dans l'espace KV `IMAGES`, préfixe `sauvegardes/`. Chaque dimanche à 3 h UTC, `.github/workflows/sauvegarde.yml` appelle `POST /api/sauvegardes/auto` en boucle (sans secret : ne fait rien si la dernière copie a moins de 6 jours) ; bouton « Sauvegarder maintenant » ; 12 copies gardées ; téléchargement en JSON (réponses REST Firestore brutes, valeurs typées). Travail **par étapes** (une page de 50 documents ou 40 recherches de sous-collections par appel) à cause des limites des fonctions gratuites (50 appels sortants, ~10 ms de calcul) ; une sauvegarde interrompue reprend où elle s'est arrêtée, abandonnée depuis 6 h elle est recommencée. Les événements (D1 du Worker `eglise-app`) sont sauvegardés par ce Worker lui-même (`src/backup.js`, espace KV `eglise-backups`). Les images téléversées (KV `IMAGES`, `uploads/`) ne sont pas copiées. Pas encore de restauration en un clic. `server/utils/sauvegarde.ts`, `tests/unit/sauvegarde.spec.ts`.

## Auth admin

Firebase Auth (email + mot de passe pour l'administration ; la connexion Google n'existe que sur la page `/inscrits-alpha`, voir Inscription au Parcours Alpha), projet Firebase `eglise-cieux-ouverts`. `?admin=true` active le mode admin dans l'UI quel que soit le statut d'authentification — c'est la toolbar qui affiche "Se connecter" si besoin (redirige vers `/admin`). `auth.onAuthStateChanged` existe nativement sur le SDK Firebase (compat v8) — ne jamais le réassigner (a causé une récursion infinie en prod, corrigé).

## Événements

**Backend séparé** : les événements viennent du Worker Cloudflare `eglise-app` (`/Users/vic/Projects/eglise-app`, base D1) exposé sur `https://eglise-app.belletonv.workers.dev/api/church-events` — **pas de Firestore ici**. `composables/useChurchEvents.js` centralise le fetch public (SiteHeader, agenda). **Dernière liste gardée dans le navigateur** (`localStorage` `agenda-evenements-v1`, 7 jours, liste brute de l'API : dates et « terminé » recalculés à l'affichage) : à l'ouverture de l'agenda on montre aussitôt celle de la dernière visite pendant que la liste à jour arrive (le Worker met 0,5 à plusieurs secondes), et une panne du Worker laisse cette liste au lieu de l'erreur ; sans liste gardée (première visite), l'erreur reste dite. Liste reçue il y a moins de 2 minutes : le Worker n'est pas redemandé (une page vue appelait le Worker à chaque fois pour le lien « Événements » ; quota Cloudflare partagé), `refresh()` passe outre. Jamais en admin. Connexion vers le Worker ouverte d'avance (`preconnect`, `nuxt.config.ts`). Tests : `tests/playwright/agenda-cache-visite.spec.ts`. Le Worker vérifie les tokens Firebase de son propre projet OU du projet `eglise-cieux-ouverts` (les deux sites partagent l'auth admin mais utilisent des projets Firebase distincts).

- **Gestion admin** (bouton "📅 Événements" → `components/admin/EventManager.vue`) : CRUD complet (création/édition/suppression), récurrence (hebdo, bimensuel, mensuel même date, mensuel même jour de semaine), exceptions (annulation ou déplacement d'une occurrence), upload d'images.
- **Date de fin** (`end_date`, moteur unique `utils/churchEvents.js`, partagé par le site public et l'aperçu « prochaines dates » de l'admin) : un événement ponctuel disparaît des listes « à venir » le lendemain de sa date de fin ; pour un événement récurrent, `end_date` est la **fin de la série** — aucune occurrence générée après. Une `end_date` antérieure ou égale à `start_date` sur un récurrent est ignorée (valeur pré-remplie du formulaire, pas une fin de série). L'agenda garde l'historique des mois passés.
- **Page `/agenda`** (`pages/agenda.vue`) : vues Mois, Prochain, Cartes, Ordre du jour, Semaine, chacune expliquée par une phrase sous les boutons. « Cartes » et « Ordre du jour » ne montrent que ce qui n'est pas terminé (heure comprise, `estTermine`), sur tout l'avenir (pas de choix de mois), avec les mêmes regroupements (« Ordre du jour » : jour après jour d'après la prochaine date, un récurrent une seule ligne avec son rythme) ; le calendrier garde le passé, grisé. Cartes : **tous** les événements à venir, sans limite de mois ni flèches de période, une carte par événement (`regrouperCartes`) — un rendez-vous régulier n'y figure qu'une fois, avec son rythme — les fiches portant le même événement (`cleEvenement` : même titre sans emoji ni numéro de session, ex. une série le mardi + une le jeudi, ou « #1/#2/#3 ») sont réunies ; une série montre son rythme (`libelleRecurrence`), des sessions datées une à une montrent leurs dates (« Session N » si le titre la numérote). Vrais doublons (même événement, même jour, même heure) retirés dès `buildEventList` (`sansDoublons`). Images via `components/ImageAgenda.vue` : place 16:9 réservée, affichée une fois téléchargée et décodée, en fondu ; affiches des prochains événements préchargées. Sur téléphone, toucher un jour montre directement l'affiche de chaque événement. **Au clavier** : pastilles du calendrier et titres des cartes, de « Prochain » et de « Ordre du jour » sont de vrais boutons ; boutons de vue en `aria-pressed` ; titre de liste masqué (`h2.sr-only`) pour une hiérarchie de titres continue ; la fenêtre d'un jour est un `dialog` (focus sur « Fermer », Échap, focus rendu) et `EventModal` fait de même, y compris monté déjà ouvert (`watch` `immediate`). **Couleur d'événement** : texte blanc dessus ou titre de cette couleur passent par `couleurLisible` (foncée juste assez pour 4,5:1, inchangée si elle suffit), le liseré garde la couleur choisie ; couleurs automatiques des pastilles assez foncées pour du texte blanc. Tests : `tests/playwright/agenda-cartes.spec.ts`, `tests/playwright/agenda-clavier.spec.ts`, `tests/unit/church-events.spec.ts`.
- **Abonnement au calendrier (flux iCal)** : `https://www.cieuxouverts.bzh/agenda.ics` (`server/routes/agenda.ics.ts`, générateur `utils/agendaIcs.js`), public, généré à chaque demande depuis le Worker (même liste et mêmes règles que `/agenda` : agenda Cieux Ouverts seulement, fin de série, exceptions) — un événement ajouté, modifié ou annulé dans l'admin suit sans rien régénérer. Copie gardée 5 min par isolat, `Cache-Control: public, max-age=3600`, `Access-Control-Allow-Origin: *`, `text/calendar; charset=utf-8`. UID stable `evenement-<id>@cieuxouverts.bzh`, horaires `TZID=Europe/Paris` + `VTIMEZONE`, sans heure de fin : 2 h, sans heure : journée entière. Séries en `RRULE` (hebdomadaire, toutes les N semaines, nᵉ jour du mois, même jour du mois ≤ 28), annulations en `EXDATE`, déplacements en `RECURRENCE-ID`, fin de série en `UNTIL` ; autres règles (« | », 29-31 du mois) en occurrences individuelles sur 12 mois. Fiche annulée en entier : `STATUS:CANCELLED`. Un événement reste 30 jours après sa fin. Worker injoignable : **503, jamais un calendrier vide** (il viderait l'agenda des abonnés). Page `/agenda` : en bas de page, un bloc discret « Ajouter tout l'agenda à mon calendrier » (une phrase d'explication, « Google Agenda » et « iPhone, Mac, Outlook » en `webcal://` ; le bouton de la fenêtre d'événement s'appelle « Ajouter cet événement à mon agenda ») (`calendar.google.com/calendar/render?cid=webcal…`), sans JavaScript. Le service worker ne touche pas aux `.ics`. Tests : `tests/unit/agenda-ics.spec.ts`, `tests/playwright/agenda-abonnement.spec.ts`.
- **Copier / ajouter à son agenda** (fenêtre d'un événement de `/agenda`, `utils/partagerEvenement.js`) : « 📋 Copier » met dans le presse-papiers un texte prêt pour un SMS (titre, rythme, date, heure, lieu, prochaines dates, description en texte brut, lien, adresse de l'agenda) ; « 📆 Ajouter cet événement à mon agenda » télécharge un `.ics` (une séance par prochaine date, jusqu'à 8, heures de Paris, 1 h par défaut, journée entière sans heure). Vue **Semaine** : « 📋 Copier la semaine » copie les événements de la semaine affichée, jour après jour et par heure (`texteSemaine`). Tout dans le navigateur : aucun appel réseau, aucun quota Cloudflare. Textes des boutons en dur (la page agenda n'est pas en blocs). Tests : `tests/unit/partager-evenement.spec.ts`, `tests/playwright/agenda-partage.spec.ts`.
- **Affiches automatiques** (modèles dans `utils/posterTemplates.js`) : une fiche d'agenda dont l'image est le **fond d'un modèle** (`image_url = /affiches/modeles/<id>.jpg`, fond sans date ni heure recomposé depuis les calques du PowerPoint Canva « Annonces Présentation.pptx » — pas d'effacement automatique) a **une affiche par séance** : la date (« Vendredi 25 décembre ») et l'heure de début (« 19H30 », « 20H ») de chaque occurrence sont écrites dans le style d'origine, à l'affichage, dans le navigateur (canvas 1600×900 → adresse `blob:` mise en cache par modèle + date + heure, `afficheSeance`). Rien à refaire chaque mois ; un changement d'heure dans la fiche se répercute partout. Utilisé par `ImageAgenda.vue` (props `date`/`heure` : agenda, cartes, fenêtres, `EventImageSlider`), le bloc Prochains événements et la salle VR ; jamais le fond seul : cadre vide pendant la génération et au rendu serveur, pas de préchargement. Un site qui ignore le mécanisme (Bras Ouverts) montre le fond seul, titre et logo lisibles. Admin (📅 événements) : bouton « Affiche automatique » à côté de « Téléverser » (modèle proposé d'après le titre, aperçu de la prochaine séance, « Utiliser cette affiche ») ; une fiche déjà en affiche automatique le signale avec l'aperçu. Polices libres (OFL) servies depuis `public/fonts/affiches/` : DM Sans 700 (date) et Lexend 800 (heure, à la place de Telegraf, payante) — les textes en polices payantes restent figés dans le fond. Fonds exclus de l'onglet « Images du site » (`scripts/generate-site-images.mjs`). Modèles : Soirée Cieux Ouverts (date + heure), **Soirée Cieux Ouverts — rythme** (`soiree-cieux-ouverts-rythme`, même fond, écrit le rythme de la fiche « Chaque dernier vendredi du mois » + l'heure : l'affiche générique ; jamais proposé d'office, à choisir dans la liste), et seize modèles tirés des autres affiches du PowerPoint (fonds recomposés sans le texte qui change, titres fixes gardés dans le fond) : **Réunion de prières**, **Autel de louanges** (rythme + heure) et sa variante **Autel de louange — date** (jamais proposée d'office), **École du disciple**, **Célébration** (rythme), **Agape**, **Sentin-Elles** (jour de la semaine et heure dans les deux étiquettes, texte penché comme l'original : `angle`), **Jeûne & prières** (jour et mois), **Soirée de prières pour les malades** (« 26 SEPTEMBRE » et « ACCUEIL 20H ») **Café-ciné** (date et heure), puis les rendez-vous réguliers **Chemin de liberté**, **Groupe de marche** (date + heure et étiquette du rythme), **Funny Time** et **Testimony Time** (« DIM. » + date, penchés et en italique simulé : `angle`, `inclinaison`), **Explorateurs Time** et **Les fondements de la foi** (rythme + heure). Les textes d'origine absents de la fiche (« Dès février : », « 19 • 20 • 21 ») ne sont pas repris. Les zones en majuscules se calent sur la ligne de base (`base`) pour qu'un accent (« DÉCEMBRE ») ne les décale pas. Leur texte variable est « rythme • heure » (`Chaque jeudi • 19H30`), ou la date de la séance si la fiche n'a pas de rythme ; polices libres Bebas Neue, Montserrat et Crimson Pro en plus de DM Sans (`public/fonts/affiches/`, licences OFL à côté ; zones centrées via `alignement`). Le modèle est proposé d'après le titre de la fiche (`motsCles`). Enfin **« Tout événement »** (`evenement`, proposé d'office aux fiches qui n'ont pas de modèle à elles — rendez-vous récurrents compris) qui écrit sur un fond neutre (`public/affiches/modeles/evenement.jpg`, dégradé et logo) le **titre** de la fiche (sans emoji, sur 3 lignes au plus, réduit si besoin), son **rythme** (`libelleRecurrence` : « Chaque mardi ») et la date et l'heure de la séance ; `ImageAgenda`, `EventImageSlider`, la salle VR et le bloc Prochains événements passent `titre` et `rythme` à `afficheSeance`. **Réglages par fiche** (admin, panneau « Affiche automatique ») portés par l'adresse de l'image, sans toucher au Worker : `?r=<rythme>` remplace le rythme écrit (vide : aucun rythme, la date prend sa place), `?j=0,1` annonce plusieurs jours (`CHOIX_JOURS` : décalages par rapport à la séance). Affiche à deux jours mais une fiche par jour dans l'agenda : « Ce jour et le lendemain » sur la fiche du premier jour, « La veille et ce jour » sur celle du second ; les deux affichent « Vendredi 19 et samedi 20 mars » et le diaporama d'accueil n'en garde qu'une (`utils/diaporama.js`, mêmes textes d'affiche = même slide). Modèle **« Tout événement — prochaine date »** (`evenement-date`, même fond copié, écrit la date de la séance au lieu du rythme ; jamais proposé d'office). Fonctions : `reglagesAffiche`, `urlAffiche`, `textesAfficheSeance`. Tests : `tests/unit/poster-templates.spec.ts`, `tests/unit/diaporama.spec.ts`, `tests/playwright/affiches-automatiques.spec.ts` **Affiche libre — sans modèle codé** (choix « Mon image : placer date, heure… à la main », proposé d'office quand la fiche a une image téléversée et que son titre n'a pas de modèle) : n'importe quelle image devient une affiche automatique. Dans le panneau, on ajoute des zones (Date, Heure, Date et heure, Rythme, Titre), on les glisse et redimensionne à la souris ou au doigt (`components/admin/AfficheZonesEditor.vue`, pointer events + `setPointerCapture`, aperçu redessiné à chaque changement avec la prochaine séance) ; par zone : police (les cinq polices libres), couleur, alignement, majuscules/minuscules, ombre, et **cache** du texte déjà imprimé sur l'image (« 18H30 ») : couleur choisie ou prise automatiquement autour de la zone (médiane d'une bande autour, `couleurAutour`). La hauteur du cadre est celle des majuscules ; un texte trop long est réduit à la largeur du cadre. Les zones sont rangées **dans le fragment de l'adresse de l'image** (`…/uploads/x.jpg#affiche=<JSON base64url>&r=…&j=…`, `urlAfficheLibre`, `zonesLibres`, positions en fractions de l'image, valeurs bornées par `zoneLibreValide`) : le fragment n'est jamais envoyé au serveur — même fichier, même cache, **aucun appel Cloudflare en plus**, rien à changer au Worker ; `modelePourImage` renvoie un modèle `libre` construit à la volée, donc agenda, diaporama, bloc Prochains événements et salle VR le prennent sans autre code. Dessin à la taille de l'image (au plus 1600 de large) ; une image téléversée est lue par son chemin (`/api/media/uploads/…`, même origine quel que soit le domaine) ; si l'image ne peut pas être lue (autre site), l'image seule est montrée. Chaque zone peut être **inclinée** (`r`, en degrés, autour du centre du cadre, cache compris) : poignée ⟳ au-dessus de la zone choisie, aimantée sur les multiples de 15°, ou curseur et champ en degrés. Tests : `tests/unit/affiche-libre.spec.ts`, `tests/playwright/affiches-automatiques.spec.ts`.
- **Mise en évidence** (champ `color` du Worker, `couleurEvenement()` / `COULEURS_EVENEMENT` dans `utils/churchEvents.js`) : dans l'admin (📅 événements), « Mise en évidence » choisit une couleur (rouge vif pour Noël, bleu eau pour un baptême, or, violet, vert). L'événement ressort alors dans cette couleur dans toutes les vues de `/agenda` (pastille, liseré, titre, pastille de date) et dans le bloc Prochains événements. Seule une couleur hexadécimale stricte est appliquée (style en ligne) ; vide = événement ordinaire. Tests : `tests/playwright/agenda-mise-en-evidence.spec.ts`.
- **Recherche/tri/filtre** dans la modale de gestion : barre de recherche (titre, lieu, description), tri (date ↑/↓, titre A→Z), filtre par statut (tous/actifs/annulés).
- **Deux agendas, une seule base** : le Worker sert aussi l'agenda du site de l'association **Bras Ouverts** (`vbelleton/bras-ouverts-site`). Un événement Bras Ouverts porte `source = 'bras-ouverts'` ; tout le reste est à Cieux Ouverts (`agendaDe()`, `utils/churchEvents.js`). `buildEventList` filtre par agenda (`agenda`, défaut Cieux Ouverts) : un événement Bras Ouverts n'apparaît **jamais** sur ce site. Un événement peut aussi être publié sur **les deux sites** (`source = 'cieux-et-bras-ouverts'`, `AGENDA_LES_DEUX`, `visibleSur()`) : il s'affiche alors dans les deux agendas (le site Bras Ouverts lit les deux sources). Dans l'admin (📅 événements), champ « Publier sur » (site de l'église / site Bras Ouverts / les deux sites), filtre par site et badge « Bras Ouverts » ; la `source` n'est envoyée que si elle change, pour ne pas écraser une source d'import. Tests : `tests/unit/church-events.spec.ts`.
- Ne jamais créer de collection/endpoint Firestore parallèle pour les événements — un système parallèle non connecté au site public a déjà été tenté et annulé.

## Menu & Footer

- **Menu** (navigation du site) : Firestore `settings/menu`, édité via la modale de gestion du menu (voir « Éditeur admin »).
- **Changement de page depuis le menu** : le contenu de la page visée (`/api/pages/:slug`) est préchargé dès le survol, le focus ou le toucher d'un lien, et lu en différé pour tout le menu 1,5 s après l'affichage (le premier clic est alors instantané) ; une page lue il y a moins de 5 minutes est réutilisée sans nouvel appel (`utils/pageApiCache.js`, navigateur uniquement ; jamais en admin, qui lit toujours la version à jour et vide ce cache). Barre de progression en haut de l'écran si le chargement dépasse 150 ms (`NuxtLoadingIndicator`, `app.vue`), transition de page raccourcie à 0,12 s.
- **Menu jamais affiché avec ses anciens noms** : si le menu enregistré n'a pu être lu ni au rendu serveur (un nouvel essai est fait) ni encore côté client, les liens restent masqués (`menu-pending`, `SiteHeader.vue`) au lieu de montrer les libellés d'origine puis de les remplacer. Sans JavaScript, ils s'affichent quand même.
- **Menu ordinateur stable** (aucun lien ne bouge après l'affichage, `tests/playwright/menu-sans-sursaut.spec.ts`) : le lien Événements n'est retiré (réglage « masquer si aucun événement ») qu'une fois l'agenda lu et vide, jamais pendant son chargement ; chaque lien réserve la largeur de son libellé en gras (page courante) ; le logo a ses dimensions déclarées pour que sa place soit gardée avant son arrivée.
- **Footer** (bandeau bas de chaque page) : Firestore `settings/footer` — si le document n'existe pas (`props: null`), le site retombe sur `BLOCK_TYPES.footer.defaults` (`utils/blockTypes.js`). **Piège** : contrairement aux pages (toujours sauvegardées explicitement dès leur création), le footer peut tourner indéfiniment sur les defaults code sans qu'aucun admin ne l'ait jamais sauvegardé — un changement de defaults dans le code se répercute alors directement sur le site réel (déjà arrivé : neutralisation accidentelle du vrai contact en prod, corrigé).

## Formulaire de contact

`server/api/contact.post.ts` — écrit dans Firestore `contacts` + notification email via Mailjet (`server/utils/send-email.ts`, si `NUXT_MAILJET_API_KEY`, `NUXT_MAILJET_API_SECRET` et `NUXT_MAILJET_FROM_EMAIL` sont configurés ; destinataires réglés dans ⚙️ Config, qui affiche aussi si l'envoi est actif d'après `/api/health` et propose un bouton « Envoyer un email de test » renvoyant la vraie raison d'un refus Mailjet, `POST /api/settings/test-email`, admin seulement). Rate-limité (3 requêtes / 15 min / IP, en mémoire — reset à chaque cold start serverless). Retourne un 503 explicite si les credentials serveur Firestore manquent (comportement volontaire, pas une erreur silencieuse). Le composant affiche `e.data.message` (message métier explicite), pas `e.data.statusMessage` (texte HTTP générique type "Server Error").

- **Champ newsletter** (`checkbox` dans le formulaire) : booléen capturé lors de la soumission, stocké en Firestore `contacts/{id}` (champ `newsletter`). Permet aux visiteurs de s'abonner directement via le formulaire contact.
- **Email de destination configurable** : l'adresse qui reçoit les notifications est stockée en Firestore `settings/config` (champ `contactEmail`), modifiable en admin via le bouton «⚙️ Config». Fallback variable d'env `CONTACT_EMAIL` en dev. Utilise ce champ si défini, sinon fallback défaut.

- **Envoi sans JavaScript** : les formulaires de contact et d'inscription Alpha portent `action="/api/contact" method="post"`. Avec JS, `@submit.prevent` garde l'envoi par `$fetch`. Sans JS, le navigateur poste le formulaire (urlencoded) et le serveur répond par une redirection 303 vers la page d'origine (`?envoi=<code>&formulaire=contact|alpha#ancre`, chemin interne uniquement), que `composables/useEnvoiSansJs.js` relit pour afficher succès ou erreur dès le rendu serveur. Anti-robot propre à ce chemin : champ piège rempli, ou envoi moins de 3 s après l'affichage (`ouvert`, heure du rendu serveur), donne une fausse confirmation sans rien enregistrer.

Messages visibles dans l'admin via le bouton toolbar « 📬 Messages » (badge = nombre non lus) — liste en lecture seule (`GET /api/contacts`, admin-only) avec un simple bascule lu/non lu (`PUT /api/contacts/:id`, champ `status`). Volontairement pas de réponse/reply gérée depuis l'admin : le mail de l'expéditeur est un lien `mailto:` cliquable, rien de plus.

## Animations

CSS `animation-timeline` natif (scroll-driven), fallback IntersectionObserver pour Safari/navigateurs non supportés. Deux stratégies déclarées par bloc (`animations` dans `BLOCK_TYPES`) : `wrapper` (PageRenderer gère l'animation) et `internal` (le bloc gère la sienne en interne, ex. `aspirations`, `nousRejoindre`, `rejoins`). Le travail d'animation vit entièrement dans le code des composants — jamais dans Firestore, donc jamais perdu par une corruption de données de page.

## Pièges de sauvegarde et de stabilité admin (causes racines corrigées)

Ces bugs ont causé des pertes de contenu réel ou des blocages de l'admin en prod — corrigés, mais les mécanismes valent d'être compris avant de toucher au code de sauvegarde/auth :

- **Sauvegarde croisée entre pages** : `saveToServer()` (`AdminToolbar.vue`) combinait `props.pageSlug` (piloté par la route, se met à jour immédiatement à la navigation) avec `localBlocks.value` (composable partagé, mis à jour de façon asynchrone). Une sauvegarde différée (debounce 3s) qui se déclenchait après un changement de page écrivait encore le contenu de l'ancienne page, mais sur le slug de la nouvelle. Corrigé par un garde-fou comparant `localBlocksPage` à `props.pageSlug` avant toute écriture.
- **Reload forcé en sortant du bfcache (retour d'onglet)** : un listener `pageshow` rechargeait systématiquement la page à la restauration depuis le cache navigateur, sans exception pour le mode admin — perdait silencieusement les modifications non sauvegardées en changeant d'onglet puis en revenant. Corrigé (`plugins/deployment-check.client.ts`).
- **`normalizeBlock()`** (`lib/blocks/renderer.ts`) réapplique `BLOCK_TYPES[type].defaults` à CHAQUE rendu (pas seulement à la création) pour tout prop vide/absent — changer un default de type peut donc changer l'affichage de contenu déjà existant si ce contenu n'a jamais explicitement écrasé ce champ. C'est ce mécanisme qui a causé la neutralisation accidentelle du footer réel.
- **Crash Vue après connexion admin réelle** : `pages/admin.vue` avait un listener `onAuthStateChanged` jamais désabonné, combiné à une course entre sa navigation post-connexion (SPA) et `layouts/default.vue` (layout persistant) réagissant en parallèle au même changement de route — corrompait l'état interne de Vue, rendant l'admin totalement inerte (aucun bouton ne répondait) jusqu'à un hard refresh. Non reproductible avec le raccourci de test habituel (`?admin=true` direct) — seulement en passant réellement par `/admin`. Corrigé : cleanup du listener + rechargement complet (`window.location.href`) au lieu de navigation SPA après connexion.

## Espace membre

**Page `/membre`** (`pages/membre.vue`, slug réservé dans `HARDCODED_SLUGS`) — espace personnel des membres, distinct de l'admin. **Désactivé par défaut** : réglage « Activer l'espace membre (comptes) » dans ⚙️ Config (`espaceMembre` de `settings/config`). Désactivé, le lien du SiteHeader disparaît, `/membre` redirige vers l'accueil (`middleware/espace-membre.ts`), l'agenda n'affiche plus rien de personnel et « Je postule ! » du bloc Louange mène à `/contact`. Activé :

- **Auth membre** : Firebase Auth du projet `eglise-cieux-ouverts`, email/mot de passe uniquement (connexion Google retirée) — connexion + création de compte + reset. Composable `useMemberAuth.ts` (refs singleton module-scope, pattern `useAdmin`). Le Worker eglise-app associe/auto-crée le membre par email (`getMemberFromRequest`). Lien « Espace membre » dans le SiteHeader (devient `👤 Prénom` connecté).
- **Confirmation de l'adresse** : un lien est envoyé à la création d'un compte (membre ou admin). Tant que l'adresse n'est pas confirmée, `ConfirmerAdresse.vue` s'affiche sur `/membre` et en mode admin, car le Worker eglise-app refuse les adresses non confirmées.
- **Ressources partagées** : liste des ressources ciblées vers le membre (partagées depuis la SPA admin eglise-app, vue `/resources` — ciblage tous/équipe/groupe de maison/membres, snapshot des destinataires au partage). Ouvrir une ressource **logge automatiquement la consultation** (`POST /api/member/resources/:id/access` : première/dernière consultation + compteur) puis ouvre l'URL. L'admin voit « consulté par X/Y » avec détail par membre ; un **digest email quotidien** (cron 8h du Worker, Resend → `ADMIN_EMAIL`, marqueur `digested_at`) récapitule les nouvelles consultations (+ push FCM admins si configuré).
- **Demandes & candidatures** : table D1 `participation_requests` (`kind` = `admin_request` | `candidacy`). L'admin envoie une demande ciblée (« peux-tu chanter dimanche ? ») que le membre accepte/refuse depuis `/membre` (accepter avec `event_id` → participation `present`) ; le membre postule aux postes du bloc `louange`, l'admin tranche dans la vue `/requests` d'eglise-app.
- **Agenda personnel** : le membre connecté voit ses événements surlignés (`.event-mine`, ⭐) dans `/agenda` et indique sa présence (Présent/Peut-être/Absent) depuis la modale d'événement — table D1 `church_event_participants` (occurrence par date pour les récurrents). Badge « X/Y confirmés » + modale participants côté admin (ChurchEvents.vue d'eglise-app).
- **Bloc `louange`** : postes ouverts (tableau `positions`) avec bouton « Je postule ! » (redirige vers `/membre` si déconnecté, candidature dédupliquée sinon).
- **Proxies Nuxt** `server/api/member/*` : forwardent le Bearer vers le Worker en prod ; en test (`PW_TEST=1`), branche mock `server/utils/member-mock.js` (reset dédié `POST /api/reset-member-mock`, **séparé** du reset global pour éviter les courses entre fichiers de spec parallèles). Tests : `tests/playwright/membre-espace.spec.ts` (un seul fichier, volontairement — exécution séquentielle).

## Intégration eglise-app (backend partagé)

**Repo séparé** : `/Users/vic/Projects/eglise-app` (Worker Cloudflare + D1). Les deux sites partagent l'**authentification Firebase** (deux projets distincts `eglise-app-b81b0` et `eglise-cieux-ouverts`, mais auth mutuelle via tokens `Bearer`). eglise-app expose plusieurs ressources :

- **Événements** (`/api/church-events`, D1 table `church_events`) — voir section « Événements » ci-dessus.
- **Membres** (`/api/members`, D1 table `members`) — liste des membres avec pagination, recherche, filtrage par équipe (`teams`). Accessible via `GET /api/members?page=1&size=25&q=...&teamId=...` en passant un token Firebase Bearer. Retourne les champs : `id`, `first_name`, `last_name`, `email`, `phone`, `birth_date`, `membership_type`, `role`, `teams` (array), + champs RGPD (`consent_*`). Admins voient tous les champs ; members et autres rôles voient une version réduite (exclusion des champs sensibles : `birth_date`, `baptism_date`, `notes`, `pco_*`, `consent_*`, `data_origin`, `gdpr_*`). Rôles/permissions définis en `src/auth.js` : `admin` (accès total), `editor` (peut modifier), `scheduler`, `music_director`, `tech_director`, `member`, `volunteer`, `viewer` (lecture seule ou réduite).
- **Proxy local** (`server/api/members.get.ts` sur eglise-cieux-ouverts) — le site envoie son token Bearer à eglise-app, l'app retourne les membres bruts. Composable `useMembers()` (`composables/useMembers.ts`) encapsule le fetch avec pagination et filtres côté client.

## Application installable (PWA)

- **Installation** : manifeste `public/manifest.webmanifest` (nom « Cieux Ouverts », icônes `favicon-192/512` + versions `maskable`, couleur `#064886`). Chrome/Android proposent l'installation ; le bandeau `components/InstallAppBanner.vue` (au-dessus du pied de page, hors admin) offre un bouton « Installer », ou sur iPhone/iPad explique Partager → « Sur l'écran d'accueil ». Masquable (« × », mémorisé sur l'appareil), absent une fois l'app installée.
- **Hors ligne** : service worker `public/sw.js`, enregistré par `plugins/pwa.client.ts`. Réseau d'abord pour le HTML et les lectures publiques (`/api/pages`, `menu`, `footer`, `settings`, agenda du Worker) — le cache n'est qu'un repli, la fraîcheur du contenu ne change pas. Bundles `/_nuxt/*` et images servis depuis le cache. Une page jamais visitée affiche `public/offline.html`.
- **Admin exclu** : jamais servi depuis le cache (`/admin`, `?admin=true`, `preview-inner`, onglet signalé en mode admin, requêtes authentifiées, tout ce qui n'est pas GET).
- **Notifications push** : étudiées, non retenues pour l'instant (octobre 2026). Possibles plus tard sans refaire la base (Web Push, abonnements à stocker, écran d'envoi admin ; sur iPhone seulement si l'app est installée).

## Sans JavaScript

Le site reste utilisable JavaScript désactivé, sans demander de l'activer sauf là où rien ne peut le remplacer. Mécanisme : `<html class="no-js">`, classe retirée par un script de tête avant le premier affichage (`nuxt.config.ts`) ; tous les replis sont dans `assets/css/no-js.css`. Utilitaires : `.nojs-only` (affiché seulement sans JS, présent dans les deux rendus pour éviter tout écart d'hydratation — pas de `<noscript>` dans les composants) et `.js-only` (l'inverse).

- **Contenu** : animations d'entrée et révélations au défilement forcées dans leur état final ; bloc Aspirations replié quand le navigateur ne gère pas les animations pilotées au scroll (Firefox).
- **Menu** : visible sur ordinateur même si le menu enregistré n'a pas été lu ; sur téléphone le ☰ devient un lien vers `#mobile-navigation`, ouvert par `:target` (CSS seul).
- **Formulaires** contact et Alpha : envoyés par le serveur (voir Formulaire de contact).
- **Agenda / bloc Événements** : chargés par le navigateur depuis le Worker, donc impossibles sans JS : un message renvoie aux horaires du pied de page et à `/contact` au lieu d'un « Chargement… » éternel (`MessageAgendaSansJs.vue`).
- **Vidéo YouTube, carte** : un lien ouvre la vidéo sur YouTube / la carte dans un nouvel onglet.
- **Carrousels** (Témoignages, Activités) : flèches et pastilles retirées, barre de défilement rendue.
- **Connexion** (espace membre, admin) : Firebase s'exécute dans la page, seul cas où l'on explique que JS est nécessaire (`MessageConnexionSansJs.vue`).

Couvert par `tests/playwright/sans-javascript.spec.ts`.

## Tests

- `tests/schema-driven/` (config `playwright.unit.config.ts`) — tests génériques par schema (SSR, admin, responsive, a11y, intégrité) + specs dédiées par bloc.
- `tests/playwright/` (config `playwright.config.ts`) — E2E (parcours admin, navigation, auth, formulaire, événements, etc.).
- Mode mock (`PW_TEST=1`) : toutes les lectures/écritures Firestore passent par `server/utils/firestore-mock.js` (RAM, reset via `resetMock()`), jamais la vraie base. Contacts, settings, commentaires, et contacts passent par le mock — les membres n'existent que via le proxy (eglise-app réel, même en test, ou fallback mock si l'API est indisponible).

## Déploiement

Push sur `main` → déploiement automatique Cloudflare Pages (`eglise-cieux-ouverts.pages.dev`). Voir CLAUDE.md pour les détails opérationnels (Node version, commandes, cache, environnements).

## Features demandées (roadmap)

### ✅ Comptes membres, ressources ciblées, suivi de consultation — implémentés (juillet 2026)

Voir la section « Espace membre » ci-dessus. Réalisation vs plan initial :

- Page membre : `/membre` (pas `/ressources`), tables D1 `resources` + `resource_recipients` (pattern `message_recipients`, pas de table `resource_access` séparée — le suivi vit sur la ligne destinataire : `first_accessed_at`, `last_accessed_at`, `access_count`, `digested_at`), vue admin `ResourcesList.vue` (pas `ResourcesView.vue`), composable `useMemberAuth` (pas de store Pinia).
- Alertes : digest email quotidien via le cron du Worker (pas d'email temps réel par consultation), badge « consulté par X/Y » dans la SPA admin.
- En plus du plan : demandes de participation/candidatures (`participation_requests`), agenda personnel avec présence (`church_event_participants`), bloc CMS `louange`, envoi d'emails aux groupes de maison.

## Incohérences détectées (à corriger)

Cette section suit le pattern de documentation des projets open source comme PayloadCMS et Directus : chaque inconsistence est catégorisée par impact et complexité.

### 🐛 Bugs fonctionnels (priorité haute)

| Champ/Propriété | Impact | Bloc(s) concerné(s) | Détails |
|-----------------|--------|---------------------|---------|
| `visibility` | ✅ Corrigé | `BlockStats.vue`, `BlockQuote.vue`, `BlockFooter.vue` | `visibilityClasses` appliqué sur la racine de chaque composant (pattern BlockRichText). Indispensable pour le footer, rendu hors PageRenderer (`layouts/default.vue`) — pour les blocs de page, le wrapper PageRenderer l'appliquait déjà. Testé dans `tests/playwright/visibility-device.spec.ts`. |
| `richtext` (éléments additionnels) | ✅ Corrigé | `FieldElements.vue` | Bouton `+ Texte HTML` ajouté, avec placeholder `<p>Nouveau contenu HTML...</p>` à la création. |

### 🐛 Bugs de rendu inline (priorité haute)

| Champ/Propriété | Bloc(s) concerné(s) | Détails |
|-----------------|---------------------|---------|
| `questionSize`/`answerSize` | `BlockFaq.vue` | ✅ Corrigé : style conditionnel (`item.questionSize ? { fontSize: ... } : {}`) — aucun style inline émis quand le champ n'est pas défini. |

### 🔧 Actions recommandées

1. ✅ **Uniformiser `visibility`** : `visibilityClasses` ajouté dans `BlockStats.vue`, `BlockQuote.vue`, `BlockFooter.vue`
2. **Centraliser `minHeight`** : Déplacer la logique depuis `AdminToolbar.vue` vers `utils/designDefaults.js`
3. **Documenter les champs inactifs** : Soit les implémenter, soit les retirer du schema, soit les marquer comme "non fonctionnel" dans la UI
4. ✅ **Ajouter le bouton "+ Texte HTML"** dans `FieldElements.vue` — fait
5. ✅ **Appliquer `fieldFonts`/`fieldFontSizes` au texte du Spacer** — en place sur `.spacer-text`
6. ✅ **Vérifier l'animation des blocs Stats et Quote** — `animClass` appliqué dans les composants, cohérent avec le wrapper PageRenderer

### ✅ TODO - Vérification des éléments modifiables

| TO DO | Bloc/Fichier | Type | Priorité | État |
|-------|--------------|------|----------|------|
| Ajouter `visibilityClasses` computed dans BlockStats.vue | `components/blocks/BlockStats.vue` | Bug | Haute | ✅ Fait |
| Ajouter `animClass` dans BlockStats.vue | `components/blocks/BlockStats.vue` | Bug | Haute | ✅ Fait |
| Ajouter `visibilityClasses` computed dans BlockQuote.vue | `components/blocks/BlockQuote.vue` | Bug | Haute | ✅ Fait |
| Ajouter `animClass` dans BlockQuote.vue | `components/blocks/BlockQuote.vue` | Bug | Haute | ✅ Fait |
| Ajouter `visibilityClasses` computed dans BlockFooter.vue | `components/blocks/BlockFooter.vue` | Bug | Haute | ✅ Fait |
| Appliquer `fieldFontStyle()` sur texte du Spacer | `components/blocks/BlockSpacer.vue` | Amélioration | Moyenne | ✅ Déjà en place (`.spacer-text`) |
| Ajouter bouton `+ Texte HTML` dans FieldElements.vue | `components/editor/FieldElements.vue` | Feature | Haute | ✅ Fait |
| Protéger `fontSize` contre `undefined` dans FAQ | `components/blocks/BlockFaq.vue` | Bug | Haute | ✅ Fait |
| Examiner `animations: "wrapper"` vs réel pour Stats/Quote | `utils/blockTypes.js`, composants | Design | Basse | ✅ Vérifié : wrapper PageRenderer + classes internes cohérents |

## 📐 Fonctionnalités de modification disponibles par bloc (sidebar)

Cette section documente ce qui peut être modifié depuis la sidebar pour chaque bloc, basé sur l'analyse de la cohérence `schema` → `props` → `template`.

### Bloc Hero (`hero`)
| Champ | Modifiable depuis sidebar | Appliqué au rendu | Tests |
|-------|--------------------------|-------------------|-------|
| image | ✅ | ✅ | ✅ |
| nameImage | ✅ | ✅ | ✅ |
| height | ✅ | ✅ | ✅ |
| overlay | ✅ | ✅ | ✅ |
| overlayColor | ✅ | ✅ | ✅ |
| overlayText | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| showButton | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |
| fontWeight | ✅ | ❌ Non applicable (pas de champ fontWeight dans schema) | N/A |
| **Note** | Aucun champ avec `sizable` dans les sous-éléments (pas de tableau) | | |

### Bloc Bienvenue (`bienvenue`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| subtitle | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ (titre seulement) | ✅ |

### Bloc Rejoins (`rejoins`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| subtitle | ✅ | ✅ | ✅ |
| location | ✅ | ✅ | ✅ |
| backgroundGradient | ✅ | ✅ | ✅ |
| horaires[] | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |
| **Note** | Animation `internal` (cercles qui bougent) | | |

### Bloc Aspirations (`aspirations`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| items[] | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ❌ Pas de contrôle pour items individuels | |
| **Note** | Animation `internal` avec cercles | | |

### Bloc Nous rejoindre (`nousRejoindre`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| link | ✅ | ✅ | ✅ |
| backgroundGradient | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |
| **Note** | Animation `internal` avec cercles | | |

### Bloc Vision (`vision`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| label | ✅ | ✅ | ✅ |
| quote | ✅ | ✅ | ✅ |
| ctaText | ✅ | ✅ | ✅ |
| ctaLink | ✅ | ✅ | ✅ |
| backgroundGradient | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |

### Bloc FAQ (`faq`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| subtitle | ✅ | ✅ | ✅ |
| items[].question | ✅ | ✅ | ✅ |
| items[].answer | ✅ | ✅ | ✅ |
| items[].questionSize | ✅ | ✅ Style conditionnel (rien si undefined) | ✅ |
| items[].answerSize | ✅ | ✅ Style conditionnel (rien si undefined) | ✅ |
| openFirst | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ (top-level) | ✅ | ✅ |
| **Note** | Les sous-champs ont un contrôle `sizable` mais pas `fieldFonts`/`fieldFontSizes` | | |

### Bloc Stats (`stats`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| items[] | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ `animClass` + `isTriggered` (pattern BlockRichText) | ✅ `visibility-device.spec.ts` |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |

### Bloc Quote (`quote`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| quote | ✅ | ✅ | ✅ |
| author | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ `animClass` + `isTriggered` (pattern BlockRichText) | ✅ `visibility-device.spec.ts` |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |

### Bloc Galerie (`gallery`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| images[] | ✅ | ✅ | ✅ |
| columns | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |

### Bloc Spacer (`spacer`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| height | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| text | ✅ | ✅ | ✅ |
| image | ✅ | ✅ | ✅ |
| contentAlign | ✅ | ✅ | ✅ |
| contentVerticalAlign | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ Appliqué sur `.spacer-text` via `fieldFontStyle` | ✅ |
| fontSize | ✅ | ✅ Appliqué sur `.spacer-text` | ✅ |
| **Note** | Non appliqué sur l'image (`<img>`) : une police n'a aucun effet sur une image | | |

### Bloc Texte/Image (`textImage`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| subtitle | ✅ | ✅ | ✅ |
| body | ✅ | ✅ | ✅ |
| image | ✅ | ✅ | ✅ |
| reverse | ✅ | ✅ | ✅ |
| visualStyle | ✅ | ✅ | ✅ |
| ctaText | ✅ | ✅ | ✅ |
| ctaLink | ✅ | ✅ | ✅ |
| buttons[] | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |

### Bloc Équipe (`equipe`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| subtitle | ✅ | ✅ | ✅ |
| members[].name | ✅ | ✅ | ✅ |
| members[].role | ✅ | ✅ | ✅ |
| members[].photo | ✅ | ✅ | ✅ |
| members[].description | ✅ | ✅ | ✅ |
| columns | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |
| **Note** | Les sous-champs ne bénéficient pas de `fieldFonts` individuels | | |

### Bloc Vidéo (`youtube`)
Côté visiteur, le bloc affiche d'abord la vignette YouTube et un bouton ▶ ; le vrai lecteur (`youtube-nocookie.com`, ~1 Mo de JavaScript) ne se charge qu'au clic, ce qui évite le cadre blanc de plusieurs secondes sur `/messages` (`tests/playwright/youtube-facade.spec.ts`). L'admin garde le lecteur réel.

| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| videoId | ✅ | ✅ | ✅ |
| title | ✅ | ✅ | ✅ |
| backgroundColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |

### Bloc Image pleine largeur (`fullWidthImage`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| src | ✅ | ✅ | ✅ |
| alt | ✅ | ✅ | ✅ |
| height | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ❌ Absent des props | - | N/A |
| fontSize | ❌ Absent des props | - | N/A |
| **Note** | Pas de props `fieldFonts`/`fieldFontSizes` - le texte alternatif ne peut pas être stylisé via sidebar | | |

### Bloc Footer (`footer`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| email | ✅ | ✅ | ✅ |
| schedule | ✅ | ✅ | ✅ |
| address | ✅ | ✅ | ✅ |
| bgColorStart/Mid/End | ✅ | ✅ | ✅ |
| bgColorMobileStart/End | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |
| titleFontSize | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| titleBoldStart/End | ✅ | ✅ | ✅ |
| **Design** | | | |
| animation | ❌ Absent du schema | - | N/A (animation intern via shutter) |
| **Note** | Le footer a `animations: "internal"` et utilise `useAnimatedElements` pour l'animation d'entrée, pas le champ `animation` wrapper. **Problème : `visibility` non appliqué.** | | |

### Bloc Contact (`contact`)
| Champ | Modifiable | Appliqué | Tests |
|-------|-----------|----------|-------|
| title | ✅ | ✅ | ✅ |
| addressTitle | ✅ | ✅ | ✅ |
| addressLine | ✅ | ✅ | ✅ |
| image | ✅ | ✅ | ✅ |
| mapEmbedUrl | ✅ | ✅ | ✅ |
| backgroundGradient | ✅ | ✅ | ✅ |
| showQuestions | ✅ | ✅ | ✅ |
| showSocials | ✅ | ✅ | ✅ |
| textColor | ✅ | ✅ | ✅ |
| animation | ✅ | ✅ | ✅ |
| **Design** | | | |
| fontFamily | ✅ | ✅ | ✅ |
| fontSize | ✅ | ✅ | ✅ |

### Éléments additionnels (`FieldElements.vue`)
| Type | Ajoutable depuis sidebar | Contrôles disponibles | Notes |
|------|-------------------------|---------------------|-------|
| text | ✅ `+ Texte` | Police, taille, texte, animation, position | |
| image | ✅ `+ Image` | URL, alt, animation, position | |
| button | ✅ `+ Bouton` | Texte, lien, animation, position | |
| richtext | ✅ `+ Texte mis en forme` | Police, taille, HTML, animation, position | Placeholder `<p>Nouveau contenu HTML...</p>` à la création |

### 🐛 Incohérences Schema vs Rendu (priorité haute)

| Bloc | Champ Schema | Présence dans composant | Détails |
|------|-------------|------------------------|---------|
| Tous | `fieldFonts` / `fieldFontSizes` | ✅ | Tous les blocs récents l'acceptent, mais les champs texte dans les tableaux (activities.items[].title, faq.items[].question) n'ont pas accès à la police/taille par champ. |
| `BlockStats.vue` | `animation` | ✅ Prop | ✅ Corrigé : `animClass` + `isTriggered` appliqués sur la `<section>` (pattern BlockRichText). |
| `BlockQuote.vue` | `animation` | ✅ Prop | ✅ Corrigé : idem Stats. |
| `BlockFooter.vue` | `animation` | ❌ Absente | Schema n'a pas de champ `animation`, mais le composant a `animation: "none"` en default. Animation gérée via `animations: "internal"` et `useAnimatedElements`. |
| `BlockSpacer.vue` | `fieldFonts` / `fieldFontSizes` | ✅ Props | ✅ Appliqués sur `.spacer-text` via `fieldFontStyle`. |
| `BlockFullWidthImage.vue` | `fieldFonts` / `fieldFontSizes` | ❌ Absents | Pas de props `fieldFonts`/`fieldFontSizes`. Le texte alternatif ne peut pas être stylisé. |

### 📋 Ce qui manque pour une cohérence complète des éléments modifiables

Pour que **tous les éléments affichés dans la sidebar soient modifiables** de manière uniforme sur n'importe quelle page, il faut ajouter :

#### Dans `components/blocks/BlockStats.vue`
| Élément manquant | Ligne à modifier | Action requise |
|------------------|-----------------|--------------|
| `:class="visibilityClasses"` | Ligne 2 | Ajouter computed `visibilityClasses` + `:class="[visibilityClasses]"` dans le `<section>` |
| Animation wrapper | Ligne 2 | Ajouter `animClass` et `:class="animClass"` comme dans les autres blocs |

#### Dans `components/blocks/BlockQuote.vue`
| Élément manquant | Ligne à modifier | Action requise |
|------------------|-----------------|--------------|
| `:class="visibilityClasses"` | Ligne 2 | Ajouter computed `visibilityClasses` + `:class="[visibilityClasses]"` dans le `<section>` |
| Animation wrapper | Ligne 2 | Ajouter `animClass` et `:class="animClass"` comme dans les autres blocs |

#### Dans `components/blocks/BlockFooter.vue`
| Élément manquant | Ligne à modifier | Action requise |
|------------------|-----------------|--------------|
| `:class="visibilityClasses"` | Ligne 4 | Ajouter computed `visibilityClasses` + `:class="[visibilityClasses]"` dans le `<footer>` |

#### Dans `components/blocks/BlockSpacer.vue`
| Élément manquant | Ligne à modifier | Action requise |
|------------------|-----------------|--------------|
| `fieldFontStyle()` sur texte/image | Ligne 9 | Appliquer `:style="fieldFontStyle(fieldFonts, 'text', fieldFontSizes)"` sur `.spacer-text` et `.spacer-img` |

#### Dans `components/editor/FieldElements.vue`
| Élément manquant | Ligne à modifier | Action requise |
|------------------|-----------------|--------------|
| Bouton `+ Texte HTML` | Ligne 115 | Ajouter `<button class="array-add-btn" @click="addItem('richtext')">+ Texte HTML</button>` |

#### Correction dans `components/blocks/BlockFaq.vue`
| Élément à corriger | Ligne actuelle | Action requise |
|-------------------|---------------|--------------|
| Style `fontSize: undefined` | Ligne 14, 17 | Modifier `:style="{ fontSize: item.questionSize }"` en `:style="item.questionSize ? { fontSize: item.questionSize } : {}"` |

### 🧪 Scénarios de test supplémentaires recommandés

Pour valider la cohérence complète sidebar ↔ rendu, il manque ces tests :

| Scénario | Fichier test actuel | Action |
|----------|-------------------|--------|
| Masquage d'un bloc Stats via visibility | ✅ `tests/playwright/visibility-device.spec.ts` | Vérifie `.hide-mobile` sur wrapper + section, et le masquage réel en viewport mobile |
| Masquage d'un bloc Quote via visibility | ✅ `visibility-device.spec.ts` | Idem que Stats |
| Masquage du Footer via visibility | ✅ `visibility-device.spec.ts` | Seed via `PUT /api/footer` (props.visibility), classe sur `.site-footer` |
| Animation d'entrée sur Stats | ✅ `visibility-device.spec.ts` | Vérifie `block-anim-fadeIn` sur la section interne |
| Animation d'entrée sur Quote | ✅ `visibility-device.spec.ts` | Vérifie `block-anim-slideUp` sur la section interne |
| Police personnalisée sur texte du Spacer | ❌ Manquant | Ouvrir sidebar → changer police → vérifier le style appliqué |
| Taille personnalisée sur questions FAQ | ⚠️ Partiel | Style conditionnel en place ; test dédié `undefined` non écrit |
| Ajout d'élément richtext dans canvas | ⚠️ À tester | Bouton `+ Texte HTML` ajouté — test E2E dédié non écrit |

### 🔧 Checklist de vérification

- [ ] Stats + Quote : `visibilityClasses` appliqué
- [ ] Stats + Quote : `animClass` ajouté (ou champ `animation` retiré du schema)
- [ ] Footer : `visibilityClasses` appliqué
- [ ] Spacer : `fieldFontStyle()` appliqué au texte
- [ ] FieldElements : bouton `+ Texte HTML` ajouté
- [ ] FAQ : protection contre `undefined` dans les styles inline

## 📚 Références open source

Inspiration pour la structure de documentation et les patterns de gestion des incohérences :

| Projet | Patterns pertinents |
|--------|-------------------|
| **PayloadCMS** | [Blocks Field](https://payloadcms.com/docs/fields/blocks) : Structure de blocs schema-driven avec templates |
| **Directus** | [Interfaces & Layouts](https://docs.directus.io/guides/customizing-admin-app.html) : Champs techniques vs champs visuels |
| **Sanity** | [Structure Builder](https://www.sanity.io/docs/structure-builder) : Documentation "Gotchas" pour les incohérences attendues |
| **Builder.io** | [Custom Components](https://www.builder.io/c/docs/custom-components) : Pattern de champs qui n'ont pas toujours d'effet rendu |


## Inscription au Parcours Alpha

Page Événements par défaut : prochains événements, présentation Alpha (questions, encadré du prochain parcours à compléter, gratuit), déroulement d'une rencontre en deux temps, formulaire, FAQ, « Où nous trouver » avec carte. Bloc `inscriptionAlpha` : prénom, nom, e-mail, téléphone, adresse, code postal et ville facultatifs, mot facultatif, consentement obligatoire. L'envoi passe par `POST /api/contact` (champs `parcours`, `telephone`, `adresse`, `codePostal`, `ville`) : l'inscrit apparaît dans l'admin 📬 Messages avec ces informations et déclenche l'e-mail de notification habituel. Réglage « Nombre de places » du bloc (0 = illimité) : le formulaire affiche les places restantes (`GET /api/alpha-places`, compteurs seulement) et le serveur refuse l'inscription (409) quand c'est complet. Dans l'admin 📬 Messages, le filtre « Inscrits Alpha » liste les inscrits et le bouton « Export CSV » les télécharge (compatible Excel). **Page `/inscrits-alpha`** (non listée, `noindex`) : réservée au rôle `alpha` (« Alpha (lecture seule) » dans 👥 Admins, pour qui doit seulement voir les inscrits, sans accès à l'administration), ainsi qu'à `editor` et `admin`. Connexion Google (adresse exacte ajoutée dans 👥 Admins), e-mail/mot de passe en secours ; données lues par `GET /api/alpha/inscrits` (champs utiles seulement, jamais en cache). Colonnes : date, nom, e-mail, téléphone, adresse, **code postal et ville (ceux saisis dans le formulaire ; pour les anciennes inscriptions, lus dans l'adresse libre par `decouperAdresse`, vides si elle n'en contient pas)**, allergies, message (pas de colonne Parcours). Nombre d'inscrits, tri par date (récents d'abord), recherche par nom, e-mail ou téléphone, bouton Actualiser, téléchargements CSV et Excel `.xlsx` (écrit sans dépendance par `utils/xlsxMinimal.js`, chargé au clic ; téléphone en texte, cellules protégées contre l'injection de formules). Lecture seule : aucune modification ni suppression. La page par défaut comporte aussi une FAQ Alpha.


## Bloc Rejoins-nous

Réglage « Position des horaires » : `dessous` (défaut, horaires centrés sous « Rejoins-nous / Chaque dimanche / à Morlaix ») ou `cote` (ancienne mise en page, horaires à droite).
