<template>
  <section
    v-if="slides.length"
    class="block-diaporama"
    :class="[visibilityClasses, animClass, { 'dia-raccord': raccord }]"
    :style="{ background: backgroundColor, color: textColor }"
    role="region"
    aria-roledescription="carrousel"
    :aria-label="title || regionLabel"
    @mouseenter="survol = true"
    @mouseleave="survol = false"
    @touchstart.passive="onToucher"
    @focusin="focusDedans = true"
    @focusout="onFocusOut"
  >
    <div class="dia-inner" :class="{ 'avec-mosaique': avecMosaique }" :style="{ '--dia-largeur': largeurPx + 'px' }">
      <h2 v-if="title" class="dia-title" data-field-key="title" :style="fieldFontStyle(fieldFonts, 'title', fieldFontSizes)">{{ title }}</h2>
      <div class="dia-corps">
      <div class="dia-cadre" :style="legendes ? undefined : { '--dia-leg': '0px' }">
        <!-- Piste à défilement natif (scroll-snap) : sans JavaScript, on fait
             toujours défiler les affiches au doigt, à la molette ou au
             clavier ; le script n'ajoute que le défilement automatique, les
             flèches et les points. -->
        <div
          ref="piste"
          class="dia-piste"
          tabindex="0"
          :aria-label="title || regionLabel"
          @scroll.passive="majPosition"
        >
          <div
            v-for="(slide, i) in slides"
            :key="(slide.agenda ? 'agenda:' : '') + slide.image + i"
            class="dia-slide"
            :class="{ 'dia-slide-agenda': slide.agenda }"
            role="group"
            aria-roledescription="diapositive"
            :aria-label="`${slideLabel} ${i + 1} / ${slides.length}`"
          >
            <component
              :is="slide.link ? (estInterne(slide.link) ? NuxtLink : 'a') : 'div'"
              :to="slide.link && estInterne(slide.link) ? slide.link : undefined"
              :href="slide.link && !estInterne(slide.link) ? slide.link : undefined"
              :target="slide.link && !estInterne(slide.link) ? '_blank' : undefined"
              :rel="slide.link && !estInterne(slide.link) ? 'noopener' : undefined"
              :tabindex="slide.link && i !== position ? -1 : undefined"
              class="dia-lien"
              @click="onClick"
            >
              <!-- Affiche venue de l'agenda : ImageAgenda écrit la date et
                   l'heure de la séance sur une affiche automatique. -->
              <ImageAgenda
                v-if="slide.agenda"
                :src="image(slide)"
                :alt="slide.alt"
                :date="slide.date"
                :heure="slide.heure"
                :titre="slide.titre"
                :rythme="slide.rythme"
                :prioritaire="true"
                class="dia-image-agenda"
              />
              <img
                v-if="!slide.agenda"
                :src="image(slide)"
                :alt="slide.alt || ''"
                class="dia-image"
                width="1600"
                height="900"
                loading="eager"
                :fetchpriority="i === 0 ? 'high' : undefined"
                decoding="async"
                draggable="false"
              />
            </component>
            <!-- Texte sous chaque affiche : sous l'image plutôt que dessus, pour
                 ne jamais cacher la date, l'heure ou le logo d'une affiche. -->
            <p v-if="legendes" class="dia-legende" :style="{ background: legendeFond, color: legendeCouleur }">
              <strong v-if="legendeDe(slide).titre" class="dia-legende-titre">{{ legendeDe(slide).titre }}</strong>
              <span v-if="legendeDe(slide).detail" class="dia-legende-detail">{{ legendeDe(slide).detail }}</span>
            </p>
            <span v-if="isAdmin && slide.agenda" class="dia-badge dia-badge-agenda">{{ ADMIN.badgeAgenda }}</span>
            <span v-else-if="isAdmin && badgeNonPubliee(slide)" class="dia-badge dia-badge-brouillon" data-testid="diaporama-badge-brouillon">{{ badgeNonPubliee(slide) }}</span>
            <span v-else-if="isAdmin && alertesParSlide.get(slide)?.length" class="dia-badge dia-badge-alerte">{{ ADMIN.badgeAlerte }}</span>
          </div>
        </div>
        <template v-if="slides.length > 1">
          <button type="button" class="dia-fleche dia-fleche-prec" :aria-label="prevLabel" @click="aller(-1, true)">
            <span aria-hidden="true">‹</span>
          </button>
          <button type="button" class="dia-fleche dia-fleche-suiv" :aria-label="nextLabel" @click="aller(1, true)">
            <span aria-hidden="true">›</span>
          </button>
        </template>
      </div>
      <!-- Mosaïque : toutes les affiches d'un coup d'œil ; toucher une
           miniature y saute, la slide montrée est mise en évidence. Sous le
           diaporama sur téléphone, à côté sur grand écran. Remplace les points. -->
      <div v-if="avecMosaique" class="dia-mosaique" data-testid="diaporama-mosaique">
        <div ref="mosaique" class="dia-mosaique-liste">
          <button
            v-for="(slide, i) in slides"
            :key="'mini:' + (slide.agenda ? 'agenda:' : '') + slide.image + i"
            type="button"
            class="dia-mini"
            :class="{ 'dia-mini-active': i === position }"
            :aria-label="`${slideLabel} ${i + 1}`"
            :aria-current="i === position ? 'true' : undefined"
            :title="legendeDe(slide).titre || slide.alt || ''"
            @click="allerA(i, true)"
          >
            <ImageAgenda
              v-if="slide.agenda"
              :src="image(slide)"
              alt=""
              :date="slide.date"
              :heure="slide.heure"
              :titre="slide.titre"
              :rythme="slide.rythme"
              :echelle="0.25"
              class="dia-mini-image"
            />
            <img v-else :src="image(slide)" alt="" class="dia-mini-image" width="160" height="90" loading="lazy" decoding="async" draggable="false" />
          </button>
        </div>
      </div>
      </div>
      <div v-if="slides.length > 1 || telechargementAffiche" class="dia-commandes">
        <button
          v-if="slides.length > 1"
          type="button"
          class="dia-pause"
          :aria-label="enPause ? playLabel : pauseLabel"
          :title="enPause ? playLabel : pauseLabel"
          :style="{ color: textColor, borderColor: textColor }"
          @click="basculerPause"
        >
          <span v-if="enPause" aria-hidden="true">▶</span>
          <span v-else aria-hidden="true">❚❚</span>
        </button>
        <div v-if="!avecMosaique && slides.length > 1" class="dia-points">
          <button
            v-for="(slide, i) in slides"
            :key="i"
            type="button"
            class="dia-point"
            :class="{ 'dia-point-actif': i === position }"
            :aria-label="`${slideLabel} ${i + 1}`"
            :aria-current="i === position ? 'true' : undefined"
            :style="{ background: textColor }"
            @click="allerA(i, true)"
          ></button>
        </div>
        <!-- Télécharger l'affiche montrée : l'image d'origine, ou pour une
             affiche de l'agenda, l'affiche dessinée avec sa date et son heure. -->
        <button
          v-if="telechargementAffiche"
          type="button"
          class="dia-telecharger"
          data-testid="diaporama-telecharger"
          :disabled="telechargementEnCours"
          :style="{ color: textColor, borderColor: textColor }"
          @click="telecharger"
        >
          <span aria-hidden="true">⬇</span>
          <span>{{ telechargementEnCours ? downloadBusyLabel : downloadLabel }}</span>
        </button>
      </div>
      <!-- Admin : l'état de l'alignement avec l'agenda, visible sans faire
           défiler les affiches une à une. -->
      <div v-if="isAdmin" class="dia-verif" data-testid="diaporama-verif" :class="{ 'dia-verif-ok': !alertesAdmin.length }">
        <p class="dia-verif-titre">{{ titreVerif }}</p>
        <ul v-if="alertesAdmin.length">
          <li v-for="(a, k) in alertesAdmin" :key="k">{{ a }}</li>
        </ul>
        <p v-if="masquees.length" class="dia-verif-note">{{ noteMasquees }}</p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, inject, onMounted, onUnmounted, ref, resolveComponent, watch } from 'vue'
