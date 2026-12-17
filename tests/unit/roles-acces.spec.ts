import { test, expect } from '@playwright/test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Contrôle d'accès par rôle, testé sur le vrai code serveur
 * (server/utils/firebase-admin.ts), sans passer par les routes : plusieurs
 * routes d'édition répondent depuis leur mock avant d'atteindre requireAdmin
 * quand PW_TEST=1, ce qui rend leur refus invisible pour un test HTTP.
 *
 * Données fictives uniquement. Les fonctions Nitro auto-importées par le code
 * serveur (getHeader, createError) sont remplacées par de simples stubs.
 */
const g = globalThis as any
let admin: typeof import('../../server/utils/firebase-admin')
let mock: any
const envAvant = process.env.PW_TEST

test.beforeAll(async () => {
  process.env.PW_TEST = '1'
  g.getHeader = (event: any, nom: string) => event.headers?.[nom.toLowerCase()]
  g.createError = (o: any) => Object.assign(new Error(o.message), o)
  mock = await import('../../server/utils/firestore-mock.js')
  admin = await import('../../server/utils/firebase-admin')
  mock.setAdminUsersMock([
    { email: 'admin@t.fr', role: 'admin' },
    { email: 'editeur@t.fr', role: 'editor' },
    { email: 'planning@t.fr', role: 'planning' },
    { email: 'sylvie@t.fr', role: 'alpha' },
  ])
})
test.afterAll(() => {
  if (envAvant === undefined) delete process.env.PW_TEST
  else process.env.PW_TEST = envAvant
  delete g.getHeader
  delete g.createError
})

const evenement = (email?: string, drapeau = '') => ({
  headers: email === undefined ? {} : { authorization: `Bearer mock-test-token:${email}${drapeau}` },
})

type Garde = (e: any) => Promise<unknown>
async function statut(garde: Garde, e: any): Promise<number> {
  try {
    await garde(e)
    return 200
  } catch (err: any) {
    return err.statusCode
  }
}

// [garde, résultat attendu pour admin, éditeur, planning, alpha, inconnu, anonyme]
const TABLE: [string, () => Garde, number[]][] = [
  ['requireAdmin (édition du site)', () => admin.requireAdmin, [200, 200, 403, 403, 403, 401]],
  ['requireSuperAdmin (gestion des comptes)', () => admin.requireSuperAdmin, [200, 403, 403, 403, 403, 401]],
  ['requireTaskAccess (tableau des tâches)', () => admin.requireTaskAccess, [200, 200, 200, 403, 403, 401]],
  ['requireAlphaAccess (inscrits Alpha)', () => admin.requireAlphaAccess, [200, 200, 403, 200, 403, 401]],
]

for (const [nom, garde, attendus] of TABLE) {
  test(`${nom} : admin / éditeur / planning / alpha / inconnu / anonyme`, async () => {
    const emails: (string | undefined)[] = ['admin@t.fr', 'editeur@t.fr', 'planning@t.fr', 'sylvie@t.fr', 'inconnu@t.fr', undefined]
    const obtenus = []
    for (const email of emails) obtenus.push(await statut(garde(), evenement(email)))
    expect(obtenus).toEqual(attendus)
  })
}

test('requireAlphaAccess : adresse non vérifiée refusée, même avec le bon rôle', async () => {
  for (const email of ['sylvie@t.fr', 'editeur@t.fr', 'admin@t.fr']) {
    expect(await statut(admin.requireAlphaAccess, evenement(email, ':non-verifie')), email).toBe(403)
  }
})

