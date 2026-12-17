import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { resetMock } from './helpers/reset'

/**
 * Rôle « alpha » (lecture seule des inscrits au Parcours Alpha) : page
 * /inscrits-alpha, endpoint /api/alpha/inscrits et — surtout — tout ce qu'il
 * ne doit PAS ouvrir. Données fictives uniquement.
 *
 * Le suffixe ':email' du token mock (server/utils/firebase-admin.ts) simule un
 * utilisateur précis ; un troisième segment ':non-verifie' simule une adresse
 * e-mail jamais confirmée.
 */
const ADMIN = 'mock-test-token'
const jeton = (email: string) => ({ Authorization: `Bearer ${ADMIN}:${email}` })
const AUTH_ADMIN = { Authorization: `Bearer ${ADMIN}` }

const SYLVIE = 'sylvie.test@example.com'
const EDITEUR = 'editeur.test@example.com'
const PLANNING = 'planning.test@example.com'
const INCONNU = 'inconnu.test@example.com'

async function ajouterCompte(request: APIRequestContext, email: string, role: string) {
  const res = await request.post('/api/admin/users', { headers: AUTH_ADMIN, data: { email, role } })
  expect(res.ok()).toBe(true)
}

async function inscrire(request: APIRequestContext, over: Record<string, unknown>) {
  const res = await request.post('/api/contact', {
    data: {
      prenom: 'Camille', nom: 'Test', email: 'camille@example.com', telephone: '0612345678',
      adresse: '1 rue de Test, Morlaix', allergies: '', parcours: 'Parcours Alpha',
      newsletter: true, source: '/event-list', ville: 'Morlaix', ...over,
    },
  })
  expect(res.ok()).toBe(true)
}

async function preparer(request: APIRequestContext) {
  await resetMock(request)
  await ajouterCompte(request, SYLVIE, 'alpha')
  await ajouterCompte(request, EDITEUR, 'editor')
  await ajouterCompte(request, PLANNING, 'planning')
  await inscrire(request, { prenom: 'Zoé', nom: 'Première', email: 'zoe@example.com', telephone: '0698765432', allergies: 'Arachides', adresse: '12 rue des Lilas, 29600 Morlaix' })
  await new Promise(r => setTimeout(r, 15)) // horodatages distincts
  await inscrire(request, { prenom: 'Élodie', nom: 'Seconde', email: 'elodie@example.com', adresse: '5 rue Neuve', codePostal: '29200', ville: 'Brest', message: '=HYPERLINK("http://x","clic")' })
  // Un message de contact ordinaire : ne doit jamais sortir par l'endpoint Alpha.
  const res = await request.post('/api/contact', {
    data: { prenom: 'Paul', nom: 'Contact', email: 'paul@example.com', message: 'Une question sans rapport avec Alpha.' },
  })
  expect(res.ok()).toBe(true)
}

test.describe('API /api/alpha/inscrits — qui peut lire', () => {
  test.beforeEach(async ({ request }) => { await preparer(request) })

  test('anonyme : refusé (401)', async ({ request }) => {
    const res = await request.get('/api/alpha/inscrits')
    expect(res.status()).toBe(401)
    expect(await res.text()).not.toContain('example.com')
  })

  test('connecté mais absent de la liste : refusé (403), sans aucune donnée', async ({ request }) => {
    const res = await request.get('/api/alpha/inscrits', { headers: jeton(INCONNU) })
    expect(res.status()).toBe(403)
    const corps = await res.text()
    expect(corps).not.toContain('zoe@example.com')
    expect(corps).not.toContain('Arachides')
    expect(JSON.parse(corps)).not.toHaveProperty('inscrits')
  })

  test('adresse e-mail non vérifiée : refusée (403), même avec le rôle alpha', async ({ request }) => {
    const res = await request.get('/api/alpha/inscrits', { headers: { Authorization: `Bearer ${ADMIN}:${SYLVIE}:non-verifie` } })
    expect(res.status()).toBe(403)
    expect((await res.json()).data.code).toBe('email-non-verifie')
  })

  test('rôle planning : refusé (403)', async ({ request }) => {
    expect((await request.get('/api/alpha/inscrits', { headers: jeton(PLANNING) })).status()).toBe(403)
  })

  test('rôles alpha, editor et admin : acceptés', async ({ request }) => {
    for (const entetes of [jeton(SYLVIE), jeton(EDITEUR), AUTH_ADMIN]) {
      const res = await request.get('/api/alpha/inscrits', { headers: entetes })
      expect(res.status()).toBe(200)
      expect((await res.json()).total).toBe(2)
    }
  })

  test('la casse de l\'adresse n\'importe pas (Google renvoie parfois des majuscules)', async ({ request }) => {
    const res = await request.get('/api/alpha/inscrits', { headers: jeton('Sylvie.Test@Example.com') })
    expect(res.status()).toBe(200)
  })
})