import { fieldFontStyle } from '~/utils/fonts.js'
import { sourceSure } from '~/utils/safeLink.js'
import {
  estAVenir,
  estNonPubliee,
  estPerimee,
  fusionnerSlides,
  jourLisible,
  jourParis,
  slidesAffichees,
  slidesAgenda,
  legendeDe,
  extensionImage,
  nomFichierSlide,
  titreNet,
  verifierSlide,
} from '~/utils/diaporama.js'
import { afficheSeance, modelePourImage } from '~/utils/posterTemplates.js'
import ImageAgenda from '~/components/ImageAgenda.vue'
import { RACCORD, raccordCss } from '~/utils/raccordBanniere.js'

const NuxtLink = resolveComponent('NuxtLink')

const props = defineProps({
  title: { type: String, default: '' },
  items: { type: Array, default: () => [] },
  interval: { type: Number, default: 6 },
  regionLabel: { type: String, default: "À l'affiche" },
  prevLabel: { type: String, default: 'Affiche précédente' },
  nextLabel: { type: String, default: 'Affiche suivante' },
  pauseLabel: { type: String, default: 'Mettre le diaporama en pause' },
  playLabel: { type: String, default: 'Relancer le diaporama' },
  slideLabel: { type: String, default: 'Affiche' },
  downloadLabel: { type: String, default: "Télécharger l'affiche" },
  downloadBusyLabel: { type: String, default: 'Préparation…' },
  agenda: { type: Boolean, default: true },
  agendaHebdo: { type: Boolean, default: true },
  legendes: { type: Boolean, default: true },
  mosaique: { type: Boolean, default: true },
  legendeFond: { type: String, default: '#06182b' },
  legendeCouleur: { type: String, default: '#ffffff' },
  largeurMax: { type: Number, default: 900 },
  agendaJours: { type: Number, default: 30 },
  backgroundColor: { type: String, default: '#0b2440' },
  textColor: { type: String, default: '#ffffff' },
  animation: { type: String, default: 'none' },
  // Raccord avec la bannière (hero) qui précède : voir `assets/css/main.css`.
  raccord: { type: Boolean, default: true },
  raccordHaut: { type: Number, default: RACCORD.haut },
  raccordChev: { type: Number, default: RACCORD.chev },
  raccordEcart: { type: Number, default: RACCORD.ecart },
  raccordHautMobile: { type: Number, default: RACCORD.hautMobile },
  raccordChevMobile: { type: Number, default: RACCORD.chevMobile },
  raccordEcartMobile: { type: Number, default: RACCORD.ecartMobile },
  isTriggered: { type: Boolean, default: false },
  blockId: { type: String, default: '' },
  visibility: { type: Object, default: () => ({}) },
  fieldFonts: { type: Object, default: () => ({}) },
  fieldFontSizes: { type: Object, default: () => ({}) },
})

