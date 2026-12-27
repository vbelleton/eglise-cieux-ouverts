import { test, expect } from '@playwright/test'

// Recherche cachée des prédications sur /messages?recherche : vidéos
// factices en PW_TEST (server/utils/youtube-mock.js), aucun appel à YouTube.
//
// Trois vidéos de plus, ajoutées ici seulement (le mock du serveur reste à 4
// pour la salle VR, dont les tests cliquent à des positions fixes), au format
// réel des titres de la chaîne : prédicateur (avec une faute de frappe à
// regrouper), série en deux parties, couple de prédicateurs, thèmes, livres.
const VIDEOS_EN_PLUS = [
  { id: 'aaaaaaaaaa5', titre: 'Qu’est-ce que l’amour (partie 2) - Pst. Paul Durand - 14/07/24', description: '1 Corinthiens 13:4-7. L’amour est patient, l’amour est plein de bonté.', date: '2024-07-14T10:00:00Z', vignette: '/favicon-192.png' },
  { id: 'aaaaaaaaaa6', titre: "Qu'est-ce que l'amour (partie 1) - Pst. Paul Durant - 07/07/24", description: 'Jean 3:16. Dieu a tant aimé le monde.', date: '2024-07-07T10:00:00Z', vignette: '/favicon-192.png' },
  { id: 'aaaaaaaaaa7', titre: 'La prière du matin - Pst. Paul & Anne Durand - 23/06/24', description: 'Matthieu 6:9-13. Prier chaque jour.', date: '2024-06-23T10:00:00Z', vignette: '/favicon-192.png' },
]

