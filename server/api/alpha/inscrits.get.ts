import { getFirestoreConfig, getAccessToken, listFirestoreCollection, parseFirestoreDoc } from '../../utils/firebase'
import { requireAlphaAccess } from '../../utils/firebase-admin'

// Inscrits au Parcours Alpha, en lecture seule, pour la page /inscrits-alpha.
//
// Accès : rôle alpha, editor ou admin avec une adresse vérifiée
// (requireAlphaAccess). Volontairement distinct de GET /api/contacts, qui
// renvoie TOUS les messages du formulaire de contact et reste réservé à
// admin/editor.
//
// Liste blanche de champs : ni ip, ni userAgent, ni language, ni newsletter, ni
// source, ni statut ni identifiant (code postal et ville : ceux saisis dans l'inscription). Un champ ajouté plus tard à la
// collection `contacts` ne sort donc jamais d'ici sans décision explicite.
const CHAMPS = ['parcours', 'prenom', 'nom', 'email', 'telephone', 'adresse', 'codePostal', 'ville', 'allergies', 'message'] as const

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur : ''
}

function dateIso(valeur: unknown): string {
  const date = valeur instanceof Date ? valeur : new Date(String(valeur ?? ''))
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

async function lireContacts(event: any): Promise<any[]> {
  const isTest = process.env.NODE_ENV === 'test' || process.env.PW_TEST === '1' || process.env.TEST_ENV === '1'
  if (isTest) {
    const { getContacts } = await import('../../utils/firestore-mock.js')
    return getContacts()
  }

  const config = getFirestoreConfig(event)
  if (!config) throw createError({ statusCode: 503, message: 'Configuration serveur incomplète.' })
  try {
    const accessToken = await getAccessToken(config.clientEmail, config.privateKey)
    const docs = await listFirestoreCollection(config.projectId, accessToken, 'contacts')
    return (docs || []).map((doc: any) => parseFirestoreDoc(doc)).filter(Boolean) as any[]
  } catch (err: any) {
    console.error('Alpha inscrits error:', err)
    // Jamais de liste vide à la place d'une lecture ratée : elle ferait croire
    // qu'il n'y a aucun inscrit.
    throw createError({ statusCode: 502, message: 'Impossible de charger les inscrits pour le moment.' })
  }
}

export default defineEventHandler(async (event) => {
  await requireAlphaAccess(event)
  // Données personnelles : jamais de copie en cache (navigateur, proxy, service worker).
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const contacts = await lireContacts(event)
  const inscrits = contacts
    .filter(c => texte(c?.parcours).trim() !== '')
    .map((c) => {
      const ligne: Record<string, string> = { date: dateIso(c.createdAt) }
      for (const champ of CHAMPS) ligne[champ] = texte(c[champ])
      return ligne
    })
    .sort((a, b) => b.date.localeCompare(a.date))

  return { inscrits, total: inscrits.length, genereLe: new Date().toISOString() }
})