const isAdmin = inject('isAdmin', ref(false))

// Réglages du raccord avec la bannière : variables CSS posées sur ce bloc et
// sur la bannière qui le précède (la feuille de style ne peut pas lire d'un
// bloc voisin autrement). Dans l'en-tête, donc présentes dès le rendu serveur.
useHead(() => ({
  style: props.raccord && props.blockId
    ? [{ key: `raccord-${props.blockId}`, innerHTML: raccordCss(props.blockId, props) }]
    : [],
}))

// Jour de référence calculé au rendu serveur et transmis tel quel au client
// (useState) : l'hydratation voit exactement la même liste que le HTML, même
// si la page vient d'un cache. Le vrai jour du visiteur est repris au montage.
const jour = useState('diaporama-jour', () => jourParis())

// Agenda (Worker événements) : chargé côté client seulement, comme partout
// sur le site ; la requête est partagée avec l'en-tête (lien Événements),
// donc aucun appel de plus. Au rendu serveur, seules les affiches posées à la
// main sont dans le HTML ; celles de l'agenda arrivent au montage.
const { evenements, loading: evenementsEnCours, erreur: evenementsErreur } = useChurchEvents()

const agendaCalcule = computed(() => {
  if (!props.agenda || evenementsErreur.value) return { ajoutees: [], ecartees: [], remplacees: [] }
  return slidesAgenda(evenements.value, props.items, { aujourdhui: jour.value, jours: props.agendaJours, hebdo: props.agendaHebdo })
})
const nbAgenda = computed(() => agendaCalcule.value.ajoutees.length)

