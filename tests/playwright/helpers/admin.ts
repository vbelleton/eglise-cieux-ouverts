import { expect, type Page, type Locator } from '@playwright/test'

/**
 * Navigue sur une page avec ?admin=true et attend la toolbar admin
 */
export async function loginAsAdmin(page: Page, route = '/'): Promise<void> {
  await page.goto(`${route}?admin=true`)
  await page.waitForSelector('.admin-toolbar', { timeout: 4000 })
}

/**
 * Vérifie la présence et la visibilité du badge "Mode édition"
 */
export async function expectAdminBadge(page: Page): Promise<void> {
  const badge = page.locator('.admin-badge')
  await badge.waitFor({ state: 'visible', timeout: 2000 })
  await badge.getByText('Mode édition').isVisible()
}

/**
 * Clique un outil de la barre d'admin (Messages, Demandes, Tâches…). Quand la
 * fenêtre ne laisse pas la place à tous les outils (1280 px de test, statut ou
 * compteurs affichés), la barre les replie dans le menu ☰ (PR 41) : on l'ouvre
 * d'abord. Le repli peut survenir à tout moment (statut qui change), d'où le
 * réessai.
 */
export async function cliquerOutil(page: Page, outil: string | Locator): Promise<void> {
  const bouton = typeof outil === 'string' ? page.locator('.admin-btn-secondary', { hasText: outil }).first() : outil
  const plus = page.locator('.admin-btn-plus')
  await expect(async () => {
    if (!(await bouton.isVisible()) && (await plus.isVisible())) await plus.click()
    await bouton.click({ timeout: 1500 })
  }).toPass({ timeout: 15000 })
}
