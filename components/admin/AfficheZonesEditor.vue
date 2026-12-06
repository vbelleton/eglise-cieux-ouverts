<template>
  <!-- Placement des zones d'une affiche libre (utils/posterTemplates.js,
       « Affiche libre ») : l'image de la fiche, avec ses zones posées dessus.
       Glisser une zone la déplace, le coin en bas à droite la redimensionne ;
       l'aperçu se redessine à chaque changement avec la date et l'heure de la
       prochaine séance. Souris et doigt (pointer events). -->
  <div class="affiche-zones" data-testid="affiche-zones">
    <div class="affiche-zones-ajout">
      <span>Ajouter :</span>
      <button v-for="d in ZONES_LIBRES" :key="d.cle" type="button" class="event-btn-sec" :data-testid="`affiche-zone-ajout-${d.cle}`" @click="ajouter(d.cle)">+ {{ d.libelle }}</button>
    </div>
    <div class="affiche-zones-scene" :class="{ 'est-prete': pret }" @pointerdown.self="selection = -1">
      <canvas ref="toile" class="affiche-zones-toile" @pointerdown="selection = -1"></canvas>
      <p v-if="erreur" class="affiche-zones-erreur">Image impossible à lire : téléversez-la plutôt (bouton « Téléverser »).</p>
      <div
        v-for="(z, i) in zones"
        :key="i"
        class="affiche-zone"
        :class="{ choisie: i === selection }"
        :style="{ left: pc(z.x), top: pc(z.y), width: pc(z.w), height: pc(z.h), transform: z.r ? `rotate(${z.r}deg)` : undefined }"
        :data-testid="`affiche-zone-${z.c}`"
        @pointerdown.stop.prevent="debut($event, i, 'deplacer')"
        @pointermove="bouger"
        @pointerup="fin"
        @pointercancel="fin"
      >
        <span class="affiche-zone-nom">{{ libelle(z.c) }}</span>
        <span
          v-if="i === selection"
          class="affiche-zone-rotation"
          title="Incliner (tourner autour du centre)"
          :data-testid="`affiche-zone-rotation-${z.c}`"
          @pointerdown.stop.prevent="debut($event, i, 'tourner')"
          @pointermove="bouger"
          @pointerup="fin"
          @pointercancel="fin"
        >⟳</span>
        <span
          class="affiche-zone-poignee"
          title="Agrandir ou réduire"
          @pointerdown.stop.prevent="debut($event, i, 'taille')"
          @pointermove="bouger"
          @pointerup="fin"
          @pointercancel="fin"
        ></span>
      </div>
    </div>
    <p v-if="!zones.length" class="affiche-zones-aide">Ajoutez les zones que le site doit écrire, puis glissez-les à leur place sur l'image. La hauteur du cadre est celle des majuscules.</p>

    <div v-if="zoneChoisie" class="affiche-zones-reglages" data-testid="affiche-zone-reglages">
      <strong>{{ libelle(zoneChoisie.c) }}</strong>
      <label>Police
        <select v-model="zoneChoisie.p" data-testid="affiche-zone-police">
          <option v-for="p in POLICES_LIBRES" :key="p.id" :value="p.id">{{ p.libelle }}</option>
        </select>
      </label>
      <label>Couleur
        <input v-model="zoneChoisie.k" type="color" data-testid="affiche-zone-couleur" />
      </label>
      <label>Alignement
        <select v-model="zoneChoisie.a">
          <option value="g">À gauche</option>
          <option value="c">Centré</option>
          <option value="d">À droite</option>
        </select>
      </label>
      <label>Inclinaison ({{ zoneChoisie.r || 0 }}°)
        <span class="affiche-zone-angle">
          <input :value="zoneChoisie.r || 0" type="range" min="-90" max="90" step="1" @input="zoneChoisie.r = Number($event.target.value)" />
          <input :value="zoneChoisie.r || 0" type="number" min="-180" max="180" step="1" data-testid="affiche-zone-angle" @input="angleSaisi($event.target.value)" />
          <button type="button" class="affiche-zone-angle-zero" title="Remettre droit" @click="zoneChoisie.r = 0">0°</button>
        </span>
      </label>
      <label>Lettres
        <select v-model="zoneChoisie.m">
          <option value="">Comme la fiche</option>
          <option value="maj">MAJUSCULES</option>
          <option value="min">minuscules</option>
        </select>
      </label>
      <label>Texte déjà sur l'image
        <select :value="modeMasque" data-testid="affiche-zone-masque" @change="changerMasque($event.target.value)">
          <option value="">Le laisser</option>
          <option value="auto">Le cacher (couleur prise autour)</option>
          <option value="couleur">Le cacher sous une couleur…</option>
        </select>
      </label>
      <label v-if="modeMasque === 'couleur'">Couleur du cache
        <input v-model="zoneChoisie.f" type="color" />
      </label>
      <label class="event-affiche-auto-case">
        <input :checked="Boolean(zoneChoisie.o)" type="checkbox" @change="zoneChoisie.o = $event.target.checked ? 1 : 0" /> Ombre sous le texte
      </label>
      <button type="button" class="event-btn-sec affiche-zone-supprimer" @click="supprimer">Retirer cette zone</button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ZONES_LIBRES, POLICES_LIBRES, dessinerAffiche, modeleLibreDepuisZones, textesParDefaut, joursAnnonces } from '~/utils/posterTemplates.js'