// En admin, les affiches périmées restent visibles (signalées) pour qu'on
// puisse les retrouver et les retirer ; sur le site, elles disparaissent.
// Une affiche dépassée, ou remplacée par l'affiche à jour de l'agenda, n'est
// montrée nulle part, admin compris : seule la liste du bloc (menu latéral)
// la garde, pour qu'on puisse la retirer.
const remplacees = computed(() => new Set(agendaCalcule.value.remplacees))
// Brouillons et affiches programmées (« Afficher à partir du ») : montrés
// seulement dans l'admin, avec une étiquette, pour être vérifiés avant leur
// sortie. Les visiteurs ne les voient pas.
const manuelles = computed(() => slidesAffichees(props.items, jour.value, { avecNonPubliees: isAdmin.value })
  .filter((s) => !remplacees.value.has(s)))
const slides = computed(() => fusionnerSlides(manuelles.value, agendaCalcule.value.ajoutees))
// Affiches de la liste qui ne sont plus montrées : à retirer du bloc.
const masquees = computed(() => {
  const avec = (props.items || []).filter((s) => s && String(s.image || '').trim())
  return avec.filter((s) => estPerimee(s, jour.value) || remplacees.value.has(s))
})

// ─── Alertes (admin) ──────────────────────────────────────────────────────
// Messages vus seulement dans l'admin : écrits ici, pas dans les réglages
// du bloc (rien de visible pour les visiteurs).
const ADMIN = {
  badgeAgenda: "📅 Depuis l'agenda (à modifier dans Événements)",
  badgeAlerte: "⚠ À vérifier : ne correspond plus à l'agenda",
  badgeBrouillon: "🕓 Pas encore publiée : visible seulement dans l'admin",
  badgeProgrammee: (jour) => `🕓 Publiée à partir du ${jour}`,
}
function badgeNonPubliee(slide) {
  if (slide.agenda || !estNonPubliee(slide, jour.value)) return ''
  if (slide.brouillon) return ADMIN.badgeBrouillon
  return estAVenir(slide, jour.value) ? ADMIN.badgeProgrammee(jourLisible(slide.debut)) : ''
}
const alertesParSlide = computed(() => {
  const m = new Map()
  if (!isAdmin.value || evenementsEnCours.value || evenementsErreur.value) return m
  for (const s of manuelles.value) m.set(s, verifierSlide(s, evenements.value, jour.value))
  return m
})

function nomAffiche(s) {
  const n = (props.items || []).indexOf(s) + 1
  const texte = String(s.alt || '').split(/[.:,]/)[0].trim()
  return `Affiche ${n}${texte ? ` (« ${texte.slice(0, 50)} »)` : ''}`
}