test.describe('API /api/alpha/inscrits — ce qui est renvoyé', () => {
  test.beforeEach(async ({ request }) => { await preparer(request) })

  test('uniquement les inscriptions Alpha, plus récentes d\'abord, champs utiles seulement', async ({ request }) => {
    const res = await request.get('/api/alpha/inscrits', { headers: jeton(SYLVIE) })
    expect(res.headers()['cache-control']).toBe('no-store')
    const corps = await res.json()

    expect(corps.total).toBe(2)
    expect(corps.inscrits.map((m: any) => m.prenom)).toEqual(['Élodie', 'Zoé'])
    // Le message de contact ordinaire n'y est pas.
    expect(JSON.stringify(corps)).not.toContain('paul@example.com')

    for (const m of corps.inscrits) {
      expect(Object.keys(m).sort()).toEqual(['adresse', 'allergies', 'codePostal', 'date', 'email', 'message', 'nom', 'parcours', 'prenom', 'telephone', 'ville'])
      expect(Number.isNaN(Date.parse(m.date))).toBe(false)
    }
    for (const interdit of ['ip', 'userAgent', 'language', 'newsletter', 'source', 'status', 'id']) {
      expect(JSON.stringify(corps), interdit).not.toContain(`"${interdit}"`)
    }
    // Le 0 initial du téléphone et les allergies sont conservés tels quels.
    const zoe = corps.inscrits.find((m: any) => m.prenom === 'Zoé')
    expect(zoe.telephone).toBe('0698765432')
    expect(zoe.allergies).toBe('Arachides')
  })

  test('aucune inscription : liste vide, pas d\'erreur', async ({ request }) => {
    await resetMock(request)
    await ajouterCompte(request, SYLVIE, 'alpha')
    const corps = await (await request.get('/api/alpha/inscrits', { headers: jeton(SYLVIE) })).json()
    expect(corps).toMatchObject({ inscrits: [], total: 0 })
  })
})

test.describe('Rôle alpha — ne doit rien ouvrir d\'autre', () => {
  test.beforeEach(async ({ request }) => { await preparer(request) })

  // Routes qui appliquent le contrôle de rôle AUSSI en mode test. D'autres routes
  // d'édition (pages, menu, footer, réglages en écriture, commentaires, versions,
  // modèles, VR) répondent depuis leur mock avant d'atteindre requireAdmin quand
  // PW_TEST=1 : leur refus du rôle alpha est vérifié par tests/unit/roles-acces.spec.ts,
  // qui exerce requireAdmin lui-même, et par la garde statique du même fichier
  // (chaque route d'écriture appelle un require*).
  const ROUTES_REFUSEES: [string, string][] = [
    ['GET', '/api/contacts'],
    ['PUT', '/api/contacts/inexistant'],
    ['DELETE', '/api/contacts/inexistant'],
    ['GET', '/api/taches'],
    ['POST', '/api/taches'],
    ['GET', '/api/taches/sources'],
    ['PUT', '/api/taches/inexistant'],
    ['DELETE', '/api/taches/inexistant'],
    ['POST', '/api/taches/inexistant/prendre'],
    ['POST', '/api/taches/inexistant/liberer'],
    ['POST', '/api/taches/inexistant/assigner'],
    ['POST', '/api/settings/test-email'],
    ['GET', '/api/media'],
    ['POST', '/api/media'],
    ['GET', '/api/media/site-hidden'],
    ['PUT', '/api/media/site-hidden'],
    ['GET', '/api/admin/users'],
    ['POST', '/api/admin/users'],
    ['PUT', '/api/admin/users'],
    ['DELETE', '/api/admin/users'],
    ['GET', '/api/sauvegardes'],
    ['POST', '/api/sauvegardes'],
    ['GET', '/api/admin/youtube/etat'],
  ]

  for (const [methode, chemin] of ROUTES_REFUSEES) {
    test(`${methode} ${chemin} : 403`, async ({ request }) => {
      const res = await request.fetch(chemin, { method: methode, headers: jeton(SYLVIE), ...(methode === 'GET' ? {} : { data: {} }) })
      expect(res.status()).toBe(403)
    })
  }

  test('/api/admin/check : n\'ouvre pas l\'administration (isAdmin faux), mais renvoie le rôle', async ({ request }) => {
    const corps = await (await request.get('/api/admin/check', { headers: jeton(SYLVIE) })).json()
    expect(corps.isAdmin).toBe(false)
    expect(corps.role).toBe('alpha')
    // Les autres rôles ouvrent toujours l'administration.
    for (const email of [EDITEUR, PLANNING]) {
      expect((await (await request.get('/api/admin/check', { headers: jeton(email) })).json()).isAdmin).toBe(true)
    }
  })

  test('/api/settings : les champs réservés (e-mails de destination) restent cachés', async ({ request }) => {
    const alpha = await (await request.get('/api/settings', { headers: jeton(SYLVIE) })).json()
    expect(alpha).not.toHaveProperty('contactEmails')
    expect(alpha).not.toHaveProperty('alphaEmails')
    const anonyme = await (await request.get('/api/settings')).json()
    expect(anonyme).not.toHaveProperty('contactEmails')
    // Témoin : un éditeur les voit toujours.
    const editeur = await (await request.get('/api/settings', { headers: jeton(EDITEUR) })).json()
    expect(editeur).toHaveProperty('contactEmails')
  })

  test('/api/health : l\'adresse expéditrice reste cachée', async ({ request }) => {
    const alpha = await (await request.get('/api/health', { headers: jeton(SYLVIE) })).json()
    expect(alpha.email).not.toHaveProperty('fromEmailValeur')
    const editeur = await (await request.get('/api/health', { headers: jeton(EDITEUR) })).json()
    expect(editeur.email).toHaveProperty('fromEmailValeur')
  })
})