const props = defineProps({
  image: { type: String, required: true },
  // Zones au format court (c, x, y, w, h, p, k, a, m, f, o), modifiées sur place.
  zones: { type: Array, required: true },
  // Séance montrée dans l'aperçu.
  date: { type: String, default: '' },
  heure: { type: String, default: '' },
  titre: { type: String, default: '' },
  rythme: { type: String, default: '' },
  jours: { type: Array, default: () => [] },
})

const toile = ref(null)
const pret = ref(false)
const erreur = ref(false)
const selection = ref(-1)
const zoneChoisie = computed(() => props.zones[selection.value] || null)
const modeMasque = computed(() => (!zoneChoisie.value?.f ? '' : zoneChoisie.value.f === 'auto' ? 'auto' : 'couleur'))
const pc = v => `${(v * 100).toFixed(2)}%`
const libelle = c => ZONES_LIBRES.find(d => d.cle === c)?.libelle || c

function ajouter(cle) {
  // Décalée à chaque ajout pour ne pas tomber pile sur la précédente.
  const n = props.zones.length
  props.zones.push({ c: cle, x: 0.08, y: Math.min(0.85, 0.1 + n * 0.12), w: cle === 'heure' ? 0.22 : 0.5, h: 0.07, p: cle === 'heure' ? 'lexend' : 'dm', k: '#ffffff', a: 'g', m: '', o: 1 })
  selection.value = props.zones.length - 1
}
function supprimer() {
  if (selection.value < 0) return
  props.zones.splice(selection.value, 1)
  selection.value = -1
}
function angleSaisi(v) {
  const n = Number(v)
  if (zoneChoisie.value && Number.isFinite(n)) zoneChoisie.value.r = Math.max(-180, Math.min(180, Math.round(n)))
}
function changerMasque(mode) {
  const z = zoneChoisie.value
  if (!z) return
  if (mode === '') delete z.f
  else if (mode === 'auto') z.f = 'auto'
  else z.f = /^#[0-9a-f]{6}$/i.test(z.f || '') ? z.f : '#ffffff'
}

// ── Glisser / redimensionner ──
let geste = null
function debut(ev, i, mode) {
  selection.value = i
  const scene = ev.currentTarget.closest('.affiche-zones-scene')
  const r = scene.getBoundingClientRect()
  const z = props.zones[i]
  geste = { mode, i, x0: ev.clientX, y0: ev.clientY, l: r.width, h: r.height, gauche: r.left, haut: r.top, z: { ...z }, el: ev.currentTarget, id: ev.pointerId }
  try { ev.currentTarget.setPointerCapture(ev.pointerId) } catch { /* pointeur déjà relâché */ }
}
function bouger(ev) {
  if (!geste || ev.pointerId !== geste.id) return
  const dx = (ev.clientX - geste.x0) / geste.l
  const dy = (ev.clientY - geste.y0) / geste.h
  const z = props.zones[geste.i]
  if (!z) return
  const arr = v => Math.round(v * 1000) / 1000
  if (geste.mode === 'deplacer') {
    z.x = arr(Math.min(1 - z.w, Math.max(0, geste.z.x + dx)))
    z.y = arr(Math.min(1 - z.h, Math.max(0, geste.z.y + dy)))
  } else if (geste.mode === 'tourner') {
    // Angle du doigt autour du centre du cadre (la poignée est au-dessus : +90°).
    const cx = geste.gauche + (z.x + z.w / 2) * geste.l
    const cy = geste.haut + (z.y + z.h / 2) * geste.h
    let a = Math.round(Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90)
    if (a > 180) a -= 360
    // Aimanté sur les angles ronds (0°, ±15°, ±45°, ±90°…) à 3° près.
    const rond = Math.round(a / 15) * 15
    z.r = Math.abs(a - rond) <= 3 ? rond : a
  } else {
    // Cadre incliné : le déplacement est mesuré dans le repère de la zone.
    const t = -(geste.z.r || 0) * Math.PI / 180
    const px = ev.clientX - geste.x0
    const py = ev.clientY - geste.y0
    const lx = px * Math.cos(t) - py * Math.sin(t)
    const ly = px * Math.sin(t) + py * Math.cos(t)
    z.w = arr(Math.min(1 - z.x, Math.max(0.03, geste.z.w + lx / geste.l)))
    z.h = arr(Math.min(1 - z.y, Math.max(0.015, geste.z.h + ly / geste.h)))
  }
}
function fin(ev) {
  if (!geste || ev.pointerId !== geste.id) return
  try { geste.el.releasePointerCapture(ev.pointerId) } catch { /* déjà relâché */ }
  geste = null
}