const alertesAdmin = computed(() => {
  if (!isAdmin.value || evenementsEnCours.value) return []
  if (evenementsErreur.value) return ["Agenda injoignable pour l'instant : impossible de vérifier les affiches. Recharge la page dans un moment."]
  const sortie = []
  for (const [s, alertes] of alertesParSlide.value) for (const a of alertes) sortie.push(`${nomAffiche(s)} : ${a}`)
  if (props.agenda) {
    for (const e of agendaCalcule.value.ecartees) {
      sortie.push(
        `« ${titreNet(e.evt.titre)} » du ${jourLisible(e.jour)} n'est pas ajoutée au diaporama : son image dans l'agenda est l'affiche du ${jourLisible(e.dateImage)}. ` +
          'Dans 📅 Événements, choisis « Affiche automatique » ou mets la bonne affiche.',
      )
    }
  }
  return sortie
})

const titreVerif = computed(() => {
  if (evenementsEnCours.value) return "Vérification avec l'agenda…"
  const n = alertesAdmin.value.length
  if (n) return `⚠ ${n} point${n > 1 ? 's' : ''} à vérifier avec l'agenda`
  const a = nbAgenda.value
  return `✓ Diaporama aligné sur l'agenda${a ? ` (${a} affiche${a > 1 ? 's' : ''} ajoutée${a > 1 ? 's' : ''} d'office depuis l'agenda)` : ''}.`
})
const noteMasquees = computed(() => {
  const m = masquees.value.length
  return `${m} affiche${m > 1 ? 's' : ''} dépassée${m > 1 ? 's' : ''} ou remplacée${m > 1 ? 's' : ''} par celle de l'agenda ne s'affiche${m > 1 ? 'nt' : ''} plus : tu peux ${m > 1 ? 'les' : 'la'} retirer de la liste du bloc.`
})

// Largeur maximale du diaporama : une affiche 16:9 de 1100 px de large mesure
// plus de 600 px de haut, trop pour un écran d'ordinateur. Bornée aussi par la
// hauteur de la fenêtre (voir .dia-inner).
const largeurPx = computed(() => Math.min(Math.max(Number(props.largeurMax) || 900, 480), 1200))

const animClass = computed(() => {
  if (!props.animation || props.animation === 'none') return ''
  return `block-anim-${props.animation} ${props.isTriggered ? 'triggered' : ''}`
})

const visibilityClasses = computed(() => ({
  'hide-mobile': props.visibility?.mobile === false,
  'hide-tablet': props.visibility?.tablet === false,
  'hide-desktop': props.visibility?.desktop === false,
}))

function image(slide) {
  return sourceSure(slide?.image)
}

function estInterne(lien) {
  return String(lien || '').startsWith('/')
}

// En admin, un clic sur une affiche doit sélectionner le bloc, pas suivre le
// lien (même principe que le bandeau).
function onClick(e) {
  if (isAdmin.value) e.preventDefault()
}

// ─── Position ─────────────────────────────────────────────────────────────
const piste = ref(null)
const position = ref(0)

function majPosition() {
  const el = piste.value
  if (!el || !el.clientWidth) return
  position.value = Math.max(0, Math.min(slides.value.length - 1, Math.round(el.scrollLeft / el.clientWidth)))
}

function allerA(i, parVisiteur = false) {
  const el = piste.value
  if (!el) return
  if (parVisiteur) relancerMinuteur()
  el.scrollTo({ left: i * el.clientWidth, behavior: mouvementReduit() ? 'auto' : 'smooth' })
}

function aller(delta, parVisiteur = false) {
  const n = slides.value.length
  if (!n) return
  allerA((position.value + delta + n) % n, parVisiteur)
}

// ─── Téléchargement ───────────────────────────────────────────────────────
// Le fichier est d'abord lu (fetch) puis proposé avec un nom lisible : sans
// cela, l'attribut `download` est ignoré pour une image d'un autre site et le
// navigateur l'ouvrirait au lieu de l'enregistrer. Si la lecture échoue
// (image d'un site qui l'interdit), l'image s'ouvre dans un nouvel onglet,
// d'où on peut toujours l'enregistrer.
const telechargementEnCours = ref(false)
const telechargementAffiche = true

