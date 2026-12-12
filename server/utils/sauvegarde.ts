// Sauvegarde automatique de tout le contenu Firestore du site (pages, versions,
// menu, footer, réglages, messages, tâches… toutes les collections, sous-
// collections comprises, sans liste à tenir à jour) dans Workers KV.
//
// Où : l'espace KV déjà lié au site (`IMAGES`), sous le préfixe `sauvegardes/`
// — gratuit, aucune liaison à créer. La médiathèque ne lit que `uploads/` et
// `meta/`, elle ne voit pas ces clés.
//
// Quand : chaque dimanche, une tâche GitHub Actions (.github/workflows/
// sauvegarde.yml) appelle `POST /api/sauvegardes/auto` en boucle ; et à la
// demande depuis l'admin (bouton 🛟 Sauvegardes). Les 12 dernières sont gardées.
//
// Pourquoi par étapes : une Pages Function gratuite est limitée à 50 appels
// sortants et ~10 ms de calcul par requête. Chaque appel fait donc UNE étape
// (une page de 50 documents, ou la recherche des sous-collections de 40
// documents) et range où il en est dans `sauvegardes/en-cours`. L'appelant
// recommence jusqu'à `termine: true`. Les réponses Firestore sont stockées
// telles quelles (format REST, valeurs typées) : aucun réencodage, et une
// restauration peut les renvoyer à Firestore sans conversion.
//
// Les événements de l'agenda ne sont pas ici : ils vivent dans la D1 du Worker
// `eglise-app`, déjà sauvegardée chaque dimanche par ce Worker (src/backup.js).

export const GARDER = 12
export const TAILLE_PAGE = 50
export const LOT_SOUS_COLLECTIONS = 40
/** Une sauvegarde automatique a lieu au plus une fois tous les 6 jours. */
export const INTERVALLE_AUTO_MS = 6 * 24 * 3600 * 1000
/** Une sauvegarde en cours abandonnée depuis plus longtemps est recommencée. */
export const ABANDON_MS = 6 * 3600 * 1000

/**
 * Workers KV n'accepte qu'une écriture par seconde sur une même clé : au-delà,
 * `put` échoue en « 429 Too Many Requests ». La sauvegarde réécrit
 * `sauvegardes/en-cours` à chaque étape, et l'admin enchaîne les étapes sans
 * pause : la première sauvegarde lancée en prod (12/12/2026) s'arrêtait ainsi
 * au bout de quelques étapes. On attend un peu plus d'une seconde et on
 * réessaie (l'attente ne compte pas dans le temps de calcul de la fonction).
 */
export async function putAvecReprise(
  kv: { put(cle: string, valeur: string): Promise<unknown> },
  cle: string,
  valeur: string,
  { essais = 4, attenteMs = 1100 }: { essais?: number; attenteMs?: number } = {},
): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await kv.put(cle, valeur)
      return
    } catch (e: any) {
      if (i >= essais || !/429|too many requests/i.test(String(e?.message || e))) throw e
      await new Promise(r => setTimeout(r, attenteMs * i))
    }
  }
}

const PREFIXE = 'sauvegardes/'
const CLE_EN_COURS = `${PREFIXE}en-cours`
const CLE_LISTE = `${PREFIXE}liste`

export interface PageDocuments {
  /** Réponse brute de Firestore, rangée telle quelle. */
  texte: string
  /** Chemins relatifs des documents (`pages/accueil`), pour chercher leurs sous-collections. */
  chemins: string[]
  suivant?: string
}

export interface SourceFirestore {
  /** Sous-collections d'un document (`''` = collections racine). */
  collections(parent: string): Promise<string[]>
  documents(collection: string, jeton?: string): Promise<PageDocuments>
}

export interface Coffre {
  get(cle: string): Promise<string | null>
  put(cle: string, valeur: string): Promise<void>
  delete(cle: string): Promise<void>
}

type Tache =
  | { type: 'racine' }
  | { type: 'documents'; collection: string; jeton?: string }
  | { type: 'sous'; chemins: string[] }

interface EnCours {
  id: string
  debut: string
  /** Dernière étape réussie : sert à repérer une sauvegarde abandonnée. */
  maj: string
  file: Tache[]
  collections: Record<string, { documents: number; parts: number }>
  octets: number
}

export interface Resume {
  id: string
  debut: string
  fin: string
  documents: number
  octets: number
  collections: Record<string, { documents: number; parts: number }>
}

export interface ResultatEtape {
  termine: boolean
  /** Rien à faire : la dernière sauvegarde est assez récente. */
  inutile?: boolean
  id?: string
  restantes?: number
  documents?: number
  resume?: Resume
}

const cleePart = (id: string, collection: string, n: number) => `${PREFIXE}${id}/p/${collection}#${n}`

async function lireJson<T>(coffre: Coffre, cle: string): Promise<T | null> {
  const brut = await coffre.get(cle)
  if (!brut) return null
  try {
    return JSON.parse(brut) as T
  } catch {
    return null
  }
}

export async function listeSauvegardes(coffre: Coffre): Promise<Resume[]> {
  return (await lireJson<Resume[]>(coffre, CLE_LISTE)) || []
}

export async function sauvegardeEnCours(coffre: Coffre): Promise<{ id: string; debut: string; maj: string; restantes: number } | null> {
  const e = await lireJson<EnCours>(coffre, CLE_EN_COURS)
  return e ? { id: e.id, debut: e.debut, maj: e.maj, restantes: e.file.length } : null
}

