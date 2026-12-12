import { test, expect } from '@playwright/test'
import {
  etapeSauvegarde, exporterSauvegarde, listeSauvegardes, sauvegardeEnCours,
  GARDER, TAILLE_PAGE, LOT_SOUS_COLLECTIONS, ABANDON_MS, INTERVALLE_AUTO_MS, putAvecReprise,
  type Coffre, type SourceFirestore,
} from '../../server/utils/sauvegarde'

function coffre() {
  const m = new Map<string, string>()
  const c: Coffre & { m: Map<string, string> } = {
    m,
    async get(k) { return m.get(k) ?? null },
    async put(k, v) { m.set(k, v) },
    async delete(k) { m.delete(k) },
  }
  return c
}

/** Firestore factice : arbre { collection: { docId: sous-collections } }. */
function source(arbre: Record<string, string[]>, sous: Record<string, string[]> = {}) {
  const appels = { collections: 0, documents: 0 }
  const s: SourceFirestore = {
    async collections(parent) {
      appels.collections++
      return parent === '' ? Object.keys(arbre).filter((c) => !c.includes('/')) : sous[parent] || []
    },
    async documents(collection, jeton) {
      appels.documents++
      const ids = arbre[collection] || []
      const debut = jeton ? Number(jeton) : 0
      const morceau = ids.slice(debut, debut + TAILLE_PAGE)
      const documents = morceau.map((id) => ({ name: `projects/p/databases/(default)/documents/${collection}/${id}`, fields: { id: { stringValue: id } } }))
      const suivant = debut + TAILLE_PAGE < ids.length ? String(debut + TAILLE_PAGE) : undefined
      return { texte: JSON.stringify(documents.length ? { documents } : {}), chemins: morceau.map((id) => `${collection}/${id}`), suivant }
    },
  }
  return { s, appels }
}

async function jusquauBout(c: Coffre, s: SourceFirestore, opts: { force?: boolean; maintenant?: Date } = {}) {
  let etapes = 0
  for (;;) {
    const r = await etapeSauvegarde(c, s, opts)
    etapes++
    if (r.termine) return { r, etapes }
    if (etapes > 1000) throw new Error('ne termine pas')
  }
}

const ids = (n: number, p = 'd') => Array.from({ length: n }, (_, i) => `${p}${i}`)

test('sauvegarde toutes les collections, sous-collections comprises, sans liste à tenir', async () => {
  const c = coffre()
  const { s } = source(
    { pages: ['accueil', 'contact'], settings: ['config', 'footer'], 'pages/accueil/versions': ['v1', 'v2', 'v3'] },
    { 'pages/accueil': ['versions'] },
  )
  const { r } = await jusquauBout(c, s, { maintenant: new Date('2026-12-13T03:00:00Z') })
  expect(r.resume?.documents).toBe(7)
  expect(Object.keys(r.resume!.collections).sort()).toEqual(['pages', 'pages/accueil/versions', 'settings'])

  const fichier = JSON.parse((await exporterSauvegarde(c, r.id!))!)
  expect(fichier.format).toBe('firestore-rest-v1')
  const noms = fichier.collections['pages/accueil/versions'].flatMap((p: any) => p.documents.map((d: any) => d.name))
  expect(noms).toHaveLength(3)
  expect(noms[0]).toContain('pages/accueil/versions/v1')
  expect(await sauvegardeEnCours(c)).toBeNull()
})

test('les grandes collections sont découpées en pages, et les sous-collections cherchées par lots', async () => {
  const c = coffre()
  const { s, appels } = source({ contacts: ids(TAILLE_PAGE * 2 + 7) })
  const { r } = await jusquauBout(c, s, { force: true })
  expect(r.resume?.collections.contacts).toEqual({ documents: TAILLE_PAGE * 2 + 7, parts: 3 })
  // 1 appel racine + un appel par document pour ses sous-collections, mais groupés par étape
  expect(appels.collections).toBe(1 + TAILLE_PAGE * 2 + 7)
  const fichier = JSON.parse((await exporterSauvegarde(c, r.id!))!)
  expect(fichier.collections.contacts.flatMap((p: any) => p.documents)).toHaveLength(TAILLE_PAGE * 2 + 7)
  expect(LOT_SOUS_COLLECTIONS).toBeLessThan(50) // limite de 50 appels sortants par requête gratuite
})

test('chaque étape fait au plus un lot d’appels Firestore', async () => {
  const c = coffre()
  const { s, appels } = source({ a: ids(120) })
  for (;;) {
    const avant = appels.collections + appels.documents
    const r = await etapeSauvegarde(c, s, { force: true })
    expect(appels.collections + appels.documents - avant).toBeLessThanOrEqual(LOT_SOUS_COLLECTIONS)
    if (r.termine) break
  }
})