async function sourceTelechargement(slide) {
  const src = image(slide)
  const modele = slide.agenda ? modelePourImage(src) : null
  if (!modele) return src
  return afficheSeance(modele, { date: slide.date, heure: slide.heure, titre: slide.titre, rythme: slide.rythme, url: src, echelle: 1 })
}

async function telecharger() {
  const slide = slides.value[position.value]
  if (!slide || telechargementEnCours.value) return
  telechargementEnCours.value = true
  let url = ''
  try {
    url = await sourceTelechargement(slide)
    if (!url) return
    const reponse = await fetch(url, { signal: AbortSignal.timeout(20000) })
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
    const blob = await reponse.blob()
    const lien = document.createElement('a')
    const objet = URL.createObjectURL(blob)
    lien.href = objet
    lien.download = nomFichierSlide(slide, position.value + 1, extensionImage(blob.type, url))
    document.body.appendChild(lien)
    lien.click()
    lien.remove()
    setTimeout(() => URL.revokeObjectURL(objet), 10000)
  } catch {
    if (url) window.open(url, '_blank', 'noopener')
  } finally {
    telechargementEnCours.value = false
  }
}

// ─── Mosaïque ─────────────────────────────────────────────────────────────
const avecMosaique = computed(() => props.mosaique !== false && slides.value.length > 1)
const mosaique = ref(null)
// La miniature de la slide montrée reste visible dans la mosaïque : on fait
// défiler la mosaïque elle-même (jamais la page, contrairement à scrollIntoView).
function montrerMiniActive() {
  const liste = mosaique.value
  const mini = liste?.children?.[position.value]
  if (!liste || !mini) return
  const horizontal = liste.scrollWidth > liste.clientWidth + 1
  if (horizontal) {
    const cible = mini.offsetLeft - (liste.clientWidth - mini.offsetWidth) / 2
    liste.scrollTo({ left: Math.max(0, cible), behavior: mouvementReduit() ? 'auto' : 'smooth' })
  } else if (liste.scrollHeight > liste.clientHeight + 1) {
    const cible = mini.offsetTop - (liste.clientHeight - mini.offsetHeight) / 2
    liste.scrollTo({ top: Math.max(0, cible), behavior: mouvementReduit() ? 'auto' : 'smooth' })
  }
}
watch(position, montrerMiniActive)

// ─── Défilement automatique ──────────────────────────────────────────────
// Arrêté : au survol, au toucher (téléphone), quand le clavier est dans le diaporama, onglet caché,
// en admin, et d'office si le visiteur a demandé moins d'animations
// (le bouton lecture reste disponible). Le bouton pause l'arrête pour de bon.
const pauseVisiteur = ref(false)
const survol = ref(false)
const focusDedans = ref(false)
const ongletCache = ref(false)
let minuteur = null

function mouvementReduit() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

const enPause = computed(() => pauseVisiteur.value)
const defileActif = computed(
  () => !pauseVisiteur.value && !survol.value && !focusDedans.value && !ongletCache.value && !isAdmin.value && slides.value.length > 1,
)

function arreterMinuteur() {
  if (minuteur) clearInterval(minuteur)
  minuteur = null
}

function relancerMinuteur() {
  arreterMinuteur()
  if (!defileActif.value) return
  const secondes = Math.min(Math.max(Number(props.interval) || 6, 3), 60)
  minuteur = setInterval(() => aller(1), secondes * 1000)
}

function basculerPause() {
  pauseVisiteur.value = !pauseVisiteur.value
}

// Téléphone : dès que le visiteur touche le diaporama (pour lire une affiche,
// la faire glisser…), il s'arrête pour de bon, comme avec le bouton pause —
// qui affiche alors « lecture » pour relancer. Le bouton lui-même est exclu :
// sinon toucher « pause » arrêtait puis relançait aussitôt.
function onToucher(e) {
  if (e.target?.closest?.('.dia-pause')) return
  pauseVisiteur.value = true
}

