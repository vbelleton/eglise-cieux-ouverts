<template>
  <section class="rp" aria-labelledby="rp-titre">
    <div class="rp-entete">
      <p class="rp-surtitre">Prédications</p>
      <h1 id="rp-titre" class="rp-titre">Retrouver un message</h1>
      <p class="rp-sous-titre">Cherchez parmi les vidéos de la chaîne YouTube de l'église.</p>

      <form class="rp-recherche" role="search" @submit.prevent="validerRecherche">
        <label for="rp-q" class="rp-masque">Rechercher une prédication</label>
        <span class="rp-loupe" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </span>
        <input
          id="rp-q"
          ref="champ"
          v-model="requete"
          type="search"
          placeholder="Un mot, un titre, un verset…"
          autocomplete="off"
          enterkeyhint="search"
        />
        <button v-if="requete" type="button" class="rp-effacer" aria-label="Effacer la recherche" @click="effacerRequete">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </form>

      <!-- Filtres : tous s'additionnent (une vidéo doit remplir chaque
           critère). Sur téléphone, repliés derrière « Filtres ». -->
      <div v-if="etat === 'ok'" class="rp-filtres-zone">
        <button
          type="button"
          class="rp-filtres-ouvrir"
          :aria-expanded="filtresOuverts"
          aria-controls="rp-filtres"
          @click="filtresOuverts = !filtresOuverts"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          Filtres<span v-if="nbFiltres" class="rp-pastille">{{ nbFiltres }}</span>
          <svg class="rp-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>

        <div id="rp-filtres" class="rp-filtres" :class="{ 'rp-filtres-ouverts': filtresOuverts }">
          <p class="rp-aide">Tout se cumule : la recherche et chaque filtre s'ajoutent les uns aux autres. Entre parenthèses, le nombre de vidéos qu'il restera.</p>
          <div class="rp-selects">
            <label v-if="opts.orateurs.length" class="rp-champ">
              <span>Prédicateur</span>
              <select v-model="filtres.orateur">
                <option value="">Tous</option>
                <option v-for="o in opts.orateurs" :key="o.id" :value="o.id" :disabled="!o.nombre && filtres.orateur !== o.id">{{ o.nom }} ({{ o.nombre }})</option>
              </select>
            </label>
            <label v-if="opts.livres.length" class="rp-champ">
              <span>Livre de la Bible</span>
              <select v-model="filtres.livre">
                <option value="">Tous</option>
                <option v-for="o in opts.livres" :key="o.id" :value="o.id" :disabled="!o.nombre && filtres.livre !== o.id">{{ o.nom }} ({{ o.nombre }})</option>
              </select>
            </label>
            <label v-if="opts.series.length" class="rp-champ rp-champ-large">
              <span>Série de messages</span>
              <select v-model="filtres.serie">
                <option value="">Toutes</option>
                <option v-for="o in opts.series" :key="o.id" :value="o.id" :disabled="!o.nombre && filtres.serie !== o.id">{{ o.nom }} ({{ o.nombre }})</option>
              </select>
            </label>
            <label v-if="opts.annees.length > 1" class="rp-champ">
              <span>Année</span>
              <select v-model="filtres.annee">
                <option value="">Toutes</option>
                <option v-for="o in opts.annees" :key="o.id" :value="o.id" :disabled="!o.nombre && filtres.annee !== o.id">{{ o.nom }} ({{ o.nombre }})</option>
              </select>
            </label>
            <label class="rp-champ">
              <span>Ordre</span>
              <select v-model="tri">
                <option value="">{{ libelleTriAuto }}</option>
                <option v-if="requete.trim() || filtres.serie || tri === 'recent'" value="recent">Plus récentes</option>
                <option value="ancien">Plus anciennes</option>
              </select>
            </label>
          </div>

          <div v-if="themesProposes.length" class="rp-themes" role="group" aria-labelledby="rp-themes-titre">
            <p id="rp-themes-titre" class="rp-themes-titre">Thèmes <span>(cochez-en plusieurs pour les cumuler)</span></p>
            <div class="rp-themes-liste">
              <!-- Seuls les thèmes qui donnent encore des vidéos sont proposés. -->
              <button
                v-for="t in themesProposes"
                :key="t.id"
                type="button"
                class="rp-puce"
                :aria-pressed="filtres.themes.includes(t.id)"
                @click="basculerTheme(t.id)"
              >{{ t.nom }} <span class="rp-puce-nombre">{{ t.nombre }}</span></button>
            </div>
          </div>
        </div>

        <!-- Ce qui est actuellement appliqué, retirable un par un. -->
        <div v-if="criteres.length" class="rp-actifs" aria-label="Critères appliqués">
          <button v-for="c in criteres" :key="c.cle" type="button" class="rp-actif" :aria-label="`Retirer ${c.texte}`" @click="c.retirer()">
            {{ c.texte }}
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <button v-if="criteres.length > 1" type="button" class="rp-tout-effacer" @click="toutEffacer">Tout effacer</button>
        </div>
      </div>
    </div>

    <div class="rp-corps" aria-live="polite" :aria-busy="etat === 'chargement'">
      <!-- Chargement : des cartes fantômes plutôt qu'une phrase seule, pour
           que la page ne paraisse pas figée. -->
      <template v-if="etat === 'chargement'">
        <!-- Sans JavaScript, la recherche ne peut pas fonctionner : au lieu
             d'un chargement sans fin, on renvoie vers la chaîne YouTube
             (classe no-js posée sur <html> tant que JS n'a pas tourné). -->
        <div class="rp-sans-js rp-vide">
          <p class="rp-vide-titre">La recherche n'est pas disponible sur ce navigateur.</p>
          <p>Toutes les prédications restent consultables sur la chaîne YouTube de l'église.</p>
          <a class="rp-bouton" :href="URL_CHAINE" target="_blank" rel="noopener">Voir les vidéos sur YouTube</a>
        </div>
        <p class="rp-statut rp-avec-js">Chargement des vidéos…</p>
        <ul class="rp-grille rp-avec-js" aria-hidden="true">
          <li v-for="n in 6" :key="n" class="rp-carte rp-fantome">
            <span class="rp-vignette"></span>
            <span class="rp-ligne"></span>
            <span class="rp-ligne rp-ligne-courte"></span>
          </li>
        </ul>
      </template>

      <div v-else-if="etat === 'erreur'" class="rp-erreur" role="alert">
        <p class="rp-erreur-titre">Les vidéos n'ont pas pu être chargées.</p>
        <p class="rp-erreur-texte">YouTube n'a pas répondu à temps ou a refusé la demande. Vous pouvez réessayer, ou retrouver les vidéos directement sur la chaîne.</p>
        <div class="rp-erreur-actions">
          <button type="button" class="rp-bouton" @click="charger">Réessayer</button>
          <a class="rp-lien" :href="URL_CHAINE" target="_blank" rel="noopener">Ouvrir la chaîne YouTube</a>
        </div>
        <p v-if="detailErreur" class="rp-erreur-detail">Détail technique : {{ detailErreur }}</p>
      </div>

      <template v-else>
        <p class="rp-statut">
          <template v-if="filtreActif">
            <strong>{{ resultats.length }}</strong> vidéo{{ resultats.length > 1 ? 's' : '' }} sur {{ videos.length }}
            {{ resultats.length > 1 ? 'correspondent' : 'correspond' }}<template v-if="criteres.length > 1"> à tous vos critères</template>
          </template>
          <template v-else>
            <strong>{{ videos.length }}</strong> vidéo{{ videos.length > 1 ? 's' : '' }}, de la plus récente à la plus ancienne
          </template>
        </p>
        <p v-if="requete.trim() && parolesEtat === 'chargement'" class="rp-paroles-info">Recherche aussi dans les paroles des prédications…</p>
        <!-- « sur N des M vidéos » : tant que les sous-titres ne sont pas tous
             récupérés (⚙ Config), une vidéo absente peut simplement ne pas
             être encore traitée. -->
        <p v-else-if="requete.trim() && parolesEtat === 'ok' && videosAvecParoles" class="rp-paroles-info">
          Recherche aussi dans ce qui est dit, sur {{ videosAvecParoles }}<template v-if="videosAvecParoles < videos.length"> des {{ videos.length }}</template> vidéo{{ videosAvecParoles > 1 ? 's' : '' }}.
        </p>
        <p v-if="liste && !liste.complete" class="rp-avertissement">
          Seules les 15 dernières vidéos de la chaîne sont consultables ici pour le moment.
        </p>

        <ul v-if="resultats.length" class="rp-grille">
          <li v-for="r in affiches" :key="r.video.id" class="rp-carte">
            <div class="rp-carte-cadre">
              <button type="button" class="rp-carte-bouton" @click="ouvrir(r.video)">
                <span class="rp-vignette">
                  <img :src="r.video.vignette" alt="" loading="lazy" width="320" height="180" />
                  <span class="rp-play" aria-hidden="true"></span>
                </span>
                <span class="rp-carte-texte">
                  <span class="rp-carte-date">{{ formaterDate(r.video.date) }}</span>
                  <span class="rp-carte-titre"><template v-for="(m, i) in surligner(r.titreCourt, requete)" :key="i"><mark v-if="m.trouve">{{ m.texte }}</mark><template v-else>{{ m.texte }}</template></template></span>
                  <span v-if="r.orateurs.length" class="rp-carte-orateur"><template v-for="(m, i) in surligner(r.orateurs.map((o) => o.nom).join(' et '), requete)" :key="i"><mark v-if="m.trouve">{{ m.texte }}</mark><template v-else>{{ m.texte }}</template></template></span>
                  <span v-if="r.serie" class="rp-carte-serie">Série « {{ r.serie.nom }} » · {{ r.serie.episode }}/{{ r.serie.total }}</span>
                </span>
              </button>

              <!-- Nombre de fois où l'expression est dite, puis les moments :
                   un clic ouvre la vidéo à cet endroit. -->
              <div v-if="r.moments.length" class="rp-moments">
                <button
                  type="button"
                  class="rp-moments-bouton"
                  :aria-expanded="momentsOuverts.has(r.video.id)"
                  :aria-controls="`rp-moments-${r.video.id}`"
                  @click="basculerMoments(r.video.id)"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
                  <span v-if="r.moments[0].approche">Ces mots dits ensemble <strong>{{ r.moments.length }}</strong> fois</span>
                  <span v-else>Dit <strong>{{ r.moments.length }}</strong> fois dans la vidéo</span>
                  <svg class="rp-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                <ol v-if="momentsOuverts.has(r.video.id)" :id="`rp-moments-${r.video.id}`" class="rp-moments-liste">
                  <li v-for="(m, i) in r.moments.slice(0, MAX_MOMENTS)" :key="i">
                    <button type="button" class="rp-moment" :aria-label="`Écouter à ${formaterMoment(m.t)}`" @click="ouvrir(r.video, m.t)">
                      <span class="rp-moment-temps">{{ formaterMoment(m.t) }}</span>
                      <span class="rp-moment-extrait">« <template v-for="(x, j) in surligner(m.extrait, requete)" :key="j"><mark v-if="x.trouve">{{ x.texte }}</mark><template v-else>{{ x.texte }}</template></template> »</span>
                    </button>
                  </li>
                  <li v-if="r.moments.length > MAX_MOMENTS" class="rp-moments-reste">… et {{ r.moments.length - MAX_MOMENTS }} autres moments</li>
                </ol>
              </div>
            </div>
          </li>
        </ul>

        <div v-else class="rp-vide">
          <p class="rp-vide-titre">Aucune vidéo ne remplit {{ criteres.length > 1 ? 'tous ces critères' : 'ce critère' }}.</p>
          <template v-if="suggestions.length">
            <p>Retirez un critère pour élargir :</p>
            <div class="rp-suggestions">
              <button v-for="c in suggestions" :key="c.cle" type="button" class="rp-actif" @click="c.retirer()">
                Sans {{ c.texte }} → {{ c.reste }} vidéo{{ c.reste > 1 ? 's' : '' }}
              </button>
            </div>
          </template>
          <p v-else>Essayez un autre mot ou moins de mots.</p>
          <button type="button" class="rp-bouton rp-bouton-clair" @click="toutEffacer">Effacer la recherche</button>
        </div>

        <div v-if="resultats.length > affiches.length" class="rp-plus">
          <button type="button" class="rp-bouton" @click="limite += PAR_PAGE">
            Voir plus ({{ resultats.length - affiches.length }} restantes)
          </button>
        </div>
      </template>
    </div>

    <dialog ref="dialogue" class="rp-dialogue" @close="videoOuverte = null" @cancel.prevent="fermer" @keydown.esc.prevent="fermer" @click.self="fermer">
      <div v-if="videoOuverte" class="rp-dialogue-contenu">
        <!-- autofocus : sinon le focus part dans le lecteur YouTube (iframe),
             qui garde alors la touche Échap et la fenêtre ne se ferme plus. -->
        <button type="button" class="rp-fermer" aria-label="Fermer" autofocus @click="fermer">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div class="rp-lecteur">
          <iframe
            :src="`https://www.youtube-nocookie.com/embed/${videoOuverte.id}?rel=0&autoplay=1${debutOuvert ? `&start=${debutOuvert}` : ''}`"
            :title="videoOuverte.titre"
            frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>
        <div class="rp-dialogue-texte">
          <p class="rp-carte-date">{{ formaterDate(videoOuverte.date) }}<template v-if="debutOuvert"> · lecture à partir de {{ formaterMoment(debutOuvert) }}</template></p>
          <h2>{{ videoOuverte.titre }}</h2>
          <div v-if="infosOuverte && (infosOuverte.serie || infosOuverte.orateurs.length)" class="rp-dialogue-liens">
            <button v-if="infosOuverte.serie" type="button" class="rp-actif" @click="voirSeulement({ serie: infosOuverte.serie.cle })">
              Toute la série « {{ infosOuverte.serie.nom }} » ({{ infosOuverte.serie.total }} vidéos)
            </button>
            <button v-for="o in infosOuverte.orateurs" :key="o.cle" type="button" class="rp-actif" @click="voirSeulement({ orateur: o.cle })">
              Toutes les vidéos de {{ o.nom }}
            </button>
          </div>
          <p v-if="videoOuverte.description" class="rp-description">{{ videoOuverte.description }}</p>
          <a class="rp-lien" :href="`https://www.youtube.com/watch?v=${videoOuverte.id}${debutOuvert ? `&t=${debutOuvert}s` : ''}`" target="_blank" rel="noopener">Ouvrir sur YouTube</a>
        </div>
      </div>
    </dialog>
  </section>
</template>

<script setup>
import { ref, reactive, shallowRef, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { rechercherAvecParoles, surligner, indexerParoles, formaterMoment } from '~/utils/rechercheVideos.js'
import { preparerVideos, correspond, options, filtresDepuisQuery, nombreFiltres, THEMES } from '~/utils/filtresPredications.js'

// Recherche cachée des prédications, affichée en tête de /messages quand
// l'adresse contient `?recherche` (pages/messages.vue). Rien ne la signale
// ailleurs sur le site.

const URL_CHAINE = 'https://www.youtube.com/@eglisecieuxouverts'
const PAR_PAGE = 24
const MAX_MOMENTS = 50
// Au-delà, on affiche l'erreur et « Réessayer » plutôt qu'un chargement sans
// fin. Le premier appel interroge YouTube (plusieurs pages pour une grosse
// chaîne) : on laisse de la marge.
const DELAI_MS = 25000

const route = useRoute()
const router = useRouter()

const requete = ref(typeof route.query.q === 'string' ? route.query.q : '')
// Filtres cumulables (utils/filtresPredications.js), repris de l'adresse.
const filtres = reactive(filtresDepuisQuery(route.query))
const tri = ref(['recent', 'ancien'].includes(route.query.tri) ? route.query.tri : '')
// Sur téléphone, le panneau des filtres est replié (les résultats d'abord) ;
// les critères appliqués restent visibles en puces sous le bouton.
const filtresOuverts = ref(false)
const limite = ref(PAR_PAGE)

const etat = ref('chargement')
const liste = ref(null)
const detailErreur = ref('')

async function charger() {
  etat.value = 'chargement'
  detailErreur.value = ''
  try {
    // retry: 0 — un échec s'affiche tout de suite avec « Réessayer », sans
    // doubler l'attente en relançant en silence.
    liste.value = await $fetch('/api/predications', { timeout: DELAI_MS, retry: 0 })
    etat.value = 'ok'
  } catch (err) {
    detailErreur.value = String(err?.data?.message || err?.message || '').slice(0, 300)
    etat.value = 'erreur'
  }
}
onMounted(charger)

const videos = computed(() => liste.value?.videos || [])
// Prédicateur, série, livres, thèmes et année de chaque vidéo, par id.
const preparees = computed(() => new Map(preparerVideos(videos.value).map((p) => [p.video.id, p])))
// Paroles (sous-titres) : chargées une seule fois, à la première recherche
// tapée — inutile de les télécharger pour simplement parcourir la liste.
const parolesEtat = ref('aucune')
const parolesIndex = shallowRef(new Map())
async function chargerParoles() {
  if (parolesEtat.value !== 'aucune') return
  parolesEtat.value = 'chargement'
  try {
    const texte = await $fetch('/api/predications/paroles', { responseType: 'text', timeout: 30000, retry: 0 })
    parolesIndex.value = indexerParoles(texte)
    parolesEtat.value = 'ok'
  } catch {
    // Sans paroles, la recherche continue sur les titres et descriptions.
    parolesEtat.value = 'erreur'
  }
}
watch([requete, etat], () => {
  if (etat.value === 'ok' && requete.value.trim()) chargerParoles()
}, { immediate: true })

const videosAvecParoles = computed(() => videos.value.filter((v) => parolesIndex.value.has(v.id)).length)

// 1) la recherche tapée (titres, descriptions, paroles), dans l'ordre de
// pertinence ; 2) les filtres, qui s'additionnent ; 3) l'ordre choisi.
const parRecherche = computed(() => rechercherAvecParoles(videos.value, requete.value, {
  paroles: parolesEtat.value === 'ok' ? parolesIndex.value : null,
}).map((r) => ({ ...preparees.value.get(r.video.id), moments: r.moments })).filter((r) => r.video))

const resultats = computed(() => {
  const liste = parRecherche.value.filter((p) => correspond(p, filtres))
  const parDate = (a, b) => String(a.video.date || '').localeCompare(String(b.video.date || ''))
  if (tri.value === 'ancien' || (!tri.value && !requete.value.trim() && filtres.serie)) return liste.slice().sort(parDate)
  if (tri.value === 'recent') return liste.slice().sort((a, b) => parDate(b, a))
  return liste
})

const opts = computed(() => options(parRecherche.value, filtres, [...preparees.value.values()]))
const nbFiltres = computed(() => nombreFiltres(filtres))
const themesProposes = computed(() => opts.value.themes.filter((t) => t.nombre || filtres.themes.includes(t.id)))
const libelleTriAuto = computed(() => {
  if (requete.value.trim()) return 'Pertinence'
  if (filtres.serie) return 'Épisode 1 d\'abord'
  return 'Plus récentes'
})

function basculerTheme(id) {
  filtres.themes = filtres.themes.includes(id) ? filtres.themes.filter((t) => t !== id) : [...filtres.themes, id]
}

// Critères appliqués, affichés en puces retirables une par une.
// Noms tirés de TOUTES les vidéos : un critère qui ne donne plus rien avec
// la recherche tapée garde son nom (« Jean », pas « JHN »).
const nomsTous = computed(() => options([...preparees.value.values()], null))
function nomDans(cle, id) {
  return nomsTous.value[cle].find((o) => o.id === id)?.nom || id
}
const criteres = computed(() => {
  const c = []
  const q = requete.value.trim()
  if (q) c.push({ cle: 'q', texte: `« ${q} »`, retirer: () => { requete.value = '' } })
  if (filtres.orateur) c.push({ cle: 'orateur', texte: nomDans('orateurs', filtres.orateur), retirer: () => { filtres.orateur = '' } })
  if (filtres.livre) c.push({ cle: 'livre', texte: `Livre : ${nomDans('livres', filtres.livre)}`, retirer: () => { filtres.livre = '' } })
  if (filtres.serie) c.push({ cle: 'serie', texte: `Série : ${nomDans('series', filtres.serie)}`, retirer: () => { filtres.serie = '' } })
  if (filtres.annee) c.push({ cle: 'annee', texte: filtres.annee, retirer: () => { filtres.annee = '' } })
  for (const t of filtres.themes) {
    c.push({ cle: `theme-${t}`, texte: THEMES.find((x) => x.id === t)?.nom || t, retirer: () => { filtres.themes = filtres.themes.filter((x) => x !== t) } })
  }
  return c
})

// Aucun résultat : combien de vidéos on retrouverait en retirant un seul
// critère (hors recherche tapée, dont le calcul demanderait les paroles).
const suggestions = computed(() => {
  if (resultats.value.length) return []
  const sans = (cle) => {
    const f = { ...filtres, themes: [...filtres.themes] }
    if (cle.startsWith('theme-')) f.themes = f.themes.filter((t) => `theme-${t}` !== cle)
    else f[cle] = ''
    return parRecherche.value.filter((p) => correspond(p, f)).length
  }
  return criteres.value.filter((c) => c.cle !== 'q').map((c) => ({ ...c, reste: sans(c.cle) })).filter((c) => c.reste > 0)
})

const momentsOuverts = ref(new Set())
function basculerMoments(id) {
  const s = new Set(momentsOuverts.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  momentsOuverts.value = s
}
const affiches = computed(() => resultats.value.slice(0, limite.value))
const filtreActif = computed(() => Boolean(requete.value.trim() || nbFiltres.value))

// La recherche et les filtres sont gardés dans l'adresse
// (?recherche&q=…&orateur=…&themes=a,b…) : on peut partager un lien vers une
// recherche ou revenir en arrière sans la perdre.
const CLES_ADRESSE = ['q', 'annee', 'orateur', 'livre', 'serie', 'themes', 'tri']
let minuterie = null
watch([requete, () => ({ ...filtres, themes: [...filtres.themes] }), tri], () => {
  limite.value = PAR_PAGE
  clearTimeout(minuterie)
  minuterie = setTimeout(() => {
    const query = { ...route.query, recherche: null }
    for (const k of CLES_ADRESSE) delete query[k]
    if (requete.value.trim()) query.q = requete.value.trim()
    for (const k of ['annee', 'orateur', 'livre', 'serie']) if (filtres[k]) query[k] = filtres[k]
    if (filtres.themes.length) query.themes = filtres.themes.join(',')
    if (tri.value) query.tri = tri.value
    router.replace({ query })
  }, 400)
}, { deep: true })
onUnmounted(() => clearTimeout(minuterie))

const champ = ref(null)
function effacerRequete() {
  requete.value = ''
  champ.value?.focus()
}
function toutEffacer() {
  requete.value = ''
  Object.assign(filtres, { annee: '', orateur: '', livre: '', serie: '', themes: [] })
  tri.value = ''
}
// Depuis la fenêtre d'une vidéo : « toute la série », « toutes les vidéos de… ».
function voirSeulement(f) {
  toutEffacer()
  Object.assign(filtres, f)
  fermer()
  nextTick(() => document.getElementById('rp-titre')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
function validerRecherche() {
  // Sur téléphone, « Rechercher » du clavier : on le ferme pour montrer les résultats.
  champ.value?.blur()
}

const formatDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
function formaterDate(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : formatDate.format(d)
}

const dialogue = ref(null)
const videoOuverte = ref(null)
const debutOuvert = ref(0)
const infosOuverte = computed(() => (videoOuverte.value ? preparees.value.get(videoOuverte.value.id) : null))
async function ouvrir(v, debut = 0) {
  videoOuverte.value = v
  debutOuvert.value = Math.max(0, Math.floor(debut))
  await nextTick()
  dialogue.value?.showModal?.()
}
function fermer() {
  dialogue.value?.close?.()
  videoOuverte.value = null
}
</script>

<style scoped>
.rp {
  background: var(--bg-light);
  padding: 0 0 56px;
}

.rp-entete {
  background: linear-gradient(180deg, #eef3f9 0%, var(--bg-light) 100%);
  text-align: center;
  padding: 48px 16px 8px;
}

.rp-surtitre {
  margin: 0 0 6px;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--primary-pink);
}

.rp-titre {
  margin: 0 0 8px;
  font-size: clamp(1.9rem, 5vw, 2.8rem);
  color: var(--primary-blue);
}

.rp-sous-titre {
  margin: 0 auto 24px;
  max-width: 520px;
  color: var(--text-gray);
}

.rp-recherche {
  position: relative;
  max-width: 640px;
  margin: 0 auto;
}

.rp-recherche input {
  width: 100%;
  box-sizing: border-box;
  font: inherit;
  font-size: 17px; /* ≥ 16 px : évite le zoom automatique de Safari iOS */
  padding: 16px 48px 16px 50px;
  border: 2px solid transparent;
  border-radius: 999px;
  background: #fff;
  color: var(--text-dark);
  box-shadow: 0 8px 28px rgba(6, 72, 134, 0.12);
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
  -webkit-appearance: none;
  appearance: none;
}

.rp-recherche input::-webkit-search-cancel-button {
  display: none;
}

.rp-recherche input:focus {
  border-color: var(--primary-blue);
  box-shadow: 0 8px 28px rgba(6, 72, 134, 0.2);
}

.rp-loupe {
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--primary-blue);
  display: flex;
  pointer-events: none;
}

.rp-effacer {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: #eef1f6;
  color: var(--text-gray);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.rp-filtres-zone {
  max-width: 1100px;
  margin: 18px auto 0;
  text-align: left;
}

/* Bouton « Filtres » : téléphone seulement (le panneau est toujours
   visible sur grand écran). */
.rp-filtres-ouvrir {
  display: none;
  align-items: center;
  gap: 8px;
  margin: 0 auto;
  font: inherit;
  font-weight: 600;
  padding: 10px 18px;
  border-radius: 999px;
  border: 1px solid var(--border-light);
  background: #fff;
  color: var(--primary-blue);
  cursor: pointer;
}

.rp-filtres-ouvrir[aria-expanded="true"] .rp-chevron {
  transform: rotate(180deg);
}

.rp-pastille {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  box-sizing: border-box;
  border-radius: 999px;
  background: var(--primary-pink);
  color: #fff;
  font-size: 0.8rem;
  line-height: 22px;
  text-align: center;
}

.rp-filtres {
  background: #fff;
  border: 1px solid var(--border-light);
  border-radius: 16px;
  padding: 16px 18px 14px;
  box-shadow: 0 6px 20px rgba(6, 72, 134, 0.06);
}

.rp-aide {
  margin: 0 0 12px;
  font-size: 0.88rem;
  color: var(--text-gray);
}

.rp-selects {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}

/* Prédicateur et série ont les libellés les plus longs. */
@media (min-width: 901px) {
  .rp-selects {
    grid-template-columns: 1.4fr 1fr 1.6fr 0.8fr 0.9fr;
  }
}

.rp-champ {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-gray);
  min-width: 0;
}

.rp-champ select {
  font: inherit;
  font-size: 16px; /* évite le zoom automatique de Safari iOS */
  font-weight: 400;
  width: 100%;
  padding: 9px 32px 9px 12px;
  border: 1px solid var(--border-light);
  border-radius: 10px;
  color: var(--text-dark);
  background: #f7f9fc url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23064886' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 12px center;
  -webkit-appearance: none;
  appearance: none;
  text-overflow: ellipsis;
  cursor: pointer;
}

.rp-champ select:focus-visible {
  outline: 2px solid var(--primary-blue);
  outline-offset: 1px;
}

.rp-themes {
  margin-top: 14px;
}

.rp-themes-titre {
  margin: 0 0 8px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-gray);
}

.rp-themes-titre span {
  font-weight: 400;
}

.rp-themes-liste {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rp-puce-nombre {
  margin-left: 2px;
  font-size: 0.78rem;
  opacity: 0.7;
}

.rp-puce:disabled {
  opacity: 0.4;
  cursor: default;
}

.rp-actifs,
.rp-suggestions,
.rp-dialogue-liens {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.rp-actifs {
  justify-content: center;
  margin-top: 14px;
}

.rp-suggestions {
  justify-content: center;
  margin: 4px 0 12px;
}

.rp-dialogue-liens {
  margin: 0 0 14px;
}

.rp-actif {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: inherit;
  font-size: 0.88rem;
  padding: 6px 12px;
  border-radius: 999px;
  border: 0;
  background: #e3ecf7;
  color: var(--primary-blue);
  font-weight: 600;
  cursor: pointer;
  text-align: left;
}

.rp-actif:hover,
.rp-actif:focus-visible {
  background: #d2e1f3;
}

.rp-tout-effacer {
  font: inherit;
  font-size: 0.88rem;
  border: 0;
  background: none;
  color: var(--primary-pink);
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
  padding: 6px 4px;
}

.rp-carte-orateur {
  font-size: 0.88rem;
  color: var(--text-gray);
}

.rp-carte-serie {
  align-self: flex-start;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  background: #f3f7fc;
  color: var(--primary-blue);
}

.rp-carte-orateur mark {
  background: rgba(217, 119, 119, 0.22);
  color: inherit;
  border-radius: 3px;
}

.rp-puce {
  font: inherit;
  font-size: 0.9rem;
  padding: 7px 16px;
  border-radius: 999px;
  border: 1px solid var(--border-light);
  background: #fff;
  color: var(--text-dark);
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}

.rp-puce[aria-pressed="true"] {
  background: var(--primary-blue);
  border-color: var(--primary-blue);
  color: #fff;
}

.rp-corps {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px 0;
}

.rp-statut {
  text-align: center;
  color: var(--text-gray);
  margin: 4px 0 20px;
}

.rp-statut strong {
  color: var(--text-dark);
}

.rp-avertissement {
  max-width: 560px;
  margin: -8px auto 20px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e6;
  color: #7a5200;
  font-size: 0.9rem;
  text-align: center;
}

.rp-grille {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 24px;
}

.rp-carte-cadre {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 16px;
  overflow: hidden;
  transition: transform 0.2s, box-shadow 0.2s;
}

.rp-carte-cadre:hover,
.rp-carte-cadre:focus-within {
  transform: translateY(-4px);
  box-shadow: 0 14px 30px rgba(6, 72, 134, 0.16);
}

.rp-carte-bouton {
  display: flex;
  flex-direction: column;
  flex: 1 0 auto;
  width: 100%;
  padding: 0;
  text-align: left;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.rp-carte-bouton:focus-visible {
  outline: 3px solid var(--primary-blue);
  outline-offset: -3px;
}

/* Moments où l'expression est dite */
.rp-moments {
  border-top: 1px solid var(--border-light);
}

.rp-moments-bouton {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 12px 16px;
  font: inherit;
  font-size: 0.92rem;
  color: var(--primary-blue);
  background: #f3f7fc;
  border: 0;
  cursor: pointer;
  text-align: left;
}

.rp-moments-bouton span {
  flex: 1;
}

.rp-chevron {
  transition: transform 0.2s;
}

.rp-moments-bouton[aria-expanded="true"] .rp-chevron {
  transform: rotate(180deg);
}

.rp-moments-liste {
  list-style: none;
  margin: 0;
  padding: 4px 8px 10px;
  max-height: 280px;
  overflow-y: auto;
  background: #f3f7fc;
}

.rp-moment {
  display: flex;
  gap: 10px;
  align-items: baseline;
  width: 100%;
  padding: 8px;
  font: inherit;
  font-size: 0.88rem;
  text-align: left;
  color: var(--text-gray);
  background: none;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
}

.rp-moment:hover,
.rp-moment:focus-visible {
  background: #fff;
}

.rp-moment-temps {
  flex: 0 0 auto;
  min-width: 52px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--primary-blue);
  color: #fff;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.rp-moment-extrait mark {
  background: rgba(217, 119, 119, 0.22);
  color: inherit;
  border-radius: 3px;
}

.rp-moments-reste {
  padding: 6px 8px;
  font-size: 0.85rem;
  color: var(--text-light);
}

.rp-paroles-info {
  text-align: center;
  margin: -12px 0 20px;
  font-size: 0.88rem;
  color: var(--text-light);
}

.rp-vignette {
  position: relative;
  display: block;
  aspect-ratio: 16 / 9;
  background: #e9edf3;
  overflow: hidden;
}

.rp-vignette img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.35s;
}

.rp-carte-cadre:hover .rp-vignette img {
  transform: scale(1.04);
}

.rp-play {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 56px;
  height: 56px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
  transition: transform 0.2s;
}

.rp-play::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-35%, -50%);
  border-style: solid;
  border-width: 10px 0 10px 16px;
  border-color: transparent transparent transparent var(--primary-blue);
}

.rp-carte-cadre:hover .rp-play {
  transform: translate(-50%, -50%) scale(1.08);
}

.rp-carte-texte {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px 18px;
}

.rp-carte-date {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--primary-pink);
}

.rp-carte-titre {
  font-weight: 700;
  line-height: 1.35;
  color: var(--text-dark);
}

.rp-carte-titre mark {
  background: rgba(217, 119, 119, 0.22);
  color: inherit;
  border-radius: 3px;
  padding: 0 1px;
}

/* Cartes fantômes pendant le chargement */
.rp-fantome {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 16px;
  overflow: hidden;
  padding-bottom: 18px;
}

.rp-fantome .rp-vignette,
.rp-ligne {
  background: linear-gradient(90deg, #eceff4 0%, #f6f8fb 50%, #eceff4 100%);
  background-size: 200% 100%;
  animation: rp-reflet 1.3s ease-in-out infinite;
}

.rp-ligne {
  display: block;
  height: 14px;
  margin: 16px 16px 0;
  border-radius: 7px;
}

.rp-ligne-courte {
  width: 45%;
  margin-top: 10px;
}

@keyframes rp-reflet {
  from { background-position: 100% 0; }
  to { background-position: -100% 0; }
}

@media (prefers-reduced-motion: reduce) {
  .rp-fantome .rp-vignette,
  .rp-ligne {
    animation: none;
  }
}

.rp-erreur,
.rp-vide {
  max-width: 560px;
  margin: 8px auto 0;
  padding: 28px 24px;
  border-radius: 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  text-align: center;
  color: var(--text-gray);
}

.rp-erreur-titre,
.rp-vide-titre {
  margin: 0 0 8px;
  font-weight: 700;
  font-size: 1.1rem;
  color: var(--text-dark);
}

.rp-erreur-texte {
  margin: 0 0 18px;
}

.rp-erreur-actions {
  display: flex;
  gap: 16px;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
}

.rp-erreur-detail {
  margin: 18px 0 0;
  font-size: 0.78rem;
  color: var(--text-light);
  word-break: break-word;
}

.rp-bouton {
  font: inherit;
  font-weight: 600;
  border: 0;
  border-radius: 999px;
  padding: 12px 26px;
  background: var(--primary-blue);
  color: #fff;
  cursor: pointer;
}

.rp-bouton-clair {
  background: #eef3f9;
  color: var(--primary-blue);
  margin-top: 8px;
}

.rp-lien {
  color: var(--primary-blue);
  font-weight: 600;
}

.rp-plus {
  text-align: center;
  margin-top: 32px;
}

.rp-dialogue {
  width: min(960px, calc(100vw - 24px));
  max-height: calc(100vh - 24px);
  padding: 0;
  border: 0;
  border-radius: 16px;
  overflow: auto;
}

.rp-dialogue::backdrop {
  background: rgba(10, 14, 30, 0.8);
}

.rp-dialogue-contenu {
  position: relative;
}

.rp-fermer {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.rp-lecteur {
  position: relative;
  aspect-ratio: 16 / 9;
  background: #000;
}

.rp-lecteur iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.rp-dialogue-texte {
  padding: 18px 22px 22px;
}

.rp-dialogue-texte h2 {
  margin: 4px 0 10px;
  font-size: 1.3rem;
  color: var(--text-dark);
}

.rp-description {
  white-space: pre-line;
  color: var(--text-gray);
  max-height: 28vh;
  overflow: auto;
  margin: 0 0 14px;
}

/* Repli sans JavaScript : règles .no-js dans assets/css/no-js.css (jamais
   dans un style scoped, voir CLAUDE.md). */
.rp-sans-js {
  display: none;
}

.rp-sans-js .rp-bouton {
  display: inline-block;
  margin-top: 8px;
  text-decoration: none;
}

.rp-masque {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 600px) {
  .rp-entete {
    padding-top: 32px;
  }
  .rp-filtres-ouvrir {
    display: flex;
  }
  .rp-filtres {
    display: none;
    margin-top: 12px;
    padding: 14px;
  }
  .rp-filtres.rp-filtres-ouverts {
    display: block;
  }
  .rp-selects {
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .rp-champ-large {
    grid-column: 1 / -1;
  }
  .rp-puce {
    padding: 6px 12px;
  }
  .rp-grille {
    gap: 16px;
  }
}
</style>