test.describe('Recherche cachée des prédications', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/predications', async (route) => {
      const reponse = await route.fetch()
      if (!reponse.ok()) return route.fulfill({ response: reponse })
      const liste = await reponse.json()
      await route.fulfill({ response: reponse, json: { ...liste, videos: [...liste.videos, ...VIDEOS_EN_PLUS] } })
    })
  })
  // Un appel encore en cours quand le test se termine (2ᵉ lecture lancée
  // pendant la redirection de /predications) ne doit pas le faire échouer.
  test.afterEach(async ({ page }) => {
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  })

  test('absente de /messages sans le paramètre, non indexée avec', async ({ page }) => {
    await page.goto('/messages')
    await expect(page.locator('.rp')).toHaveCount(0)
    await expect(page.locator('a[href*="recherche"]')).toHaveCount(0)

    await page.goto('/messages?recherche')
    await expect(page.locator('.rp')).toBeVisible()
    await expect(page.locator('meta[name="robots"]').last()).toHaveAttribute('content', /noindex/)
    // Le contenu habituel de la page reste en dessous.
    await expect(page.locator('.page-renderer')).toBeVisible()
  })

  test('/predications redirige vers la recherche', async ({ page }) => {
    await page.goto('/predications')
    await expect(page).toHaveURL(/\/messages\?recherche/)
    await expect(page.locator('.rp-carte')).toHaveCount(7)
  })

  test('recherche, surlignage, filtre par année, lecture et adresse partageable', async ({ page }) => {
    await page.goto('/messages?recherche')
    const cartes = page.locator('.rp-carte')
    await expect(cartes).toHaveCount(7)

    await page.getByRole('searchbox').fill('pasteur martin')
    await expect(cartes).toHaveCount(2)
    // Le prédicateur est affiché sous le titre (sans « Pasteur »), surligné.
    await expect(cartes.first().locator('.rp-carte-orateur mark')).toHaveText('Martin')
    await expect(page).toHaveURL(/recherche.*q=pasteur(\+|%20)martin/)

    await page.getByLabel('Année').selectOption('2025')
    await expect(cartes).toHaveCount(1)
    await expect(cartes.first()).toContainText('Marcher par')
    await expect(page).toHaveURL(/annee=2025/)

    await cartes.first().getByRole('button').click()
    const dialogue = page.locator('dialog.rp-dialogue')
    await expect(dialogue).toBeVisible()
    await expect(dialogue.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/aaaaaaaaaa4/)
    await page.keyboard.press('Escape')
    await expect(dialogue).toBeHidden()

    await cartes.first().getByRole('button').click()
    await dialogue.getByRole('button', { name: 'Fermer' }).click()
    await expect(dialogue).toBeHidden()

    await page.getByRole('searchbox').fill('zzzz')
    await expect(cartes).toHaveCount(0)
    await page.getByRole('button', { name: 'Effacer la recherche' }).last().click()
    await expect(cartes).toHaveCount(7)
  })

  test('une recherche reprise depuis l\'adresse', async ({ page }) => {
    await page.goto('/messages?recherche&q=prodigue')
    await expect(page.locator('.rp-carte')).toHaveCount(1)
    await expect(page.getByRole('searchbox')).toHaveValue('prodigue')
  })

  test('erreur : message clair et « Réessayer »', async ({ page }) => {
    let appels = 0
    await page.route('**/api/predications', (route) => {
      appels++
      return appels === 1
        ? route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ message: 'YouTube 403' }) })
        : route.fallback()
    })
    await page.goto('/messages?recherche')
    await expect(page.getByRole('alert')).toContainText("n'ont pas pu être chargées")
    await expect(page.getByRole('alert')).toContainText('YouTube 403')
    await page.getByRole('button', { name: 'Réessayer' }).click()
    await expect(page.locator('.rp-carte')).toHaveCount(7)
  })
  test('sans JavaScript : lien vers la chaîne au lieu d\'un chargement sans fin', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false })
    const page = await ctx.newPage()
    await page.goto('/messages?recherche')
    await expect(page.getByRole('link', { name: 'Voir les vidéos sur YouTube' })).toBeVisible()
    await expect(page.getByText('Chargement des vidéos…')).toBeHidden()
    await expect(page.getByRole('searchbox')).toBeHidden()
    await ctx.close()
  })
  test('paroles : nombre de fois, moments dépliables, lecture au bon moment', async ({ page }) => {
    await page.goto('/messages?recherche&q=pardon')
    const cartes = page.locator('.rp-carte')
    // « Louange du dimanche » n'a « pardon » que dans ses paroles.
    await expect(cartes).toHaveCount(2)
    const louange = cartes.filter({ hasText: 'Louange du dimanche' })
    const compteur = louange.getByRole('button', { name: /Dit 2 fois/ })
    await expect(compteur).toHaveAttribute('aria-expanded', 'false')
    await compteur.click()
    await expect(compteur).toHaveAttribute('aria-expanded', 'true')
    const moments = louange.locator('.rp-moment')
    await expect(moments).toHaveCount(2)
    await expect(moments.nth(1)).toContainText('12:34')
    await expect(moments.nth(1).locator('mark')).toHaveText('pardon')

    await moments.nth(1).click()
    const dialogue = page.locator('dialog.rp-dialogue')
    await expect(dialogue.locator('iframe')).toHaveAttribute('src', /embed\/aaaaaaaaaa3\?.*start=754/)
    await expect(dialogue).toContainText('à partir de 12:34')
  })

  test('« foi » ne compte pas « fois », et la version périmée est ignorée', async ({ page }) => {
    await page.goto('/messages?recherche&q=foi')
    const carte = page.locator('.rp-carte').filter({ hasText: 'La foi qui déplace' })
    await expect(carte.getByRole('button', { name: /Dit 3 fois/ })).toBeVisible()
    await expect(page.locator('.rp-carte').filter({ hasText: 'Louange du dimanche' })).toHaveCount(0)
  })

  test('filtres cumulés : prédicateur + thème + livre, puces retirables, adresse', async ({ page }) => {
    await page.goto('/messages?recherche')
    const cartes = page.locator('.rp-carte')
    await expect(cartes).toHaveCount(7)

    // « Paul Durant » (faute de frappe) est regroupé avec « Paul Durand ».
    const orateur = page.getByLabel('Prédicateur')
    await expect(orateur.locator('option', { hasText: 'Paul Durand (3)' })).toHaveCount(1)
    await expect(orateur.locator('option', { hasText: 'Durant' })).toHaveCount(0)
    await orateur.selectOption({ label: 'Paul Durand (3)' })
    await expect(cartes).toHaveCount(3)

    await page.getByRole('button', { name: /^Amour/ }).click()
    await expect(cartes).toHaveCount(2)
    // Série en deux parties : ordre de la série et badge.
    await expect(cartes.first()).toContainText('Série « Qu’est-ce que l’amour » · 2/2')

    await page.getByLabel('Livre de la Bible').selectOption({ label: 'Jean (1)' })
    await expect(cartes).toHaveCount(1)
    await expect(cartes.first()).toContainText("Qu'est-ce que l'amour (partie 1)")
    await expect(page.locator('.rp-statut')).toContainText('1 vidéo sur 7 correspond à tous vos critères')
    await expect(page).toHaveURL(/orateur=paul(\+|%20)durand/)
    await expect(page).toHaveURL(/themes=amour/)
    await expect(page).toHaveURL(/livre=JHN/)

    // Une recherche sans résultat propose de retirer un critère.
    await page.getByRole('searchbox').fill('patient')
    await expect(cartes).toHaveCount(0)
    await page.getByRole('button', { name: /Sans Livre : Jean → 1 vidéo/ }).click()
    await expect(cartes).toHaveCount(1)
    await expect(cartes.first()).toContainText('(partie 2)')

    // Puces : retirer un critère, puis tout effacer.
    await page.getByRole('button', { name: 'Retirer « patient »' }).click()
    await expect(cartes).toHaveCount(2)
    await page.getByRole('button', { name: 'Tout effacer' }).click()
    await expect(cartes).toHaveCount(7)
    await expect(page).not.toHaveURL(/orateur=/)
  })

  test('filtres repris de l\'adresse ; « toute la série » depuis une vidéo', async ({ page }) => {
    await page.goto('/messages?recherche&orateur=paul%20durand&annee=2024&themes=priere')
    const cartes = page.locator('.rp-carte')
    await expect(cartes).toHaveCount(1)
    await expect(cartes.first()).toContainText('La prière du matin')
    await expect(cartes.first()).toContainText('Paul Durand et Anne Durand')

    await page.goto('/messages?recherche&q=patient')
    await cartes.first().getByRole('button').first().click()
    const dialogue = page.locator('dialog.rp-dialogue')
    await dialogue.getByRole('button', { name: /Toute la série « Qu’est-ce que l’amour » \(2 vidéos\)/ }).click()
    await expect(dialogue).toBeHidden()
    await expect(cartes).toHaveCount(2)
    // Ordre de la série : partie 1 d'abord.
    await expect(cartes.first()).toContainText('(partie 1)')
    await expect(page.getByRole('searchbox')).toHaveValue('')
  })

  test('téléphone : filtres repliés derrière un bouton', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/messages?recherche')
    const bouton = page.getByRole('button', { name: 'Filtres' })
    await expect(page.getByLabel('Prédicateur')).toBeHidden()
    await bouton.click()
    await expect(page.getByLabel('Prédicateur')).toBeVisible()
    await page.getByLabel('Prédicateur').selectOption({ label: 'Paul Durand (3)' })
    await expect(bouton).toContainText('1')
  })
})
