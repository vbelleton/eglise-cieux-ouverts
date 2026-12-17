<template>
  <div class="alpha-page">
    <div class="alpha-carte">
      <h1>Inscrits au Parcours Alpha</h1>

      <!-- Vérification de la session -->
      <p v-if="etat === 'verification'" class="alpha-attente" role="status">
        <span class="alpha-spinner" aria-hidden="true"></span> Vérification de la connexion…
      </p>

      <!-- Pas connecté -->
      <section v-else-if="etat === 'deconnecte'" class="alpha-connexion">
        <p class="alpha-sous-titre">Page réservée à l'équipe du Parcours Alpha. Connectez-vous pour consulter la liste.</p>
        <MessageConnexionSansJs />
        <div class="js-only alpha-connexion-corps">
          <button type="button" class="alpha-bouton alpha-bouton-google" :disabled="connexionEnCours" @click="connexionGoogle">
            <svg class="alpha-google" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.4-4.7 7l7.3 5.7c4.3-4 6.9-9.9 6.9-17.2z"/>
              <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/>
              <path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.3-5.7c-2 1.4-4.7 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
            </svg>
            Se connecter avec Google
          </button>

          <details class="alpha-secours" :open="secoursOuvert" @toggle="secoursOuvert = $event.target.open">
            <summary>Se connecter avec une adresse e-mail et un mot de passe</summary>
            <form class="alpha-formulaire" @submit.prevent="connexionEmail">
              <label for="alpha-email">Adresse e-mail</label>
              <input id="alpha-email" v-model="emailSaisi" type="email" required autocomplete="email" />
              <template v-if="!motDePasseOublie">
                <label for="alpha-mdp">Mot de passe</label>
                <input id="alpha-mdp" v-model="motDePasseSaisi" type="password" required minlength="6" autocomplete="current-password" />
              </template>
              <button type="submit" class="alpha-bouton" :disabled="connexionEnCours">
                {{ motDePasseOublie ? 'Envoyer le lien' : 'Se connecter' }}
              </button>
              <a href="#" class="alpha-lien" @click.prevent="motDePasseOublie = !motDePasseOublie; retour = ''">
                {{ motDePasseOublie ? 'Retour à la connexion' : 'Mot de passe oublié ?' }}
              </a>
            </form>
          </details>

          <p v-if="retour" class="alpha-retour" :class="{ erreur: retourErreur }" role="alert">{{ retour }}</p>
        </div>
      </section>

      <!-- Connecté mais pas autorisé : aucune donnée d'inscrit -->
      <section v-else-if="etat === 'refuse'" class="alpha-refus">
        <p class="alpha-erreur" role="alert">{{ messageRefus }}</p>
        <p v-if="utilisateur?.email">
          Connecté avec <strong>{{ utilisateur.email }}</strong>. Cette adresse doit être exactement celle qui a été
          autorisée : si ce n'est pas la bonne, déconnectez-vous et choisissez un autre compte.
        </p>
        <button type="button" class="alpha-bouton" @click="deconnexion">Se déconnecter</button>
      </section>

      <!-- Erreur de chargement (autorisé ou non : on ne sait pas) -->
      <section v-else-if="etat === 'erreur' && !inscrits.length" class="alpha-refus">
        <p class="alpha-erreur" role="alert">{{ messageErreur }}</p>
        <div class="alpha-actions">
          <button type="button" class="alpha-bouton" @click="charger">Réessayer</button>
          <button type="button" class="alpha-bouton alpha-bouton-discret" @click="deconnexion">Se déconnecter</button>
        </div>
      </section>

      <!-- Liste -->
      <section v-else-if="etat === 'chargement'" class="alpha-attente" role="status">
        <span class="alpha-spinner" aria-hidden="true"></span> Chargement des inscrits…
      </section>

      <section v-else class="alpha-liste">
        <div class="alpha-entete">
          <p class="alpha-total" aria-live="polite">
            <strong>{{ inscrits.length }}</strong> inscrit{{ inscrits.length > 1 ? 's' : '' }}
            <template v-if="recherche.trim()"> — {{ visibles.length }} correspondance{{ visibles.length > 1 ? 's' : '' }}</template>
          </p>
          <p class="alpha-qui">Connecté : {{ utilisateur?.email }}
            <button type="button" class="alpha-lien alpha-lien-bouton" @click="deconnexion">Se déconnecter</button>
          </p>
        </div>

        <p v-if="etat === 'erreur'" class="alpha-erreur" role="alert">{{ messageErreur }} La liste affichée date de {{ heureActualisation }}.</p>

        <div class="alpha-barre">
          <div class="alpha-champ">
            <label for="alpha-recherche">Rechercher</label>
            <input id="alpha-recherche" v-model="recherche" type="search" placeholder="Nom, e-mail ou téléphone" autocomplete="off" />
          </div>
          <div class="alpha-champ">
            <label for="alpha-tri">Trier</label>
            <select id="alpha-tri" v-model="ordre">
              <option value="recent">Plus récents d'abord</option>
              <option value="ancien">Plus anciens d'abord</option>
            </select>
          </div>
        </div>

        <div class="alpha-actions">
          <button type="button" class="alpha-bouton alpha-bouton-discret" :disabled="actualisation" @click="charger">
            {{ actualisation ? 'Actualisation…' : '↻ Actualiser' }}
          </button>
          <button type="button" class="alpha-bouton" :disabled="!inscrits.length" @click="telechargerCsv">⬇ CSV</button>
          <button type="button" class="alpha-bouton" :disabled="!inscrits.length || exportEnCours" @click="telechargerExcel">⬇ Excel (.xlsx)</button>
        </div>
        <p class="alpha-note">
          Dernière actualisation : {{ heureActualisation }}. Les fichiers contiennent tous les inscrits, quel que soit le filtre.
        </p>

        <p v-if="!inscrits.length" class="alpha-vide">Aucune inscription pour le moment.</p>
        <p v-else-if="!visibles.length" class="alpha-vide">Aucun inscrit ne correspond à « {{ recherche }} ».</p>

        <table v-else class="alpha-tableau">
          <caption class="alpha-sr">Liste des inscrits au Parcours Alpha</caption>
          <thead>
            <tr>
              <th scope="col">Inscrit le</th>
              <th scope="col">Nom</th>
              <th scope="col">E-mail</th>
              <th scope="col">Téléphone</th>
              <th scope="col">Adresse</th>
              <th scope="col">Code postal</th>
              <th scope="col">Ville</th>
              <th scope="col">Allergies</th>
              <th scope="col">Message</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(m, i) in visibles" :key="`${m.date}-${m.email}-${i}`">
              <td data-label="Inscrit le">{{ formaterDate(m.date) }}</td>
              <th scope="row" data-label="Nom" class="alpha-nom">{{ m.prenom }} {{ m.nom }}</th>
              <td data-label="E-mail"><a :href="`mailto:${m.email}`">{{ m.email }}</a></td>
              <td data-label="Téléphone"><a v-if="m.telephone" :href="`tel:${m.telephone.replace(/[^+\d]/g, '')}`">{{ m.telephone }}</a></td>
              <td data-label="Adresse">{{ m.adresse }}</td>
              <td data-label="Code postal">{{ m.codePostal }}</td>
              <td data-label="Ville">{{ m.ville }}</td>
              <td data-label="Allergies">{{ m.allergies }}</td>
              <td data-label="Message" class="alpha-message">{{ m.message }}</td>
            </tr>
          </tbody>
        </table>

        <p class="alpha-confidentialite">
          Ces informations sont personnelles : à utiliser uniquement pour l'organisation du Parcours Alpha, sans les transmettre ni les copier ailleurs.
        </p>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import {
  COLONNES_INSCRITS, formaterDate, rechercherInscrits, trierParDateDecroissante,
  trierParDateCroissante, lignesInscrits, construireCsv, nomFichier, decouperAdresse,
} from '../utils/inscritsAlpha.js'
import { telechargerFichier } from '../utils/telechargerFichier.js'