function onFocusOut(e) {
  if (!e.currentTarget?.contains(e.relatedTarget)) focusDedans.value = false
}

function onVisibilite() {
  ongletCache.value = document.hidden
}

watch(defileActif, relancerMinuteur)
watch(() => props.interval, relancerMinuteur)
watch(slides, () => {
  if (position.value > slides.value.length - 1) position.value = 0
})

onMounted(() => {
  jour.value = jourParis()
  if (mouvementReduit()) pauseVisiteur.value = true
  document.addEventListener('visibilitychange', onVisibilite)
  relancerMinuteur()
})

onUnmounted(() => {
  arreterMinuteur()
  document.removeEventListener('visibilitychange', onVisibilite)
})
</script>

<style scoped>
.block-diaporama {
  padding: 40px 16px 28px;
}
.dia-inner {
  /* Jamais plus haut qu'environ 70 % de la fenêtre (affiche 16:9 + texte). */
  max-width: min(var(--dia-largeur, 900px), calc(70vh * 16 / 9));
  margin: 0 auto;
}
.dia-title {
  margin: 0 0 20px;
  text-align: center;
  font-size: clamp(1.5em, 4vw, 2.1em);
}
.dia-corps { position: relative; }
.dia-cadre {
  position: relative;
  /* Hauteur minimale du texte sous l'affiche (deux lignes) ; il grandit au
     besoin plutôt que de couper le titre ou la ligne date · heure · rythme. */
  --dia-leg: 76px;
  /* Unités du cadre : les flèches se centrent sur l'affiche (16:9) quelle que
     soit la hauteur du texte dessous. */
  container-type: inline-size;
}
.dia-piste {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  border-radius: 14px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25);
  background: rgba(0, 0, 0, 0.2);
}
.dia-piste::-webkit-scrollbar { display: none; }
.dia-piste:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
.dia-slide {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 0 0 100%;
  min-width: 0;
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
.dia-lien {
  display: block;
  flex: none;
  width: 100%;
  aspect-ratio: 16 / 9;
  color: inherit;
  text-decoration: none;
}
.dia-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
}
/* Affiche de l'agenda : cadre 16:9 d'ImageAgenda, sur le fond du diaporama
   (une image d'un autre format est montrée en entier, sans recadrage). */
.dia-slide :deep(.dia-image-agenda) {
  height: 100%;
  background: transparent;
}
/* Hauteur minimale réservée : le cadre ne saute pas d'une affiche à l'autre.
   Toutes les diapositives prennent la hauteur de la plus haute (flex), et le
   texte, qui s'étire, garde son fond jusqu'en bas. */
