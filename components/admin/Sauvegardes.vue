<template>
  <div class="sauvegardes">
    <p class="settings-hint">
      Tout le contenu du site (pages et leur historique, menu, pied de page, réglages, messages, tâches) est copié
      automatiquement chaque dimanche. Les {{ GARDER }} dernières copies sont gardées. Les événements de l'agenda sont
      sauvegardés à part, par l'application de l'église.
    </p>

    <p v-if="etat === 'chargement'" class="settings-hint">Chargement…</p>
    <template v-else-if="etat === 'erreur'">
      <p class="settings-hint sauvegardes-erreur">{{ erreur }}</p>
      <button type="button" class="settings-test-email-btn" @click="charger">Réessayer</button>
    </template>
    <template v-else>
      <div class="sauvegardes-actions">
        <button type="button" class="btn-save" :disabled="enCours" @click="sauvegarder">
          {{ enCours ? `Sauvegarde en cours… ${progression}` : 'Sauvegarder maintenant' }}
        </button>
      </div>
      <p v-if="message" class="settings-hint" :class="{ 'sauvegardes-erreur': !message.ok }">{{ message.texte }}</p>

      <p v-if="!liste.length" class="settings-hint">Aucune sauvegarde pour l'instant.</p>
      <ul v-else class="sauvegardes-liste">
        <li v-for="s in liste" :key="s.id">
          <span>
            <strong>{{ dateLisible(s.debut) }}</strong>
            — {{ s.documents }} documents, {{ taille(s.octets) }}
          </span>
          <button type="button" class="admin-btn admin-btn-secondary" :disabled="telechargement === s.id" @click="telecharger(s)">
            {{ telechargement === s.id ? '…' : '⬇ Télécharger' }}
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
const props = defineProps({ jeton: { type: Function, required: true } })
const GARDER = 12

const etat = ref('chargement')
const erreur = ref('')
const liste = ref([])
const enCours = ref(false)
const progression = ref('')
const message = ref(null)
const telechargement = ref(null)

async function entetes() {
  const token = await props.jeton()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

const dateLisible = (iso) =>
  new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const taille = (o) => (o > 1e6 ? `${(o / 1e6).toFixed(1)} Mo` : `${Math.max(1, Math.round(o / 1e3))} ko`)

async function charger() {
  etat.value = 'chargement'
  try {
    const data = await $fetch('/api/sauvegardes', { headers: await entetes(), timeout: 15000 })
    liste.value = data.sauvegardes || []
    etat.value = 'pret'
  } catch (e) {
    erreur.value = `Les sauvegardes n'ont pas pu être lues : ${e?.data?.message || e?.message || e}`
    etat.value = 'erreur'
  }
}

async function sauvegarder() {
  enCours.value = true
  message.value = null
  progression.value = ''
  try {
    // Une étape par appel (limites des fonctions Cloudflare gratuites) : on
    // rappelle jusqu'à la fin. Garde-fou contre une boucle sans fin.
    for (let i = 0; i < 2000; i++) {
      const r = await $fetch('/api/sauvegardes', { method: 'POST', headers: await entetes(), timeout: 30000 })
      if (r.termine) {
        message.value = { ok: true, texte: `Sauvegarde terminée : ${r.documents} documents.` }
        await charger()
        return
      }
      progression.value = `${r.documents} documents`
      // KV : une écriture par seconde au plus sur une même clé (l'état de la
      // sauvegarde en cours est réécrit à chaque étape).
      await new Promise(res => setTimeout(res, 1100))
    }
    throw new Error('la sauvegarde ne se termine pas')
  } catch (e) {
    message.value = { ok: false, texte: `Sauvegarde interrompue : ${e?.data?.message || e?.message || e}. Relancez-la : elle reprendra où elle s'est arrêtée.` }
  } finally {
    enCours.value = false
  }
}

async function telecharger(s) {
  telechargement.value = s.id
  try {
    const res = await fetch(`/api/sauvegardes/${s.id}`, { headers: await entetes(), signal: AbortSignal.timeout(60000) })
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || `erreur ${res.status}`)
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = `sauvegarde-site-${s.id}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  } catch (e) {
    message.value = { ok: false, texte: `Téléchargement impossible : ${e?.message || e}` }
  } finally {
    telechargement.value = null
  }
}

onMounted(charger)
</script>

<style scoped>
.sauvegardes-actions {
  margin: 12px 0;
}
.sauvegardes-erreur {
  color: #b42318;
}
.sauvegardes-liste {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}
.sauvegardes-liste li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #e3e8ee;
}
</style>