// Page non listée : hors menu, hors plan du site, et jamais indexée.
useSeoMeta({
  title: 'Inscrits au Parcours Alpha — Église Cieux Ouverts',
  robots: 'noindex, nofollow',
})

const { $auth } = useNuxtApp()

// 'verification' | 'deconnecte' | 'chargement' | 'autorise' | 'refuse' | 'erreur'
const etat = ref('verification')
const utilisateur = ref(null)
const inscrits = ref([])
const messageRefus = ref('')
const messageErreur = ref('')
const derniereActualisation = ref(null)
const actualisation = ref(false)
const recherche = ref('')
const ordre = ref('recent')
const exportEnCours = ref(false)

const connexionEnCours = ref(false)
const emailSaisi = ref('')
const motDePasseSaisi = ref('')
const motDePasseOublie = ref(false)
const secoursOuvert = ref(false)
const retour = ref('')
const retourErreur = ref(false)

const visibles = computed(() => {
  const trouves = rechercherInscrits(inscrits.value, recherche.value)
  const tries = ordre.value === 'ancien' ? trierParDateCroissante(trouves) : trierParDateDecroissante(trouves)
  return tries.map(m => ({ ...m, ...decouperAdresse(m.adresse) }))
})

const heureActualisation = computed(() =>
  derniereActualisation.value
    ? derniereActualisation.value.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })
    : '—'
)