async function supprimer(coffre: Coffre, id: string, collections: EnCours['collections']) {
  for (const [collection, { parts }] of Object.entries(collections)) {
    for (let n = 0; n < parts; n++) await coffre.delete(cleePart(id, collection, n))
  }
}

/** Identifiant lisible et triable : `2026-12-13T03-00-12`. */
export function idSauvegarde(date: Date): string {
  return date.toISOString().slice(0, 19).replace(/:/g, '-')
}

/**
 * Fait UNE étape de sauvegarde. `force` (bouton de l'admin) passe outre
 * l'intervalle de 6 jours ; sinon une sauvegarde n'est lancée que si la
 * dernière date d'au moins 6 jours. Une sauvegarde déjà en cours est toujours
 * poursuivie, quel que soit l'appelant.
 */
export async function etapeSauvegarde(
  coffre: Coffre,
  source: SourceFirestore,
  { force = false, maintenant = new Date() }: { force?: boolean; maintenant?: Date } = {},
): Promise<ResultatEtape> {
  let e = await lireJson<EnCours>(coffre, CLE_EN_COURS)

  if (e && maintenant.getTime() - new Date(e.maj).getTime() > ABANDON_MS) {
    await supprimer(coffre, e.id, e.collections)
    await coffre.delete(CLE_EN_COURS)
    e = null
  }

  if (!e) {
    const derniere = (await listeSauvegardes(coffre))[0]
    if (!force && derniere && maintenant.getTime() - new Date(derniere.debut).getTime() < INTERVALLE_AUTO_MS) {
      return { termine: true, inutile: true, id: derniere.id }
    }
    e = {
      id: idSauvegarde(maintenant),
      debut: maintenant.toISOString(),
      maj: maintenant.toISOString(),
      file: [{ type: 'racine' }],
      collections: {},
      octets: 0,
    }
  }

  const tache = e.file.shift()
  if (tache?.type === 'racine') {
    for (const c of await source.collections('')) e.file.push({ type: 'documents', collection: c })
  } else if (tache?.type === 'documents') {
    const page = await source.documents(tache.collection, tache.jeton)
    const stats = (e.collections[tache.collection] ||= { documents: 0, parts: 0 })
    await coffre.put(cleePart(e.id, tache.collection, stats.parts), page.texte)
    stats.parts += 1
    stats.documents += page.chemins.length
    e.octets += page.texte.length
    if (page.suivant) e.file.unshift({ type: 'documents', collection: tache.collection, jeton: page.suivant })
    for (let i = 0; i < page.chemins.length; i += LOT_SOUS_COLLECTIONS) {
      e.file.push({ type: 'sous', chemins: page.chemins.slice(i, i + LOT_SOUS_COLLECTIONS) })
    }
  } else if (tache?.type === 'sous') {
    const trouvees = await Promise.all(tache.chemins.map((doc) => source.collections(doc)))
    tache.chemins.forEach((doc, i) => {
      for (const c of trouvees[i]) e!.file.push({ type: 'documents', collection: `${doc}/${c}` })
    })
  }
  e.maj = maintenant.toISOString()

  const documents = Object.values(e.collections).reduce((s, c) => s + c.documents, 0)
  if (e.file.length) {
    await coffre.put(CLE_EN_COURS, JSON.stringify(e))
    return { termine: false, id: e.id, restantes: e.file.length, documents }
  }

  // Terminée : le résumé n'entre dans la liste qu'une fois tout écrit, donc
  // une sauvegarde interrompue n'apparaît jamais comme disponible.
  const resume: Resume = {
    id: e.id,
    debut: e.debut,
    fin: maintenant.toISOString(),
    documents,
    octets: e.octets,
    collections: e.collections,
  }
  const liste = [resume, ...(await listeSauvegardes(coffre)).filter((s) => s.id !== e!.id)]
  await coffre.put(CLE_LISTE, JSON.stringify(liste.slice(0, GARDER)))
  await coffre.delete(CLE_EN_COURS)
  for (const ancienne of liste.slice(GARDER)) await supprimer(coffre, ancienne.id, ancienne.collections)
  return { termine: true, id: e.id, documents, resume }
}

/**
 * Toute une sauvegarde en un fichier JSON. Assemblé par simple concaténation
 * des réponses Firestore stockées (aucune relecture JSON : resterait dans les
 * 10 ms de calcul même pour plusieurs Mo).
 * Format : { format, id, debut, fin, documents, collections: { "<chemin>": [<réponse Firestore>, …] } }
 * où chaque réponse est `{ "documents": [ { name, fields, createTime, updateTime }, … ] }`.
 */
export async function exporterSauvegarde(coffre: Coffre, id: string): Promise<string | null> {
  const resume = (await listeSauvegardes(coffre)).find((s) => s.id === id)
  if (!resume) return null
  const morceaux: string[] = []
  for (const [collection, { parts }] of Object.entries(resume.collections)) {
    const pages: string[] = []
    for (let n = 0; n < parts; n++) {
      const texte = await coffre.get(cleePart(id, collection, n))
      if (texte === null) throw new Error(`Sauvegarde ${id} incomplète : ${collection} (partie ${n + 1}/${parts})`)
      pages.push(texte.trim() || '{}')
    }
    morceaux.push(`${JSON.stringify(collection)}:[${pages.join(',')}]`)
  }
  const entete = JSON.stringify({
    format: 'firestore-rest-v1',
    id: resume.id,
    debut: resume.debut,
    fin: resume.fin,
    documents: resume.documents,
  })
  return `${entete.slice(0, -1)},"collections":{${morceaux.join(',')}}}`
}
