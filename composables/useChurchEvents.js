// Composable partagé : charge les événements depuis l'API eglise-app (D1)
// Utilisé par SiteHeader, agenda public et l'admin
// Remplace progressivement l'ancien composable Firebase
// Expansion des récurrences / date de fin : utils/churchEvents.js

import { buildEventList } from '~/utils/churchEvents.js'

// Plusieurs composants montés ensemble demandent la même liste (en-tête du
// site pour le lien « Événements » + la page agenda) : sans partage, /agenda
// faisait deux appels identiques au Worker à chaque chargement. On partage la
// requête EN COURS ; une fois terminée, la suivante repart de zéro, donc
// `refresh()` et chaque navigation obtiennent toujours des données fraîches.
let enCours = null
function chargerListe(url, timeoutMs) {
  if (enCours && enCours.url === url) return enCours.promesse
  // Demande déjà partie depuis le script de tête (prechargerEvenements) : on
  // reprend sa réponse, une seule fois.
  const tete = typeof window !== 'undefined' && window.__listeEvenements
  if (tete && tete.url === url) {
    window.__listeEvenements = null
    const promesse = tete.promesse.finally(() => { if (enCours && enCours.promesse === promesse) enCours = null })
    enCours = { url, promesse }
    return promesse
  }
  const promesse = fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    })
    .finally(() => { if (enCours && enCours.promesse === promesse) enCours = null })
  enCours = { url, promesse }
  return promesse
}

// Dernière liste reçue, gardée dans le navigateur du visiteur : à l'ouverture
// de l'agenda on montre aussitôt celle de sa dernière visite pendant que la
// liste à jour arrive (au lieu d'attendre le Worker, de 0,5 s à plusieurs
// secondes selon la connexion). C'est la liste brute de l'API qui est gardée :
// dates, séances à venir et « terminé » sont recalculés à chaque affichage.
// Jamais utilisée en admin (on y édite : toujours les données fraîches).
const CLE_CACHE = 'agenda-evenements-v1'
const CACHE_DUREE_MS = 7 * 24 * 3600 * 1000
// Liste reçue il y a moins de 2 minutes : on ne redemande pas le Worker.
// Chaque page vue l'appelait (lien « Événements » du menu) ; quelqu'un qui
// parcourt cinq pages fait maintenant 1 appel au lieu de 5 — le quota
// Cloudflare gratuit (100 000 appels par jour) est partagé avec le site.
// Prix : un événement modifié apparaît au plus 2 minutes plus tard.
const FRAIS_MS = 2 * 60 * 1000
function lireCache() {
  try {
    const brut = window.localStorage.getItem(CLE_CACHE)
    if (!brut) return null
    const { t, liste } = JSON.parse(brut)
    const age = Date.now() - t
    return Array.isArray(liste) && liste.length && age >= 0 && age < CACHE_DUREE_MS ? { liste, frais: age < FRAIS_MS } : null
  } catch { return null }
}
function ecrireCache(liste) {
  try { window.localStorage.setItem(CLE_CACHE, JSON.stringify({ t: Date.now(), liste })) } catch { /* stockage plein ou bloqué : tant pis */ }
}

const urlListe = (apiUrl) => `${apiUrl}/api/church-events?include_exceptions=1&size=100`

// Page dont le contenu EST la liste (agenda) : on la demande au Worker dès la
// lecture du HTML, en parallèle du JavaScript, au lieu d'attendre qu'il soit
// chargé et démarré — sur téléphone, plusieurs secondes de « Chargement des
// événements » (13/12/2026). Petit script de tête plutôt qu'un
// <link rel="preload"> : il ne demande rien si la liste gardée dans le
// navigateur a moins de 2 minutes (FRAIS_MS, quota Cloudflare), comme
// loadEvenements(). chargerListe() reprend sa réponse. Pas en admin.
export function prechargerEvenements() {
  const route = useRoute()
  if (route.query.admin !== undefined) return
  const config = useRuntimeConfig()
  const url = urlListe(config.public.apiUrl || 'https://eglise-app.belletonv.workers.dev')
  const script = `(function(){try{var c=JSON.parse(localStorage.getItem(${JSON.stringify(CLE_CACHE)})||'null');var a=c&&Date.now()-c.t;if(c&&c.liste&&c.liste.length&&a>=0&&a<${FRAIS_MS})return}catch(e){}var u=${JSON.stringify(url)};var o=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(8000)}:{};window.__listeEvenements={url:u,promesse:fetch(u,o).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})};window.__listeEvenements.promesse.catch(function(){})})()`
  useHead({ script: [{ key: 'precharge-evenements', innerHTML: script, tagPriority: 'high' }] })
}

export function useChurchEvents(options = {}) {
  const enAdmin = inject('isAdmin', ref(false))
  const config = useRuntimeConfig()
  const apiUrl = config.public.apiUrl || 'https://eglise-app.belletonv.workers.dev'

  const evenements = ref([])
  const loading = ref(true)
  // Distinct de `evenements.length === 0` : une liste vide parce que l'API n'a
  // pas répondu n'est pas un agenda vide. Sans cette distinction, une panne
  // passagère du Worker faisait disparaître la page Événements
  // (pages/event-list.vue la masque quand aucun événement n'est publié).
  const erreur = ref(false)
  const futureOnly = options.futureOnly !== false

  // Le Worker événements est un service tiers : sans délai maximal, un amont
  // qui ne répond plus (sans refuser la connexion) laisse `loading` à true
  // indéfiniment — l'agenda reste bloqué sur « Chargement » et aucun `catch`
  // ne se déclenche jamais.
  const TIMEOUT_MS = 8000

  // `forcer` : refresh() explicite, toujours depuis le Worker.
  async function loadEvenements(forcer = false) {
    erreur.value = false
    // Liste de la dernière visite, montrée tout de suite (jamais en admin, et
    // jamais quand une liste est déjà affichée : un rafraîchissement ne
    // remplace pas du contenu à jour par du contenu ancien).
    let depuisCache = false
    if (!enAdmin.value && !evenements.value.length) {
      const cache = lireCache()
      if (cache) {
        evenements.value = buildEventList(cache.liste, { futureOnly })
        depuisCache = true
        if (cache.frais && !forcer) { loading.value = false; return }
      }
    }
    loading.value = !depuisCache
    try {
      const allEvents = await chargerListe(urlListe(apiUrl), TIMEOUT_MS)

      evenements.value = buildEventList(allEvents, { futureOnly })
      if (!enAdmin.value) ecrireCache(allEvents)
    } catch (e) {
      console.error('useChurchEvents:', e)
      // Panne du Worker : la liste de la dernière visite reste affichée plutôt
      // que de la remplacer par une erreur ; sans elle, l'erreur est dite.
      if (!depuisCache) {
        evenements.value = []
        erreur.value = true
      }
    } finally {
      loading.value = false
    }
  }

  onMounted(() => {
    loadEvenements()
  })

  const hasEvenements = computed(() => evenements.value.length > 0)

  return { evenements, loading, erreur, hasEvenements, refresh: () => loadEvenements(true) }
}