// ── Aperçu ──
let tour = 0
let enAttente = false
async function dessiner() {
  if (!toile.value || !props.image) return
  // Un seul dessin à la fois ; un changement pendant le dessin en relance un.
  if (enAttente) return
  enAttente = true
  await Promise.resolve()
  enAttente = false
  const n = ++tour
  const modele = modeleLibreDepuisZones(props.image, props.zones)
  const jour = props.date
  const textes = textesParDefaut(modele, { date: jour, dates: joursAnnonces(jour, props.jours), heure: props.heure, titre: props.titre, rythme: props.rythme })
  const hors = document.createElement('canvas')
  try {
    await dessinerAffiche(hors, modele, textes, 0.6)
    if (n !== tour || !toile.value) return
    toile.value.width = hors.width
    toile.value.height = hors.height
    toile.value.getContext('2d').drawImage(hors, 0, 0)
    erreur.value = false
    pret.value = true
  } catch {
    if (n === tour) erreur.value = true
  }
}
watch(() => [props.image, props.date, props.heure, props.titre, props.rythme, props.jours.join(','), JSON.stringify(props.zones)], dessiner)
onMounted(dessiner)
</script>

<style scoped>
.affiche-zones { display: flex; flex-direction: column; gap: 8px; }
.affiche-zones-ajout { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 0.85em; }
.affiche-zones-scene { position: relative; width: 100%; min-height: 60px; background: #e5e7eb; border-radius: 6px; margin-top: 34px; overflow: visible; touch-action: none; user-select: none; }
.affiche-zones-toile { display: block; width: 100%; height: auto; border-radius: 6px; }
.affiche-zones-erreur { position: absolute; inset: 0; margin: 0; display: flex; align-items: center; justify-content: center; padding: 12px; text-align: center; font-size: 0.85em; color: #b91c1c; }
.affiche-zone { position: absolute; box-sizing: border-box; border: 2px dashed rgba(37, 99, 235, 0.9); background: rgba(37, 99, 235, 0.08); cursor: move; touch-action: none; }
.affiche-zone.choisie { border-style: solid; border-color: #f59e0b; background: rgba(245, 158, 11, 0.1); }
.affiche-zone-nom { position: absolute; left: -2px; bottom: 100%; padding: 1px 5px; font-size: 11px; line-height: 1.3; color: #fff; background: rgba(37, 99, 235, 0.9); border-radius: 3px 3px 0 0; white-space: nowrap; pointer-events: none; }
.affiche-zone.choisie .affiche-zone-nom { background: #f59e0b; }
/* Poignée assez grande pour un doigt. */
.affiche-zone-poignee { position: absolute; right: -9px; bottom: -9px; width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 2px solid #2563eb; cursor: nwse-resize; touch-action: none; }
.affiche-zone-rotation { position: absolute; left: 50%; top: -34px; width: 24px; height: 24px; margin-left: -12px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: #f59e0b; color: #fff; font-size: 15px; line-height: 1; cursor: grab; touch-action: none; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3); }
.affiche-zone-rotation::after { content: ''; position: absolute; top: 100%; left: 50%; width: 2px; height: 10px; margin-left: -1px; background: #f59e0b; }
.affiche-zone-angle { display: flex; align-items: center; gap: 6px; }
.affiche-zone-angle input[type=range] { flex: 1; min-width: 0; }
.affiche-zone-angle input[type=number] { width: 4.5em; padding: 5px; border: 1px solid #d1d5db; border-radius: 4px; }
.affiche-zone-angle-zero { padding: 4px 8px; border: 1px solid #d1d5db; border-radius: 4px; background: #fff; cursor: pointer; }
.affiche-zone.choisie .affiche-zone-poignee { border-color: #f59e0b; }
.affiche-zones-reglages { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; align-items: end; padding: 8px; border: 1px solid #fcd34d; border-radius: 6px; background: #fffbeb; }
.affiche-zones-reglages label { display: flex; flex-direction: column; gap: 4px; font-size: 0.85em; font-weight: 600; color: #374151; }
.affiche-zones-reglages label.event-affiche-auto-case { flex-direction: row; align-items: center; gap: 6px; font-weight: 400; }
.affiche-zones-reglages select { width: 100%; padding: 6px; border: 1px solid #d1d5db; border-radius: 4px; font-size: 1em; background: #fff; }
.affiche-zones-ajout .event-btn-sec, .affiche-zone-supprimer { padding: 5px 10px; border: 1px solid #d1d5db; border-radius: 6px; background: #fff; cursor: pointer; font-size: 0.9em; }
.affiche-zones-aide { margin: 0; font-size: 0.8em; color: #4b5563; }
.affiche-zones-reglages strong { grid-column: 1 / -1; font-size: 0.9em; }
.affiche-zones-reglages input[type=color] { width: 100%; height: 32px; padding: 0; border: 1px solid #d1d5db; border-radius: 4px; }
.affiche-zone-supprimer { color: #b91c1c; }
</style>