test('callerIsAdmin / isUserAdmin (champs réservés des réglages et de la santé) : jamais pour alpha', async () => {
  expect(await admin.callerIsAdmin(evenement('admin@t.fr'))).toBe(true)
  expect(await admin.callerIsAdmin(evenement('editeur@t.fr'))).toBe(true)
  expect(await admin.callerIsAdmin(evenement('planning@t.fr'))).toBe(true)
  expect(await admin.callerIsAdmin(evenement('sylvie@t.fr'))).toBe(false)
  expect(await admin.callerIsAdmin(evenement('inconnu@t.fr'))).toBe(false)
  expect(await admin.callerIsAdmin(evenement())).toBe(false)
  expect(await admin.isUserAdmin({}, 'sylvie@t.fr')).toBe(false)
  expect(await admin.isUserAdmin({}, 'Editeur@T.fr')).toBe(true)
})

test('le rôle alpha n\'est dans aucune liste d\'accès élargi', () => {
  expect(admin.ADMIN_ROLES).toContain('alpha')
  expect(admin.SITE_EDITOR_ROLES).not.toContain('alpha')
  expect(admin.ROLES_ESPACE_ADMIN).not.toContain('alpha')
  expect(admin.ALPHA_ACCESS_ROLES.sort()).toEqual(['admin', 'alpha', 'editor'])
  expect(admin.LIBELLES_ROLES.alpha).toBe('Alpha (lecture seule)')
})

// ─── Garde statique ───
// Toute route d'écriture doit appeler un require* : un nouvel endpoint sans
// contrôle de rôle ferait échouer ce test. Les exceptions sont listées et
// justifiées une par une.
const EXCEPTIONS_ECRITURE: Record<string, string> = {
  'contact.post.ts': 'formulaire public (limité par débit, champ piège)',
  'admin/setup.post.ts': 'création du premier admin : vérifie lui-même le jeton et refuse si des admins existent',
  'sauvegardes/auto.post.ts': 'appelée par la tâche planifiée GitHub, sans contenu en réponse',
}

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom)
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin]
  })
}

test('garde statique : chaque route d\'écriture exige un rôle', () => {
  const racine = join(process.cwd(), 'server/api')
  const sansControle: string[] = []
  for (const chemin of fichiers(racine)) {
    const relatif = chemin.slice(racine.length + 1).replace(/\\/g, '/')
    if (!/\.(post|put|patch|delete)\.ts$/.test(relatif)) continue
    // Proxys membres : le jeton est transmis au Worker eglise-app, qui authentifie.
    if (relatif.startsWith('member/')) continue
    // Points d'entrée de test, déjà refusés (404) hors dev/test.
    if (/^(reset-mock|reset-member-mock|test\/|mock-snapshot\/|debug-env)/.test(relatif)) continue
    if (relatif in EXCEPTIONS_ECRITURE) continue
    const source = readFileSync(chemin, 'utf8')
    if (!/await require(Admin|SuperAdmin|TaskAccess|AlphaAccess)\(event\)/.test(source)) sansControle.push(relatif)
  }
  expect(sansControle, 'routes d\'écriture sans contrôle de rôle').toEqual([])
})

test('garde statique : le rôle ne se décide jamais « à la main » hors firebase-admin.ts', () => {
  // getUserRole / getAdminUsers donnent le rôle brut : s'en servir comme
  // contrôle d'accès (role !== null) ouvrirait l'accès à 'alpha'. Les usages
  // actuels n'affinent qu'une autorisation déjà accordée (admin seul pour
  // attribuer / libérer une tâche) ou rapportent le rôle (/api/admin/check,
  // dont isAdmin passe par ouvreEspaceAdmin). Tout nouvel usage doit être relu.
  const racine = join(process.cwd(), 'server')
  const usages: string[] = []
  for (const chemin of fichiers(racine)) {
    const relatif = chemin.slice(racine.length + 1).replace(/\\/g, '/')
    if (relatif === 'utils/firebase-admin.ts' || !/\.(ts|js)$/.test(relatif)) continue
    const source = readFileSync(chemin, 'utf8')
    if (/\b(getUserRole|isUserAdmin|getAdminEmails)\b/.test(source)) usages.push(relatif)
  }
  expect(usages.sort()).toEqual(['api/admin/check.get.ts', 'api/taches/[id]/assigner.post.ts', 'api/taches/[id]/liberer.post.ts'])
})