// Même règle que pages/admin.vue : un listener d'auth doit toujours être
// désabonné au démontage de la page.
let desabonner = null
let chargementEnCours = 0

onMounted(() => {
  if (!$auth?.onAuthStateChanged) {
    etat.value = 'deconnecte'
    return
  }
  desabonner = $auth.onAuthStateChanged((u) => {
    utilisateur.value = u
    if (!u) {
      chargementEnCours++ // annule toute réponse encore en route
      inscrits.value = []
      derniereActualisation.value = null
      etat.value = 'deconnecte'
      return
    }
    charger()
  })
})

onUnmounted(() => {
  desabonner?.()
})

async function charger() {
  const u = utilisateur.value
  if (!u) return
  const numero = ++chargementEnCours
  actualisation.value = true
  if (!inscrits.value.length) etat.value = 'chargement'
  try {
    const jeton = await u.getIdToken()
    const res = await fetch('/api/alpha/inscrits', {
      headers: { Authorization: `Bearer ${jeton}` },
      cache: 'no-store',
    })
    if (numero !== chargementEnCours) return
    if (res.status === 401 || res.status === 403) {
      const corps = await res.json().catch(() => ({}))
      inscrits.value = []
      messageRefus.value = res.status === 403 && corps?.data?.code === 'email-non-verifie'
        ? (corps.message || 'Adresse e-mail non vérifiée.')
        : "Cette adresse n'est pas autorisée à consulter les inscrits."
      etat.value = 'refuse'
      return
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    if (numero !== chargementEnCours) return
    inscrits.value = Array.isArray(data.inscrits) ? data.inscrits : []
    derniereActualisation.value = new Date()
    etat.value = 'autorise'
  } catch (e) {
    if (numero !== chargementEnCours) return
    console.error('[inscrits-alpha] chargement impossible :', e)
    messageErreur.value = 'Impossible de charger les inscrits pour le moment. Vérifiez votre connexion et réessayez.'
    etat.value = 'erreur'
  } finally {
    if (numero === chargementEnCours) actualisation.value = false
  }
}

function messageErreurConnexion(e) {
  const code = e?.code || ''
  if (code.includes('unauthorized-domain')) return "Ce site n'est pas autorisé pour la connexion (domaine absent de Firebase → Authentication → Authorized domains)."
  if (code.includes('operation-not-allowed')) return "Ce mode de connexion n'est pas activé dans Firebase (Authentication → Sign-in method)."
  if (code.includes('invalid-credential') || code.includes('user-not-found') || code.includes('wrong-password')) return 'Adresse e-mail ou mot de passe incorrect.'
  if (code.includes('invalid-email')) return 'Adresse e-mail invalide.'
  if (code.includes('too-many-requests')) return 'Trop de tentatives. Attendez quelques minutes.'
  if (code.includes('network-request-failed')) return 'Pas de connexion au serveur. Vérifiez votre connexion internet.'
  if (code.includes('user-disabled')) return 'Ce compte a été désactivé.'
  return 'La connexion a échoué. Réessayez.'
}

async function connexionGoogle() {
  connexionEnCours.value = true
  retour.value = ''
  try {
    const fournisseur = new GoogleAuthProvider()
    // Laisse choisir le compte : Sylvie peut être connectée à plusieurs
    // comptes Google sur son appareil, et seul le bon est autorisé.
    fournisseur.setCustomParameters({ prompt: 'select_account' })
    try {
      await signInWithPopup($auth, fournisseur)
    } catch (e) {
      // Navigateurs qui bloquent les fenêtres surgissantes (iPhone, application installée) :
      // même connexion, par redirection de la page.
      if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect($auth, fournisseur)
        return
      }
      throw e
    }
  } catch (e) {
    const code = e?.code || ''
    // Fenêtre fermée par la personne : rien à signaler.
    if (!code.includes('popup-closed-by-user') && !code.includes('cancelled-popup-request')) {
      retourErreur.value = true
      retour.value = messageErreurConnexion(e)
    }
  } finally {
    connexionEnCours.value = false
  }
}