test.describe('Autres rôles et anonyme — /api/contacts reste réservé à admin/editor', () => {
  test.beforeEach(async ({ request }) => { await preparer(request) })

  test('anonyme et planning refusés ; editor et admin acceptés', async ({ request }) => {
    expect((await request.get('/api/contacts')).status()).toBe(401)
    expect((await request.get('/api/contacts', { headers: jeton(PLANNING) })).status()).toBe(403)
    expect((await request.get('/api/contacts', { headers: jeton(INCONNU) })).status()).toBe(403)
    expect((await request.get('/api/contacts', { headers: jeton(EDITEUR) })).status()).toBe(200)
    expect((await request.get('/api/contacts', { headers: AUTH_ADMIN })).status()).toBe(200)
  })

  test('le tableau des tâches reste ouvert à planning, editor et admin', async ({ request }) => {
    for (const entetes of [jeton(PLANNING), jeton(EDITEUR), AUTH_ADMIN]) {
      expect((await request.get('/api/taches', { headers: entetes })).status()).toBe(200)
    }
  })
})

test.describe('Gestion des comptes — rôle alpha', () => {
  test.beforeEach(async ({ request }) => { await resetMock(request) })

  test('un admin ajoute puis retire le rôle alpha ; il est stocké tel quel (pas ramené à éditeur)', async ({ request }) => {
    const ajout = await request.post('/api/admin/users', { headers: AUTH_ADMIN, data: { email: SYLVIE, role: 'alpha' } })
    expect((await ajout.json()).users.find((u: any) => u.email === SYLVIE).role).toBe('alpha')

    const liste = await (await request.get('/api/admin/users', { headers: AUTH_ADMIN })).json()
    expect(liste.users.find((u: any) => u.email === SYLVIE).role).toBe('alpha')

    const retrait = await request.delete('/api/admin/users', { headers: AUTH_ADMIN, data: { email: SYLVIE } })
    expect(retrait.ok()).toBe(true)
    expect((await request.get('/api/alpha/inscrits', { headers: jeton(SYLVIE) })).status()).toBe(403)
  })

  test('un éditeur ne peut pas donner le rôle alpha (403)', async ({ request }) => {
    await ajouterCompte(request, EDITEUR, 'editor')
    const res = await request.post('/api/admin/users', { headers: jeton(EDITEUR), data: { email: SYLVIE, role: 'alpha' } })
    expect(res.status()).toBe(403)
  })

  test('l\'interface 👥 Admins propose « Alpha (lecture seule) »', async ({ page, request }) => {
    await ajouterCompte(request, SYLVIE, 'alpha')
    await page.goto('/?admin=true')
    await page.waitForSelector('.admin-toolbar', { timeout: 8000 })
    const bouton = page.locator('.admin-btn-secondary', { hasText: 'Admins' }).first()
    const plus = page.locator('.admin-btn-plus')
    if (!(await bouton.isVisible()) && (await plus.isVisible())) await plus.click()
    await bouton.click()
    await expect(page.locator('.admin-mgr-add .admin-mgr-role-select option[value="alpha"]')).toHaveText('Alpha (lecture seule)')
    const ligne = page.locator('.admin-mgr-row', { hasText: SYLVIE })
    await expect(ligne.locator('.admin-mgr-role-select')).toHaveValue('alpha')
  })
})

