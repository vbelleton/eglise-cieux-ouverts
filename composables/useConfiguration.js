// ⚙️ Config : réglages du site (settings/config), état et test de l'envoi
// d'emails (Mailjet), connexion de la chaîne YouTube. Extrait de
// components/AdminToolbar.vue (même comportement) ; la modale reste dans la
// barre d'outils. siteSettings reçoit l'état partagé de useSiteSettings(),
// mis à jour à l'enregistrement pour que le site reflète le changement
// sans recharger la page.
import { ref, computed, watch } from "vue";

export function useConfiguration({ getFirebaseToken, showToast, confirmer, siteSettings }) {
  const { liveSocialLinks, liveMemberTabOrder, liveEspaceMembre, liveHideEventsPageIfEmpty, liveLogoEnTete } = siteSettings

  const showSettings = ref(false)
  const settingsForm = ref({ hideEventsPageIfEmpty: false, espaceMembre: false, logoEnTete: 'symbole' })
  const adresseDonsForm = ref('dons')
  const contactEmailsText = ref('')
  const alphaEmailsText = ref('')
  const socialLinksForm = ref([])
  const etatEmail = ref(null)
  const testEmail = ref(null)
  const testEmailEnCours = ref(false)
  const settingsSaving = ref(false)

  const MEMBER_TAB_LABELS = { ressources: '📚 Ressources', demandes: '🙋 Demandes', evenements: '📅 Mes événements' }
  const memberTabOrderForm = ref(['ressources', 'demandes', 'evenements'])
  function moveMemberTab(i, dir) {
      const j = i + dir
      if (j < 0 || j >= memberTabOrderForm.value.length) return
      const arr = [...memberTabOrderForm.value]
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
      memberTabOrderForm.value = arr
  }

  // Variables Mailjet absentes, nommées telles qu'à saisir dans Cloudflare.
  const manquesEmail = computed(() => {
    const e = etatEmail.value || {}
    return [
      !e.apiKey && 'NUXT_MAILJET_API_KEY',
      !e.apiSecret && 'NUXT_MAILJET_API_SECRET',
      !e.fromEmail && 'NUXT_MAILJET_FROM_EMAIL',
    ].filter(Boolean).join(', ')
  })

  watch(showSettings, async (show) => {
    if (show) {
      await loadSettings()
      testEmail.value = null
      await chargerEtatEmail()
      chargerEtatYoutube()
    }
  })

  // ── Chaîne YouTube : recherche dans les paroles (/messages?recherche) ──
  const etatYoutube = ref(null)
  const youtubeEnCours = ref(false)

  async function appelYoutube(chemin, methode = 'GET') {
    const token = await getFirebaseToken()
    const res = await fetch(`/api/admin/youtube/${chemin}`, {
      method: methode,
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(60000),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`)
    return data
  }

  async function chargerEtatYoutube() {
    try {
      etatYoutube.value = await appelYoutube('etat')
    } catch (e) {
      etatYoutube.value = { configure: true, connecte: false, derniereErreur: e.message || String(e) }
    }
  }

  async function connecterYoutube() {
    youtubeEnCours.value = true
    try {
      const { url } = await appelYoutube('connexion', 'POST')
      // Page de Google, qui revient ensuite sur /api/youtube/oauth.
      window.location.href = url
    } catch (e) {
      showToast(`Connexion impossible : ${e.message || e}`, 'toast-error')
      youtubeEnCours.value = false
    }
  }

  async function recupererSousTitres() {
    youtubeEnCours.value = true
    try {
      // Quelques vidéos par appel ; on enchaîne tant qu'il en reste, que la
      // modale est ouverte et que YouTube ne signale ni quota ni erreur.
      for (let i = 0; i < 200 && showSettings.value; i++) {
        const etat = await appelYoutube('indexer', 'POST')
        etatYoutube.value = etat
        if (!etat.restantes || etat.pauseQuota || etat.derniereErreur || !etat.connecte) break
        // Cloudflare KV : au plus une écriture par seconde sur une même clé.
        await new Promise((r) => setTimeout(r, 1500))
      }
    } catch (e) {
      etatYoutube.value = { ...(etatYoutube.value || {}), derniereErreur: e.message || String(e) }
    } finally {
      youtubeEnCours.value = false
    }
  }

  async function deconnecterYoutube() {
    if (!(await confirmer('Déconnecter la chaîne YouTube ? Les paroles déjà récupérées restent consultables.'))) return
    youtubeEnCours.value = true
    try {
      await appelYoutube('connexion', 'DELETE')
      await chargerEtatYoutube()
    } catch (e) {
      showToast(`Échec : ${e.message || e}`, 'toast-error')
    } finally {
      youtubeEnCours.value = false
    }
  }

  async function loadSettings() {
    try {
      // Token obligatoire : /api/settings est public (les vitrines y lisent
      // socialLinks/memberTabOrder sans authentification) et ne joint
      // `contactEmails` qu'à un appelant admin. Sans en-tête, la modale
      // afficherait un champ « Emails de destination » vide et la sauvegarde
      // repartirait en 400.
      const token = await getFirebaseToken()
      const res = await fetch('/api/settings', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      settingsForm.value = { hideEventsPageIfEmpty: data.hideEventsPageIfEmpty === true, espaceMembre: data.espaceMembre === true, logoEnTete: data.logoEnTete === 'complet' ? 'complet' : 'symbole' }
      adresseDonsForm.value = data.adresseDons || 'dons'
      contactEmailsText.value = (data.contactEmails || []).join(', ')
      alphaEmailsText.value = (data.alphaEmails || []).join(', ')
      socialLinksForm.value = Array.isArray(data.socialLinks) ? data.socialLinks.map(l => ({ ...l })) : []
      memberTabOrderForm.value = Array.isArray(data.memberTabOrder) && data.memberTabOrder.length === 3
        ? [...data.memberTabOrder]
        : ['ressources', 'demandes', 'evenements']
    } catch (e) {
      console.error('[admin] load settings failed:', e)
      showToast('Erreur : ' + (e.message || e), 'toast-error')
    }
  }

  // Diagnostic de /api/health : dit si l'envoi Mailjet est en place, et à
  // un admin, depuis quelle adresse.
  // Traduit les refus Mailjet les plus courants en consigne à suivre.
  function expliquerErreurEmail(erreur) {
    const e = String(erreur || '')
    if (/not been validated|sender.*valid|validated/i.test(e)) return "L'adresse d'envoi n'est pas validée chez Mailjet : dans Mailjet → Senders & Domains, valide-la (lien reçu par email) ou mets dans NUXT_MAILJET_FROM_EMAIL une adresse déjà validée."
    if (/HTTP 401|unauthorized|authenticat/i.test(e)) return 'Mailjet refuse la clé API ou la clé secrète : vérifie NUXT_MAILJET_API_KEY et NUXT_MAILJET_API_SECRET dans Cloudflare (sans espace en trop).'
    if (/non configuré/i.test(e)) return "L'envoi n'est pas configuré : une variable Mailjet manque dans Cloudflare."
    if (/Aucun email de destination/i.test(e)) return e
    if (/abort|timeout/i.test(e)) return "Mailjet n'a pas répondu à temps. Réessaie dans un moment."
    return "Mailjet a refusé l'envoi. Le détail ci-dessous indique la raison."
  }

  async function envoyerEmailTest() {
    testEmailEnCours.value = true
    testEmail.value = null
    try {
      const token = await getFirebaseToken()
      const res = await fetch('/api/settings/test-email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`)
      testEmail.value = { ...data, explication: expliquerErreurEmail(data.erreur) }
    } catch (e) {
      testEmail.value = { ok: false, destinataires: [], erreur: e.message || String(e), explication: "Le test n'a pas pu être lancé." }
    } finally {
      testEmailEnCours.value = false
    }
  }

  async function chargerEtatEmail() {
    try {
      const token = await getFirebaseToken()
      const res = await fetch('/api/health', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      etatEmail.value = (await res.json()).email || null
    } catch (e) {
      console.error('[admin] load email status failed:', e)
      etatEmail.value = null
    }
  }

  async function saveSettings() {
    const contactEmails = contactEmailsText.value
      .split(/[,\n]/)
      .map(e => e.trim())
      .filter(Boolean)
    if (contactEmails.length === 0) {
      showToast('Au moins un email est requis', 'toast-error')
      return
    }
    const alphaEmails = alphaEmailsText.value
      .split(/[,;\n]/)
      .map(e => e.trim())
      .filter(Boolean)
    settingsSaving.value = true
    try {
      const token = await getFirebaseToken()
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...settingsForm.value, adresseDons: adresseDonsForm.value.trim(), contactEmails, alphaEmails, socialLinks: socialLinksForm.value, memberTabOrder: memberTabOrderForm.value }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.message || `HTTP ${res.status}`)
      }
      // Reflète immédiatement le changement dans SiteHeader/BlockContact/
      // BlockBienvenue (state partagé useSiteSettings.js) sans recharger la page.
      liveSocialLinks.value = socialLinksForm.value.map(l => ({ ...l }))
      liveMemberTabOrder.value = [...memberTabOrderForm.value]
      liveEspaceMembre.value = settingsForm.value.espaceMembre === true
      liveHideEventsPageIfEmpty.value = settingsForm.value.hideEventsPageIfEmpty === true
      liveLogoEnTete.value = settingsForm.value.logoEnTete === 'complet' ? 'complet' : 'symbole'
      showToast('Configuration sauvegardée', 'toast-success')
      showSettings.value = false
    } catch (e) {
      console.error('[admin] save settings failed:', e)
      showToast('Erreur : ' + (e.message || e), 'toast-error')
    } finally {
      settingsSaving.value = false
    }
  }

  return {
    showSettings, settingsForm, adresseDonsForm, contactEmailsText, alphaEmailsText, socialLinksForm, etatEmail, testEmail, testEmailEnCours, settingsSaving, MEMBER_TAB_LABELS, memberTabOrderForm, moveMemberTab, manquesEmail, etatYoutube, youtubeEnCours, connecterYoutube, recupererSousTitres, deconnecterYoutube, envoyerEmailTest, saveSettings,
  }
}
