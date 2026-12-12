// Branchements réels de la sauvegarde (server/utils/sauvegarde.ts) : l'espace
// KV `IMAGES` et l'API REST Firestore. En test (PW_TEST=1), une Map et un
// petit Firestore factice.
import { getFirestoreConfig, getAccessToken } from './firebase'
import { fetchWithTimeout } from './http'
import type { Coffre, SourceFirestore, PageDocuments } from './sauvegarde'
import { TAILLE_PAGE, putAvecReprise } from './sauvegarde'

const enTest = () => process.env.PW_TEST === '1' || process.env.NODE_ENV === 'test'

const memoire = new Map<string, string>()

export function getCoffre(event: any): Coffre {
  if (enTest()) {
    return {
      async get(cle) { return memoire.get(cle) ?? null },
      async put(cle, valeur) { memoire.set(cle, valeur) },
      async delete(cle) { memoire.delete(cle) },
    }
  }
  const kv = event?.context?.cloudflare?.env?.IMAGES
  if (!kv) {
    throw createError({ statusCode: 503, message: 'Sauvegardes indisponibles : la liaison KV « IMAGES » est absente du projet Cloudflare Pages.' })
  }
  return {
    get: (cle) => kv.get(cle, 'text'),
    put: (cle, valeur) => putAvecReprise(kv, cle, valeur),
    delete: (cle) => kv.delete(cle),
  }
}

/** Firestore factice des tests : deux pages, dont une avec un historique de versions. */
const FAUX_FIRESTORE: Record<string, string[]> = {
  '': ['pages', 'settings'],
  'pages/accueil': ['versions'],
}
const FAUX_DOCUMENTS: Record<string, string[]> = {
  pages: ['accueil', 'contact'],
  settings: ['config'],
  'pages/accueil/versions': ['v1', 'v2'],
}

function sourceTest(): SourceFirestore {
  const nom = (chemin: string) => `projects/test/databases/(default)/documents/${chemin}`
  return {
    async collections(parent) { return FAUX_FIRESTORE[parent] || [] },
    async documents(collection) {
      const chemins = (FAUX_DOCUMENTS[collection] || []).map((id) => `${collection}/${id}`)
      const documents = chemins.map((c) => ({ name: nom(c), fields: { titre: { stringValue: c } } }))
      return { texte: JSON.stringify({ documents }), chemins }
    },
  }
}

export function getSourceFirestore(event: any): SourceFirestore {
  if (enTest()) return sourceTest()
  const config = getFirestoreConfig(event)
  if (!config) throw createError({ statusCode: 503, message: 'Firestore non configuré' })
  const racine = `projects/${config.projectId}/databases/(default)/documents`
  const base = `https://firestore.googleapis.com/v1/${racine}`
  const chemin = (c: string) => c.split('/').map(encodeURIComponent).join('/')
  const entetes = async () => ({
    authorization: `Bearer ${await getAccessToken(config.clientEmail, config.privateKey)}`,
    'content-type': 'application/json',
  })

  return {
    async collections(parent) {
      const ids: string[] = []
      let pageToken: string | undefined
      do {
        const url = parent ? `${base}/${chemin(parent)}:listCollectionIds` : `${base}:listCollectionIds`
        const res = await fetchWithTimeout(url, {
          method: 'POST',
          headers: await entetes(),
          body: JSON.stringify({ pageSize: 300, ...(pageToken ? { pageToken } : {}) }),
        })
        if (!res.ok) throw new Error(`Firestore listCollectionIds ${res.status} : ${(await res.text()).slice(0, 200)}`)
        const data: any = await res.json()
        ids.push(...(data.collectionIds || []))
        pageToken = data.nextPageToken || undefined
      } while (pageToken)
      return ids
    },
    async documents(collection, jeton): Promise<PageDocuments> {
      // showMissing : un document sans champs mais avec des sous-collections
      // (cas possible de pages/<slug> qui n'a que des versions) est listé
      // quand même, sinon ses sous-collections seraient oubliées.
      const params = new URLSearchParams({ pageSize: String(TAILLE_PAGE), showMissing: 'true' })
      if (jeton) params.set('pageToken', jeton)
      const res = await fetchWithTimeout(`${base}/${chemin(collection)}?${params}`, { headers: await entetes() }, 20000)
      if (!res.ok) throw new Error(`Firestore liste ${collection} ${res.status} : ${(await res.text()).slice(0, 200)}`)
      const texte = await res.text()
      const data: any = JSON.parse(texte || '{}')
      const chemins = (data.documents || []).map((d: any) => String(d.name).slice(racine.length + 1))
      return { texte, chemins, suivant: data.nextPageToken || undefined }
    },
  }
}
