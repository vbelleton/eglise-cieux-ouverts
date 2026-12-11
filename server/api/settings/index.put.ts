import { adresseDonsCourante, normaliserAdresseDons, plannifierDeplacement, adresseOccupee } from '../../../utils/adresseDons.js'
import { getFirestoreConfig, getAccessToken, getFirestoreDoc, setFirestoreDoc, parseFirestoreDoc } from '../../utils/firebase'
import { requireAdmin } from '../../utils/firebase-admin'
import { listeEmails, emailInvalide } from '../../../utils/destinatairesFormulaires.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Accepte soit un tableau (contactEmails), soit l'ancien format legacy
// (contactEmail: string) — normalise, dédoublonne et valide.
function parseContactEmails(body: any): string[] {
  const raw = Array.isArray(body?.contactEmails)
    ? body.contactEmails
    : typeof body?.contactEmails === 'string'
      ? body.contactEmails.split(/[,\n]/)
      : body?.contactEmail
        ? [body.contactEmail]
        : []

  const emails = [...new Set(
    raw.map((e: string) => String(e).trim().toLowerCase()).filter(Boolean)
  )] as string[]

  return emails
}

// Réseaux sociaux : réglage global (voir index.get.ts) — filtre les entrées
// incomplètes (platform/url vides) plutôt que de rejeter toute la requête,
// pour rester tolérant à une ligne laissée vide dans l'UI de gestion.
function parseSocialLinks(body: any): { platform: string; url: string }[] {
  if (!Array.isArray(body?.socialLinks)) return []
  return body.socialLinks
    .map((l: any) => ({ platform: String(l?.platform || '').trim(), url: String(l?.url || '').trim() }))
    .filter((l: { platform: string; url: string }) => l.platform && l.url)
}

const MEMBER_TABS = ['ressources', 'demandes', 'evenements']

// Logo de l'en-tête : « symbole » (le C seul, historique) ou « complet »
// (symbole + nom de l'église). Toute autre valeur retombe sur « symbole ».
function parseLogoEnTete(body: any): 'symbole' | 'complet' {
  return body?.logoEnTete === 'complet' ? 'complet' : 'symbole'
}