test('automatique : rien à faire si la dernière sauvegarde a moins de 6 jours, le bouton passe outre', async () => {
  const c = coffre()
  const { s } = source({ pages: ['accueil'] })
  const t0 = new Date('2026-12-13T03:00:00Z')
  await jusquauBout(c, s, { maintenant: t0 })
  const r = await etapeSauvegarde(c, s, { maintenant: new Date(t0.getTime() + 24 * 3600e3) })
  expect(r).toMatchObject({ termine: true, inutile: true })
  const { r: forcee } = await jusquauBout(c, s, { force: true, maintenant: new Date(t0.getTime() + 24 * 3600e3) })
  expect(forcee.inutile).toBeFalsy()
  expect(await listeSauvegardes(c)).toHaveLength(2)
  const { r: semaine } = await jusquauBout(c, s, { maintenant: new Date(t0.getTime() + 24 * 3600e3 + INTERVALLE_AUTO_MS + 3600e3) })
  expect(semaine.inutile).toBeFalsy()
})

test(`garde les ${GARDER} dernières et efface les données des plus anciennes`, async () => {
  const c = coffre()
  const { s } = source({ pages: ['accueil'] })
  const t0 = new Date('2026-01-04T03:00:00Z').getTime()
  for (let i = 0; i < GARDER + 3; i++) await jusquauBout(c, s, { maintenant: new Date(t0 + i * 7 * 24 * 3600e3) })
  const liste = await listeSauvegardes(c)
  expect(liste).toHaveLength(GARDER)
  expect(liste[0].debut > liste[GARDER - 1].debut).toBe(true)
  const parties = [...c.m.keys()].filter((k) => k.includes('/p/'))
  expect(parties).toHaveLength(GARDER)
})

test('une sauvegarde interrompue n’apparaît pas, puis est recommencée si abandonnée', async () => {
  const c = coffre()
  const { s } = source({ pages: ids(TAILLE_PAGE + 1) })
  const t0 = new Date('2026-12-13T03:00:00Z')
  await etapeSauvegarde(c, s, { maintenant: t0 })
  await etapeSauvegarde(c, s, { maintenant: t0 })
  expect(await listeSauvegardes(c)).toHaveLength(0)
  expect(await sauvegardeEnCours(c)).not.toBeNull()
  expect([...c.m.keys()].some((k) => k.includes('/p/'))).toBe(true)

  const plusTard = new Date(t0.getTime() + ABANDON_MS + 60e3)
  const r = await etapeSauvegarde(c, s, { maintenant: plusTard })
  expect(r.termine).toBe(false)
  expect(r.id).not.toBe('2026-12-13T03-00-00')
  // les morceaux de l'ancienne tentative sont effacés
  expect([...c.m.keys()].some((k) => k.includes('2026-12-13T03-00-00/p/'))).toBe(false)
})

test('une panne Firestore laisse la sauvegarde en cours, reprise à la même étape', async () => {
  const c = coffre()
  const { s } = source({ pages: ['a', 'b'] })
  let panne = true
  const fragile: SourceFirestore = {
    collections: s.collections,
    async documents(col, j) {
      if (panne) throw new Error('Firestore muet')
      return s.documents(col, j)
    },
  }
  await etapeSauvegarde(c, fragile, { force: true }) // racine
  await expect(etapeSauvegarde(c, fragile, { force: true })).rejects.toThrow('Firestore muet')
  panne = false
  const { r } = await jusquauBout(c, fragile, { force: true })
  expect(r.resume?.documents).toBe(2)
})

test('export : collection vide et sauvegarde inconnue', async () => {
  const c = coffre()
  const { s } = source({ vide: [] })
  const { r } = await jusquauBout(c, s, { force: true })
  expect(JSON.parse((await exporterSauvegarde(c, r.id!))!).collections.vide).toEqual([{}])
  expect(await exporterSauvegarde(c, '2000-01-01T00-00-00')).toBeNull()
})

test.describe('putAvecReprise (limite KV : une écriture par seconde par clé)', () => {
  test('réessaie après un 429 puis réussit', async () => {
    let appels = 0
    const kv = { async put() { if (++appels < 3) throw new Error('KV PUT failed: 429 Too Many Requests') } }
    await putAvecReprise(kv, 'k', 'v', { attenteMs: 1 })
    expect(appels).toBe(3)
  })
  test('abandonne après le nombre d’essais', async () => {
    let appels = 0
    const kv = { async put() { appels++; throw new Error('KV PUT failed: 429 Too Many Requests') } }
    await expect(putAvecReprise(kv, 'k', 'v', { essais: 3, attenteMs: 1 })).rejects.toThrow(/429/)
    expect(appels).toBe(3)
  })
  test('ne réessaie pas une autre erreur', async () => {
    let appels = 0
    const kv = { async put() { appels++; throw new Error('KV PUT failed: 500') } }
    await expect(putAvecReprise(kv, 'k', 'v', { attenteMs: 1 })).rejects.toThrow(/500/)
    expect(appels).toBe(1)
  })
})
