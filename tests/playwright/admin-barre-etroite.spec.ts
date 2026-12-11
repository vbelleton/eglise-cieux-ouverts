import { test, expect } from '@playwright/test'
import { loginAsAdmin } from './helpers/admin'
import { resetMock } from './helpers/reset'

/**
 * Admin sur ordinateur dans une fenêtre étroite (≈ 800-1300 px). Avant : la
 * barre d'outils ne repliait ses outils que sous 768 px ; au-dessus, Config,
 * Événements, Salle VR, Tâches et Quitter sortaient de l'écran à droite, sans
 * défilement ni menu pour les atteindre.
 */
test.describe('Barre admin dans une fenêtre étroite', () => {
  test.beforeEach(async ({ request }) => {
    await resetMock(request)
  })

  for (const largeur of [800, 1000]) {
    test(`à ${largeur} px tous les outils restent accessibles`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 })
      await loginAsAdmin(page)
      const barre = page.locator('.admin-toolbar')
      await expect(page.locator('.admin-btn-save')).toBeVisible()
      await expect(barre).toHaveClass(/admin-toolbar-repliee/)
      const { sw, cw } = await barre.evaluate((t) => ({ sw: t.scrollWidth, cw: t.clientWidth }))
      expect(sw).toBeLessThanOrEqual(cw)

      // Le libellé « Sauvegarder » reste en toutes lettres sur ordinateur.
      await expect(page.locator('.admin-btn-save')).toHaveText('Sauvegarder')

      await page.locator('.admin-btn-plus').click()
      for (const libelle of ['Config', 'Événements', 'Salle VR', 'Tâches', 'Quitter']) {
        const bouton = page.locator('.admin-toolbar-plus .admin-btn', { hasText: libelle })
        await expect(bouton).toBeVisible()
        const box = await bouton.boundingBox()
        expect(box && box.x + box.width).toBeLessThanOrEqual(largeur)
      }
    })
  }

  test('fenêtre large : barre dépliée, pas de ☰, repli puis dépli au redimensionnement', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 })
    await loginAsAdmin(page)
    const barre = page.locator('.admin-toolbar')
    await expect(page.locator('.admin-btn-save')).toBeVisible()
    await expect(barre).not.toHaveClass(/admin-toolbar-repliee/)
    await expect(page.locator('.admin-btn-plus')).toHaveCount(0)
    await expect(page.locator('.admin-toolbar-plus .admin-btn', { hasText: 'Quitter' })).toBeVisible()

    await page.setViewportSize({ width: 850, height: 900 })
    await expect(barre).toHaveClass(/admin-toolbar-repliee/)
    await page.setViewportSize({ width: 1600, height: 900 })
    await expect(barre).not.toHaveClass(/admin-toolbar-repliee/)
    await expect(page.locator('.admin-btn-plus')).toHaveCount(0)
  })
})