async function connexionEmail() {
  connexionEnCours.value = true
  retour.value = ''
  retourErreur.value = false
  try {
    if (motDePasseOublie.value) {
      await sendPasswordResetEmail($auth, emailSaisi.value)
      retour.value = 'Si cette adresse a un compte, un lien de réinitialisation vient d’être envoyé.'
      motDePasseOublie.value = false
    } else {
      await signInWithEmailAndPassword($auth, emailSaisi.value, motDePasseSaisi.value)
    }
  } catch (e) {
    retourErreur.value = true
    retour.value = messageErreurConnexion(e)
  } finally {
    connexionEnCours.value = false
  }
}

async function deconnexion() {
  try {
    await firebaseSignOut($auth)
  } catch (e) {
    console.error('[inscrits-alpha] déconnexion :', e)
  }
  // Le listener d'auth remet la page à zéro ; on vide aussi tout de suite (mode test inclus).
  inscrits.value = []
  utilisateur.value = null
  etat.value = 'deconnecte'
}

function telechargerCsv() {
  telechargerFichier(construireCsv(inscrits.value), nomFichier('csv'), 'text/csv;charset=utf-8')
}

async function telechargerExcel() {
  exportEnCours.value = true
  try {
    // Chargé au clic : ce module ne sert à rien d'autre sur la page.
    const { construireXlsx, TYPE_MIME_XLSX } = await import('../utils/xlsxMinimal.js')
    const octets = construireXlsx(COLONNES_INSCRITS, lignesInscrits(inscrits.value), {
      nomFeuille: 'Inscrits Alpha',
      largeurs: [20, 16, 16, 30, 16, 30, 12, 18, 28, 50],
    })
    telechargerFichier(octets, nomFichier('xlsx'), TYPE_MIME_XLSX)
  } catch (e) {
    console.error('[inscrits-alpha] export Excel :', e)
    messageErreur.value = "Le fichier Excel n'a pas pu être créé. Essayez le CSV."
    etat.value = 'erreur'
  } finally {
    exportEnCours.value = false
  }
}
</script>

<style scoped>
.alpha-page {
  min-height: 70vh;
  padding: 110px 16px 48px;
  background: var(--bg-light);
  box-sizing: border-box;
}
.alpha-carte {
  max-width: 1100px;
  margin: 0 auto;
  background: #fff;
  border-radius: 16px;
  padding: 28px 20px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
  color: var(--text-dark);
}
.alpha-carte h1 {
  font-family: var(--font-heading);
  font-size: 1.7rem;
  color: var(--primary-blue);
  margin: 0 0 16px;
  text-align: center;
}
.alpha-sous-titre { text-align: center; color: var(--text-gray); margin: 0 0 20px; }
.alpha-attente { display: flex; align-items: center; justify-content: center; gap: 10px; color: var(--text-gray); }
.alpha-spinner {
  width: 18px; height: 18px; border: 2px solid #ddd; border-top-color: var(--primary-blue);
  border-radius: 50%; animation: alpha-tour 0.8s linear infinite;
}
@keyframes alpha-tour { to { transform: rotate(360deg); } }