// Simule la personne connectée (null = personne) : lu par plugins/auth-mock.client.ts.
async function connecter(page: Page, email: string | null) {
  await page.addInitScript((adresse) => {
    ;(window as any).__MOCK_AUTH_RESULT = adresse
      ? { uid: 'u-test', email: adresse, displayName: 'Test', getIdToken: async () => `mock-test-token:${adresse}` }
      : null
  }, email)
}

test.describe('Page /inscrits-alpha', () => {
  test.beforeEach(async ({ request }) => { await preparer(request) })

  test('non listée et non indexable', async ({ request, page }) => {
    const res = await request.get('/inscrits-alpha')
    expect(res.status()).toBe(200)
    expect(res.headers()['x-robots-tag']).toContain('noindex')
    await connecter(page, null)
    await page.goto('/inscrits-alpha')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    // Absente du menu et du plan du site.
    expect(await (await request.get('/sitemap.xml')).text()).not.toContain('inscrits-alpha')
    await page.goto('/')
    await expect(page.locator('a[href="/inscrits-alpha"]')).toHaveCount(0)
  })

  test('anonyme : bouton Google et connexion de secours, aucune donnée', async ({ page }) => {
    await connecter(page, null)
    await page.goto('/inscrits-alpha')
    await expect(page.getByRole('button', { name: 'Se connecter avec Google' })).toBeVisible()
    await expect(page.getByText('Se connecter avec une adresse e-mail et un mot de passe')).toBeVisible()
    await expect(page.locator('table')).toHaveCount(0)
    expect(await page.content()).not.toContain('zoe@example.com')
  })

  test('adresse non autorisée : affiche l\'adresse et la déconnexion, jamais d\'inscrit', async ({ page }) => {
    await connecter(page, INCONNU)
    await page.goto('/inscrits-alpha')
    await expect(page.getByRole('alert')).toContainText("n'est pas autorisée")
    await expect(page.getByText(INCONNU)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible()
    await expect(page.locator('table')).toHaveCount(0)
    const html = await page.content()
    for (const nom of ['zoe@example.com', 'elodie@example.com', 'Arachides', '0698765432']) expect(html).not.toContain(nom)

    await page.getByRole('button', { name: 'Se déconnecter' }).click()
    await expect(page.getByRole('button', { name: 'Se connecter avec Google' })).toBeVisible()
  })

  test('rôle planning : refusé sur la page aussi', async ({ page }) => {
    await connecter(page, PLANNING)
    await page.goto('/inscrits-alpha')
    await expect(page.getByRole('alert')).toContainText("n'est pas autorisée")
    await expect(page.locator('table')).toHaveCount(0)
  })

  test('Sylvie : nombre, tableau, tri par défaut, recherche, actualisation', async ({ page }) => {
    await connecter(page, SYLVIE)
    await page.goto('/inscrits-alpha')

    await expect(page.locator('.alpha-total')).toContainText('2 inscrits')
    const noms = page.locator('.alpha-tableau tbody .alpha-nom')
    await expect(noms).toHaveCount(2)
    // Plus récent d'abord par défaut.
    await expect(noms.first()).toContainText('Élodie Seconde')
    await expect(noms.nth(1)).toContainText('Zoé Première')
    await expect(page.locator('.alpha-note')).toContainText('Dernière actualisation')

    // Colonnes : pas de Parcours ; Code postal et Ville lus dans l'adresse.
    const entetes = await page.locator('.alpha-tableau thead th').allTextContents()
    expect(entetes).toEqual(['Inscrit le', 'Nom', 'E-mail', 'Téléphone', 'Adresse', 'Code postal', 'Ville', 'Allergies', 'Message'])
    const ligneZoe = page.locator('.alpha-tableau tbody tr', { hasText: 'Zoé' })
    await expect(ligneZoe.locator('td[data-label="Code postal"]')).toHaveText('29600')
    await expect(ligneZoe.locator('td[data-label="Ville"]')).toHaveText('Morlaix')
    // Valeurs saisies dans le formulaire : elles priment sur l'adresse.
    const ligneElodie = page.locator('.alpha-tableau tbody tr', { hasText: 'Élodie' })
    await expect(ligneElodie.locator('td[data-label="Code postal"]')).toHaveText('29200')
    await expect(ligneElodie.locator('td[data-label="Ville"]')).toHaveText('Brest')

    await page.getByLabel('Trier').selectOption('ancien')
    await expect(noms.first()).toContainText('Zoé Première')

    // Recherche par nom (sans accents), par téléphone, par e-mail, sans résultat.
    const recherche = page.getByLabel('Rechercher')
    await recherche.fill('elodie')
    await expect(noms).toHaveCount(1)
    await expect(page.locator('.alpha-total')).toContainText('1 correspondance')
    await recherche.fill('06 98 76')
    await expect(noms).toHaveCount(1)
    await expect(noms.first()).toContainText('Zoé')
    await recherche.fill('elodie@example')
    await expect(noms).toHaveCount(1)
    await recherche.fill('zzz')
    await expect(page.locator('.alpha-vide')).toContainText('Aucun inscrit ne correspond')
    await recherche.fill('')

    // Une nouvelle inscription apparaît après « Actualiser ».
    await page.request.post('/api/contact', {
      data: { prenom: 'Nouvel', nom: 'Arrivant', email: 'nouvel@example.com', telephone: '0611223344', parcours: 'Parcours Alpha' },
    })
    await page.getByRole('button', { name: /Actualiser/ }).click()
    await expect(page.locator('.alpha-total')).toContainText('3 inscrits')

    // Lecture seule : aucune action de modification ou de suppression.
    await expect(page.getByRole('button', { name: /supprimer|modifier|éditer|archiver/i })).toHaveCount(0)
  })

  test('Sylvie ne voit que les inscrits, pas le message de contact ordinaire', async ({ page }) => {
    await connecter(page, SYLVIE)
    await page.goto('/inscrits-alpha')
    await expect(page.locator('.alpha-tableau tbody tr')).toHaveCount(2)
    expect(await page.content()).not.toContain('paul@example.com')
  })

  test('téléchargement CSV : mêmes colonnes, ordre chronologique, formule neutralisée', async ({ page }) => {
    await connecter(page, SYLVIE)
    await page.goto('/inscrits-alpha')
    await expect(page.locator('.alpha-tableau tbody tr')).toHaveCount(2)

    const [telechargement] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /CSV/ }).click(),
    ])
    expect(telechargement.suggestedFilename()).toMatch(/^inscrits-alpha-\d{4}-\d{2}-\d{2}\.csv$/)
    const chemin = await telechargement.path()
    const csv = (await import('node:fs')).readFileSync(chemin, 'utf8')
    const lignes = csv.replace(/^\ufeff/, '').split('\r\n')
    expect(lignes[0]).toBe('"Date";"Prénom";"Nom";"E-mail";"Téléphone";"Adresse";"Code postal";"Ville";"Allergies";"Message"')
    expect(lignes).toHaveLength(3)
    expect(lignes[1]).toContain('"Zoé";"Première";"zoe@example.com";"0698765432";"12 rue des Lilas, 29600 Morlaix";"29600";"Morlaix"')
    expect(lignes[2]).toContain('"Élodie";"Seconde"')
    expect(lignes[2]).toContain(`"'=HYPERLINK(""http://x"",""clic"")"`)
    expect(csv).not.toContain('paul@example.com')
    for (const interdit of ['userAgent', 'newsletter', 'language']) expect(csv).not.toContain(interdit)
  })

  test('téléchargement Excel : archive .xlsx, téléphone en texte, formule neutralisée', async ({ page }) => {
    await connecter(page, SYLVIE)
    await page.goto('/inscrits-alpha')
    await expect(page.locator('.alpha-tableau tbody tr')).toHaveCount(2)

    const [telechargement] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Excel/ }).click(),
    ])
    expect(telechargement.suggestedFilename()).toMatch(/^inscrits-alpha-\d{4}-\d{2}-\d{2}\.xlsx$/)
    const octets = (await import('node:fs')).readFileSync(await telechargement.path())
    expect(octets.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004')
    // Contenu « stocké » (non compressé) : on peut lire les cellules directement.
    const texte = octets.toString('utf8')
    expect(texte).toContain('<c r="E2" t="inlineStr" s="1"><is><t xml:space="preserve">0698765432</t></is></c>')
    expect(texte).toContain('Première')
    expect(texte).toContain('<c r="G2" t="inlineStr" s="1"><is><t xml:space="preserve">29600</t></is></c>')
    expect(texte).toMatch(/<c r="J3" t="inlineStr" s="3"><is><t xml:space="preserve">=HYPERLINK/)
    expect(texte).not.toContain('paul@example.com')
  })
})
