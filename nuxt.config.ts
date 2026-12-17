import { imagesDemarrage } from './utils/ecransDemarrage.mjs'

// Build-time sanity check: when running in CI / Pages environments, fail the
// build early if the public Firebase API key is missing. This prevents silent
// deployments where the client bundle can't initialize Firebase and causes
// a degraded production site.
const isCI = Boolean(process.env.CI || process.env.GITHUB_ACTIONS || process.env.PAGES_BRANCH || process.env.PAGES || process.env.CF_PAGES)
if (isCI && process.env.NODE_ENV === "production" && !process.env.NUXT_PUBLIC_FIREBASE_API_KEY) {
  throw new Error('Missing NUXT_PUBLIC_FIREBASE_API_KEY in environment. Please set NUXT_PUBLIC_FIREBASE_API_KEY in your Pages environment variables before deploying.')
}

export default defineNuxtConfig({
  css: ['~/assets/css/main.css', '~/assets/css/event-modal.css', '~/assets/css/no-js.css'],
  experimental: {
    appManifest: false
  },
  compatibilityDate: '2026-07-31',
  // @ts-expect-error: routeRules valid at runtime but absent from this Nuxt version's InputConfig type
  routeRules: {
    '/billetterie': { redirect: '/event-list' },
    // Ancienne adresse de la recherche cachée des prédications, désormais
    // sur /messages?recherche (voir pages/messages.vue). 302 : rien à figer
    // dans les caches ni chez les moteurs pour une page non publique.
    '/predications': { redirect: { to: '/messages?recherche', statusCode: 302 } },
    // Liste des inscrits Alpha (pages/inscrits-alpha.vue) : page non listée,
    // jamais indexée. En-tête en plus du meta robots de la page, pour les
    // robots qui ne lisent pas le HTML ; fusionné avec les en-têtes de '/**'.
    '/inscrits-alpha': { headers: { 'x-robots-tag': 'noindex, nofollow' } },
    // Source UNIQUE des en-têtes de sécurité : ces règles s'appliquent aux
    // réponses SSR et sont en plus recopiées par Nitro dans le `_headers`
    // final pour les fichiers statiques. Les redéclarer dans `public/_headers`
    // ferait doublon et Cloudflare joindrait les deux valeurs par une virgule
    // (« SAMEORIGIN, SAMEORIGIN »), valeur invalide ignorée par les
    // navigateurs. Ne jamais y ajouter `cache-control` non plus : la règle
    // s'appliquerait à `/*` et écraserait le cache long de `/_nuxt/*`
    // (voir public/_headers).
    '/**': {
      headers: {
        'x-frame-options': 'SAMEORIGIN',
        // Équivalent moderne de x-frame-options, seule directive CSP posée
        // ici : une CSP complète casserait les styles en ligne du contenu
        // collé en richText et le SDK Firebase. `frame-ancestors` n'a aucun
        // effet de bord et couvre les navigateurs qui ignorent l'en-tête
        // historique.
        'content-security-policy': "frame-ancestors 'self'",
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'permissions-policy': 'camera=(), microphone=(), geolocation=()',
        // Sans `includeSubDomains` : seul www.cieuxouverts.bzh est servi par
        // ce projet Pages, rien ne garantit que les autres sous-domaines du
        // domaine (OVH) seront en HTTPS.
        'strict-transport-security': 'max-age=15552000',
      },
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'fr', class: 'no-js' },
      // Retire la classe no-js dès que JS s'exécute : avec JS désactivé elle
      // reste et active les fallbacks CSS (contenu/animations visibles, SEO).
      // Second script : sur téléphone, le ☰ n'est qu'un bouton Vue, inerte tant
      // que l'application n'est pas hydratée (plusieurs secondes sur un réseau
      // mobile) — « on n'arrive pas à ouvrir le menu au début ». Ce relais
      // ouvre / ferme le menu en posant `menu-open` lui-même ; SiteHeader.vue
      // reprend l'état et retire ce relais au montage (onMounted). Dès que Vue
      // a posé ses écouteurs sur le bouton (`_vei`, hydratation faite), le relais
      // s'efface : sinon un toucher entre l'hydratation et le montage était
      // traité deux fois.
      script: [
        { innerHTML: "document.documentElement.classList.remove('no-js')", tagPosition: 'head' },
        {
          innerHTML: "window.__menuAvantHydratation=function(e){var b=e.target&&e.target.closest&&e.target.closest('button.burger');var h=b&&b.closest('.site-header');if(!h||b._vei)return;var o=!h.classList.contains('menu-open');h.classList.toggle('menu-open',o);h.classList.add('menu-avant-js');b.setAttribute('aria-expanded',o?'true':'false');document.body.style.overflow=o?'hidden':''};document.addEventListener('click',window.__menuAvantHydratation,true)",
          tagPosition: 'head',
        },
      ],
      // Application installable (PWA) : manifeste + service worker
      // (public/sw.js, enregistré par plugins/pwa.client.ts).
      link: [
        // Le logo du menu est préchargé par components/SiteHeader.vue (useHead) :
        // c'est le fichier du réglage ⚙️ Config (symbole ou complet) qui doit
        // l'être, pas toujours le symbole.
        // Worker des événements (agenda, lien « Événements » du menu) : connexion
        // ouverte d'avance, la liste est demandée dès que la page est montée.
        { rel: 'preconnect', href: 'https://eglise-app.belletonv.workers.dev', crossorigin: 'anonymous' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/favicon-180.png' },
        // Écran de démarrage de l'app installée sur iPhone/iPad (logo sur fond
        // blanc) : Safari n'en fabrique pas depuis le manifeste. Une image par
        // taille d'écran, voir utils/ecransDemarrage.mjs. Fichiers lus par iOS
        // à l'installation seulement, pas à chaque visite.
        ...imagesDemarrage().map(({ href, media }) => ({ rel: 'apple-touch-startup-image', href, media })),
      ],
      // `main` est la seule branche destinée à être indexée. Cloudflare
      // Pages construit toute autre branche en Preview — donc chaque PR a
      // sa propre URL publique (`https://<hash>.eglise-cieux-ouverts.pages.dev`)
      // — mais cette règle ne visait que `recette` : une preview de PR
      // restait indexable si un robot la découvrait. `CF_PAGES_BRANCH` est
      // absent en dev/build local (build:e2e compris), d'où la garde sur sa
      // présence : ne pas ajouter ce meta hors Cloudflare Pages.
      meta: [
        { name: 'theme-color', content: '#064886' },
        // Nom sous l'icône une fois ajouté à l'écran d'accueil d'un iPhone.
        { name: 'apple-mobile-web-app-title', content: 'Cieux Ouverts' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        // Nom historique, toujours requis par iOS pour afficher l'écran de
        // démarrage (apple-touch-startup-image) au lancement depuis l'accueil.
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        ...(process.env.CF_PAGES_BRANCH && process.env.CF_PAGES_BRANCH !== 'main'
          ? [{ name: 'robots', content: 'noindex, nofollow' }]
          : []),
      ],
    },
    pageTransition: { name: 'page', mode: 'out-in' },
  },
  typescript: {
    typeCheck: false,
    strict: false,
    shim: false
  },
  // Pas de `global: true` : il enregistrait TOUS les composants (barre d'admin,
  // médiathèque, éditeur d'événements…) au démarrage de chaque page, donc les
  // téléchargeait chez chaque visiteur avant que la page ne réagisse (≈ 8 s
  // sur un téléphone en 4G moyenne, 13/12/2026). Les composants d'admin du
  // layout sont en `Lazy…` : chargés seulement à l'entrée en mode admin.
  components: [
    { path: '~/components' },
    { path: '~/components/editor', pathPrefix: false }
  ],
  nitro: {
    preset: process.env.PW_TEST === '1' ? 'node-server' : 'cloudflare-pages',
    // Fichiers statiques servis sans passer par la fonction serveur (chaque
    // appel de la fonction compte dans le quota quotidien de Cloudflare).
    // Nitro liste un fichier par règle et coupe à 100 règles : la Bible de la
    // salle VR (66 fichiers) en dépassait. Des dossiers entiers d'abord.
    // `/magazines/*` : pages du magazine (trois images par page, des dizaines
    // par numéro) — dossier volontairement distinct de la route /magazine,
    // qui doit, elle, rester servie par la fonction.
    cloudflare: {
      pages: {
        routes: { exclude: ['/bible/*', '/demarrage/*', '/images/*', '/magazines/*', '/photos/*'] },
      },
    },
  },
  hooks: {
    // Aucun `prefetch` des morceaux chargés à la demande : sur téléphone, la
    // salle VR (three.js, 367 Ko) et tous les blocs étaient téléchargés en
    // tâche de fond dès la première page, au détriment de l'agenda et des
    // images. Les pages du menu restent préchargées (SiteHeader, prechargerPage).
    'build:manifest': (manifest) => {
      for (const cle in manifest) manifest[cle].prefetch = false
    },
    'build:before': async () => {
      const { mkdirSync, writeFileSync } = await import('node:fs')
      mkdirSync('.nuxt/dist/server', { recursive: true })
      // Horodatage de build lu par plugins/deployment-check.client.ts pour
      // détecter un nouveau déploiement et forcer un reload. Placé ici (hook
      // Nuxt) plutôt que dans un script npm : `nuxt build` est invoqué
      // directement par plusieurs scripts (deploy, build:e2e) qui ne
      // passaient pas tous par le script `build` — le fichier n'était donc
      // jamais rafraîchi lors d'un vrai déploiement.
      writeFileSync('public/version.txt', Date.now().toString())
    }
  },
  watchers: {
    chokidar: {
      ignored: /(^|[/\\])\.opencode([/\\]|$)/
    }
  },
  vite: {
    server: { watch: { ignored: ['**/.opencode/**'] } }
  },
  runtimeConfig: {
    firebaseProjectId: process.env.NUXT_FIREBASE_PROJECT_ID || '',
    firebaseClientEmail: process.env.NUXT_FIREBASE_CLIENT_EMAIL || '',
    firebasePrivateKey: process.env.NUXT_FIREBASE_PRIVATE_KEY || '',
    public: {
      TEST_ENV: !!process.env.PW_TEST,
      FIREBASE_API_KEY: process.env.NUXT_PUBLIC_FIREBASE_API_KEY,
      FIREBASE_AUTH_DOMAIN: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      FIREBASE_PROJECT_ID: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID,
      FIREBASE_STORAGE_BUCKET: process.env.NUXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      FIREBASE_MESSAGING_SENDER_ID: process.env.NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      // Adresse publique du site : balise canonical, Open Graph, données
      // structurées. Domaine personnalisé rattaché au projet Pages ; l'apex
      // cieuxouverts.bzh redirige vers www (redirection OVH, hors de ce dépôt).
      SITE_URL: process.env.NUXT_PUBLIC_SITE_URL || 'https://www.cieuxouverts.bzh',
      FIREBASE_APP_ID: process.env.NUXT_PUBLIC_FIREBASE_APP_ID,
      apiUrl: process.env.PUBLIC_API_URL || process.env.NUXT_PUBLIC_API_URL
    }
  }
})