.dia-legende {
  margin: 0;
  flex: 1 0 auto;
  min-height: var(--dia-leg);
  box-sizing: border-box;
  padding: 10px 20px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  text-align: left;
}
.dia-legende-titre {
  font-size: clamp(1em, 2.6vw, 1.3em);
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.dia-legende-detail {
  font-size: clamp(0.85em, 2.1vw, 1.02em);
  opacity: 0.88;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.dia-legende-detail::first-letter { text-transform: uppercase; }
.dia-badge {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 6px 12px;
  border-radius: 999px;
  background: #c0392b;
  color: #fff;
  font-size: 0.85em;
  font-weight: 700;
}
.dia-badge-agenda { background: #1f5fa8; }
.dia-badge-alerte { background: #d35400; }
.dia-badge-brouillon { background: #5b4b8a; }
.dia-verif {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 10px;
  background: #fff4e5;
  color: #5a3200;
  border: 2px solid #e67e22;
  font-size: 0.92em;
  text-align: left;
}
.dia-verif-ok {
  background: #eaf7ee;
  color: #1d5b2e;
  border-color: #2e8b57;
}
.dia-verif-titre { margin: 0; font-weight: 700; }
.dia-verif-note { margin: 8px 0 0; }
.dia-verif ul { margin: 8px 0 0; padding-left: 20px; }
.dia-verif li + li { margin-top: 6px; }
.dia-fleche {
  position: absolute;
  top: calc(100cqw * 9 / 32);
  transform: translateY(-50%);
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 1.8em;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 0 4px;
  transition: background 0.2s;
}
.dia-fleche:hover, .dia-fleche:focus-visible { background: rgba(0, 0, 0, 0.7); }
.dia-fleche:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.dia-fleche-prec { left: 12px; }
.dia-fleche-suiv { right: 12px; }
.dia-commandes {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 16px;
}
.dia-pause {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid;
  background: transparent;
  font-size: 0.8em;
  cursor: pointer;
  opacity: 0.8;
  display: flex;
  align-items: center;
  justify-content: center;
}
.dia-pause:hover { opacity: 1; }
.dia-pause:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.dia-telecharger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid;
  background: transparent;
  font: inherit;
  font-size: 0.9em;
  cursor: pointer;
  opacity: 0.85;
}
.dia-telecharger:hover { opacity: 1; }
.dia-telecharger:disabled { cursor: progress; opacity: 0.6; }
.dia-telecharger:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.dia-points {
  display: flex;
  gap: 10px;
}
/* Cible tactile de 24 px autour d'un point de 10 px. */
.dia-point {
  width: 10px;
  height: 10px;
  padding: 0;
  border: 7px solid transparent;
  box-sizing: content-box;
  background-clip: content-box !important;
  border-radius: 50%;
  cursor: pointer;
  opacity: 0.35;
}
.dia-point-actif { opacity: 1; }
/* Écran tactile : zone de 34 px autour du même point de 10 px (44 px d'un
   point à l'autre avec l'écart), le dessin ne change pas. */
@media (pointer: coarse) {
  .dia-point { border-width: 12px; }
}
.dia-point:focus-visible { outline: 2px solid currentColor; }

/* ─── Mosaïque ─── */
.dia-mosaique { margin-top: 12px; }
.dia-mosaique-liste {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: thin;
  padding: 4px;
}
.dia-mini {
  flex: 0 0 auto;
  width: 120px;
  aspect-ratio: 16 / 9;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.25);
  /* Bordure de la miniature active : couleur du texte du bloc. */
  color: inherit;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.2s, border-color 0.2s, transform 0.2s;
}
.dia-mini:hover, .dia-mini:focus-visible { opacity: 0.9; }
.dia-mini:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.dia-mini-active {
  opacity: 1;
  border-color: currentColor;
  transform: scale(1.04);
}
.dia-mini-image,
.dia-mini :deep(.dia-mini-image) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: transparent;
  pointer-events: none;
}
/* Grand écran : la mosaïque en colonne à droite, à la hauteur du diaporama. */
@media (min-width: 1000px) {
  .dia-inner.avec-mosaique {
    max-width: calc(min(var(--dia-largeur, 900px), calc(70vh * 16 / 9)) + 196px);
  }
  .avec-mosaique .dia-corps {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 180px;
    gap: 16px;
  }
  .avec-mosaique .dia-mosaique { margin-top: 0; position: relative; }
  .avec-mosaique .dia-mosaique-liste {
    position: absolute;
    inset: 0;
    flex-direction: column;
    overflow-x: hidden;
    overflow-y: auto;
  }
  .avec-mosaique .dia-mini { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .dia-mini { transition: none; }
  .dia-mini-active { transform: none; }
}

@media (max-width: 600px) {
  .block-diaporama { padding: 24px 0 20px; }
  .dia-mosaique-liste { padding: 4px 12px; }
  .dia-mini { width: 96px; }
  .dia-piste { border-radius: 0; }
  /* Au doigt, on fait glisser les affiches : les flèches masqueraient le
     texte de l'image. Points et pause restent dessous. */
  .dia-fleche { display: none; }
  .dia-cadre { --dia-leg: 68px; }
  .dia-legende { padding: 8px 14px; }
}
</style>