// Ordre des onglets de l'espace membre (pages/membre.vue) — n'accepte qu'une
// permutation complète des 3 clés connues, sinon retombe sur l'ordre
// historique (voir normalizeMemberTabOrder côté GET, même garde-fou).
function parseMemberTabOrder(body: any): string[] {
  const order = body?.memberTabOrder
  if (
    Array.isArray(order) &&
    order.length === MEMBER_TABS.length &&
    MEMBER_TABS.every((t) => order.includes(t))
  ) {
    return order
  }
  return MEMBER_TABS
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const isTest = process.env.NODE_ENV === 'test' || process.env.PW_TEST === '1' || process.env.TEST_ENV === '1'
  const contactEmails = parseContactEmails(body)

  // Adresse de la page de dons : absente de la requête = on garde l'actuelle.
  let adresseDonsDemandee = null
  if (body?.adresseDons !== undefined) {
    adresseDonsDemandee = normaliserAdresseDons(body.adresseDons)
    if (!adresseDonsDemandee) {
      throw createError({ statusCode: 400, message: 'Adresse de la page de dons invalide : lettres, chiffres et tirets, sans nom réservé au site.' })
    }
  }

  if (contactEmails.length === 0) {
    throw createError({ statusCode: 400, message: 'Au moins un email de contact est requis' })
  }
  const invalid = contactEmails.find(e => !EMAIL_RE.test(e))
  if (invalid) {
    throw createError({ statusCode: 400, message: `Email invalide : ${invalid}` })
  }

  // Facultatif : adresses qui reçoivent en plus les inscriptions au Parcours Alpha.
  const alphaEmails = listeEmails(body?.alphaEmails)
  const alphaInvalide = emailInvalide(alphaEmails)
  if (alphaInvalide) {
    throw createError({ statusCode: 400, message: `Email invalide (inscriptions Alpha) : ${alphaInvalide}` })
  }

  const hideEventsPageIfEmpty = body?.hideEventsPageIfEmpty === true // par défaut false (toujours visible)
  const espaceMembre = body?.espaceMembre === true // par défaut false (espace membre masqué)
  const socialLinks = parseSocialLinks(body)
  const memberTabOrder = parseMemberTabOrder(body)
  const logoEnTete = parseLogoEnTete(body)

  if (isTest) {
    const { setSettings, getSettings, getPages, setPageDoc } = await import('../../utils/firestore-mock.js')
    const actuelle = adresseDonsCourante(getSettings())
    const cible = adresseDonsDemandee ?? actuelle
    if (cible !== actuelle) {
      if (adresseOccupee(getPages()[cible])) {
        throw createError({ statusCode: 409, message: `L'adresse /${cible} est déjà utilisée par une autre page.` })
      }
      const { nouveauDoc, ancienDoc } = plannifierDeplacement(actuelle, cible, getPages()[actuelle] || null)
      await setPageDoc(cible, nouveauDoc)
      await setPageDoc(actuelle, ancienDoc)
    }
    setSettings({ contactEmails, alphaEmails, hideEventsPageIfEmpty, espaceMembre, socialLinks, memberTabOrder, logoEnTete, adresseDons: cible })
    const { getMenuMock, setMenuMock } = await import('../../utils/firestore-mock.js')
    await setMenuMock({ ...getMenuMock(), logoEnTete })
    return { ok: true }
  }

  // Authentification AVANT toute autre vérification : placée après le contrôle
  // de configuration Firestore, elle renvoyait « Firestore non configuré »
  // (500) à un appelant anonyme sur une instance mal configurée — une réponse
  // qui renseigne sur l'état du serveur avant même d'avoir vérifié qui appelle.
  await requireAdmin(event)

  const config = getFirestoreConfig(event)
  if (!config) {
    throw createError({ statusCode: 500, message: 'Firestore non configuré' })
  }

  try {
    const accessToken = await getAccessToken(config.clientEmail, config.privateKey)

    // Lecture de l'état courant : l'écriture de settings/config remplace tout le document.
    const configDoc = await getFirestoreDoc(config.projectId, accessToken, 'settings', 'config')
    const actuelle = adresseDonsCourante(configDoc ? parseFirestoreDoc(configDoc) : null)
    const cible = adresseDonsDemandee ?? actuelle
    if (cible !== actuelle) {
      const docCible = await getFirestoreDoc(config.projectId, accessToken, 'pages', cible)
      if (adresseOccupee(docCible ? parseFirestoreDoc(docCible) : null)) {
        throw createError({ statusCode: 409, message: `L'adresse /${cible} est déjà utilisée par une autre page.` })
      }
      const docActuel = await getFirestoreDoc(config.projectId, accessToken, 'pages', actuelle)
      const { nouveauDoc, ancienDoc } = plannifierDeplacement(actuelle, cible, docActuel ? parseFirestoreDoc(docActuel) : null)
      await setFirestoreDoc(config.projectId, accessToken, 'pages', cible, nouveauDoc)
      await setFirestoreDoc(config.projectId, accessToken, 'pages', actuelle, ancienDoc)
    }

    await setFirestoreDoc(config.projectId, accessToken, 'settings', 'config', {
      adresseDons: cible,
      contactEmails: contactEmails,
      alphaEmails: alphaEmails,
      hideEventsPageIfEmpty: hideEventsPageIfEmpty,
      espaceMembre: espaceMembre,
      socialLinks: socialLinks,
      memberTabOrder: memberTabOrder,
      logoEnTete: logoEnTete,
      updatedAt: new Date().toISOString(),
    })

    // Copie du choix du logo dans settings/menu, que l'en-tête lit déjà à chaque
    // page (voir menu.get.ts) : évite un appel /api/settings de plus par page vue.
    // updateMask : seul ce champ est écrit, le menu lui-même n'est pas touché
    // (et le document est créé s'il n'existait pas).
    await setFirestoreDoc(config.projectId, accessToken, 'settings', 'menu', { logoEnTete }, ['logoEnTete'])
    return { ok: true }
  } catch (err: any) {
    console.error('Settings update error:', err)
    throw createError({ statusCode: 500, message: `Erreur: ${err.message || err}` })
  }
})
