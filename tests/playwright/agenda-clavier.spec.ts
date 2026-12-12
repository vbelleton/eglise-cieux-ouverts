import { test, expect } from '@playwright/test'
import { resetMock } from './helpers/reset'

// Agenda au clavier : les événements s'ouvraient seulement à la souris (pastilles
// du calendrier en <span>, cartes et lignes en <div> cliquables), et la fenêtre
// d'un jour n'était ni annoncée ni refermable avec Échap.

test.use({ timezoneId: 'Europe/Paris' })

const EVENEMENTS = [
  { id: 1, title: 'Célébration', start_date: '2030-03-17', start_time: '10:00', status: 'active', color: '', exceptions: [] },
  { id: 2, title: 'Baptêmes', start_date: '2030-03-17', start_time: '15:00', status: 'active', color: '#0284c7', exceptions: [] },
]

test.beforeEach(async ({ request, page }) => {
  await resetMock(request)
  await page.clock.setFixedTime(new Date('2030-03-12T10:00:00+01:00'))
  await page.route('**/api/church-events*', (route) => route.fulfill({ json: EVENEMENTS }))
})

test('vue mois : une pastille d\'événement s\'ouvre avec Entrée', async ({ page }) => {
  await page.goto('/agenda')
  const pastille = page.getByRole('button', { name: /Célébration/ }).first()
  await pastille.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Célébration' })).toBeVisible()
})

test('vues cartes, prochain et ordre du jour : le titre est un bouton', async ({ page }) => {
  await page.goto('/agenda')
  for (const vue of ['Cartes', 'Prochain', 'Ordre du jour']) {
    const choix = page.getByRole('button', { name: vue, exact: true })
    await choix.click()
    await expect(choix).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Baptêmes', exact: true }).first().focus()
    await page.keyboard.press('Enter')
    const fenetre = page.getByRole('dialog', { name: 'Baptêmes' })
    await expect(fenetre).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(fenetre).toBeHidden()
  }
})

test('couleur claire : titre et pastille foncés pour rester lisibles', async ({ page }) => {
  await page.goto('/agenda')
  await expect(page.locator('.event-pill', { hasText: 'Baptêmes' })).toHaveCSS('background-color', 'rgb(2, 121, 183)')
})

test('fenêtre d\'un jour : annoncée, focus sur Fermer, Échap la referme', async ({ page }) => {
  // Largeur tablette : les pastilles deviennent des points, toucher le jour ouvre sa fenêtre.
  await page.setViewportSize({ width: 700, height: 900 })
  await page.goto('/agenda')
  await page.locator('.day-cell.has-events').first().click()
  const fenetre = page.getByRole('dialog', { name: /mars/ })
  await expect(fenetre).toBeVisible()
  await expect(fenetre.getByRole('button', { name: 'Fermer' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(fenetre).toBeHidden()
})

test('fermer la fenêtre d\'un événement rend le focus au bouton qui l\'a ouverte', async ({ page }) => {
  await page.goto('/agenda')
  await page.getByRole('button', { name: 'Cartes', exact: true }).click()
  const titre = page.getByRole('button', { name: 'Baptêmes', exact: true })
  await titre.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Baptêmes' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(titre).toBeFocused()
  await expect(page.locator('body')).not.toHaveClass(/modal-open/)
})
