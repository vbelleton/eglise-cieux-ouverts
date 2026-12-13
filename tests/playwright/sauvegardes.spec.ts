import { test, expect } from '@playwright/test'
import { loginAsAdmin, cliquerOutil } from './helpers/admin'

// Écran 🛟 Sauvegardes : en test, Firestore factice et coffre en mémoire
// (server/utils/sauvegarde-sources.ts). Le moteur est couvert par tests/unit/sauvegarde.spec.ts.
test('🛟 Sauvegardes : sauvegarder maintenant puis télécharger', async ({ page }) => {
  await loginAsAdmin(page)
  await cliquerOutil(page, page.locator('button[title="Sauvegardes du contenu du site"]'))
  const fenetre = page.getByRole('dialog', { name: '🛟 Sauvegardes' })
  await expect(fenetre).toContainText('chaque dimanche')

  await fenetre.getByRole('button', { name: 'Sauvegarder maintenant' }).click()
  await expect(fenetre).toContainText('Sauvegarde terminée : 5 documents.', { timeout: 15000 })
  const ligne = fenetre.locator('.sauvegardes-liste li').first()
  await expect(ligne).toContainText('5 documents')

  const telechargement = page.waitForEvent('download')
  await ligne.getByRole('button', { name: /Télécharger/ }).click()
  const fichier = await telechargement
  expect(fichier.suggestedFilename()).toMatch(/^sauvegarde-site-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/)
})

test('les sauvegardes sont réservées aux administrateurs', async ({ request }) => {
  expect((await request.get('/api/sauvegardes')).status()).toBe(401)
  expect((await request.post('/api/sauvegardes')).status()).toBe(401)
  expect((await request.get('/api/sauvegardes/2026-12-13T03-00-00')).status()).toBe(401)
})