.alpha-connexion-corps, .alpha-refus { display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
.alpha-bouton {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  padding: 11px 22px; border: 0; border-radius: 50px; cursor: pointer;
  background: var(--primary-blue); color: #fff; font-size: 0.95rem; font-weight: 700; font-family: inherit;
}
.alpha-bouton:disabled { opacity: 0.55; cursor: not-allowed; }
.alpha-bouton-discret { background: #eef2f6; color: var(--primary-blue); }
.alpha-bouton-google { background: #fff; color: #3c4043; border: 1px solid #dadce0; padding: 12px 24px; }
.alpha-google { width: 20px; height: 20px; }
.alpha-secours { width: 100%; max-width: 360px; font-size: 0.9rem; color: var(--text-gray); }
.alpha-secours summary { cursor: pointer; text-align: center; padding: 6px 0; }
.alpha-formulaire { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; text-align: left; }
.alpha-formulaire label { font-size: 0.85rem; font-weight: 600; }
.alpha-formulaire input, .alpha-champ input, .alpha-champ select {
  padding: 10px 12px; border: 1px solid #ccd; border-radius: 10px; font-size: 1rem; font-family: inherit; width: 100%; box-sizing: border-box; background: #fff;
}
.alpha-lien { color: var(--text-gray); font-size: 0.85rem; text-decoration: underline; text-align: center; }
.alpha-lien-bouton { background: none; border: 0; cursor: pointer; padding: 0 0 0 8px; font-family: inherit; }
.alpha-retour { margin: 0; font-size: 0.88rem; color: #2e7d32; }
.alpha-retour.erreur, .alpha-erreur { color: #c62828; }
.alpha-erreur { margin: 0 0 12px; font-weight: 600; }

.alpha-entete { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 6px 16px; margin-bottom: 12px; }
.alpha-total { margin: 0; font-size: 1.1rem; }
.alpha-qui { margin: 0; font-size: 0.82rem; color: var(--text-gray); }
.alpha-barre { display: grid; grid-template-columns: 1fr; gap: 10px; margin-bottom: 12px; }
.alpha-champ label { display: block; font-size: 0.8rem; font-weight: 600; margin-bottom: 3px; color: var(--text-gray); }
.alpha-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.alpha-note { margin: 8px 0 16px; font-size: 0.8rem; color: var(--text-gray); text-align: center; }
.alpha-vide { text-align: center; color: var(--text-gray); padding: 24px 0; }
.alpha-confidentialite { margin: 20px 0 0; font-size: 0.78rem; color: var(--text-light); text-align: center; }
.alpha-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* Téléphone : une carte par inscrit (le libellé de chaque champ vient de data-label). */
.alpha-tableau { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
.alpha-tableau thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.alpha-tableau tr { display: block; border: 1px solid var(--border-light); border-radius: 12px; padding: 10px 12px; margin-bottom: 10px; }
.alpha-tableau td, .alpha-tableau th[scope='row'] { display: block; padding: 3px 0; text-align: left; font-weight: 400; overflow-wrap: anywhere; }
.alpha-tableau td:empty { display: none; }
.alpha-tableau td::before, .alpha-tableau th[scope='row']::before {
  content: attr(data-label); display: block; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-light);
}
.alpha-nom { font-weight: 700 !important; font-size: 1.02rem; }
.alpha-message { white-space: pre-wrap; }
.alpha-tableau a { color: var(--primary-blue); }

@media (min-width: 820px) {
  .alpha-carte { padding: 32px; }
  .alpha-barre { grid-template-columns: 2fr 1fr; }
  .alpha-tableau thead { position: static; width: auto; height: auto; overflow: visible; clip: auto; }
  .alpha-tableau tr { display: table-row; border: 0; border-radius: 0; padding: 0; margin: 0; }
  .alpha-tableau td, .alpha-tableau th { display: table-cell; padding: 9px 8px; vertical-align: top; border-bottom: 1px solid var(--border-light); }
  .alpha-tableau td:empty { display: table-cell; }
  .alpha-tableau td::before, .alpha-tableau th[scope='row']::before { display: none; }
  .alpha-tableau thead th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-gray); border-bottom: 2px solid var(--border-light); }
  .alpha-tableau td:nth-child(1) { white-space: nowrap; }
}
</style>
