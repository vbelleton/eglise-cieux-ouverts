import { test, expect } from '@playwright/test'
import { resetMock } from './helpers/reset'

test.use({ timezoneId: 'Europe/Paris', permissions: ['clipboard-read', 'clipboard-write'] })

const EVENEMENTS = [
  { id: 1, title: 'Soirée Cieux Ouverts', start_date: '2030-03-15', start_time: '19:30', end_time: '21:30', location: 'Salle Cieux Ouverts, Morlaix', description: 'Louange et prière.\nVenez nombreux !', status: 'active', exceptions: [] },
]

test.beforeEach(async ({ request }) => { await resetMock(request) })

async function ouvrir(page: import('@playwright/test').Page) {
  await page.clock.setFixedTime(new Date('2030-03-12T10:00:00+01:00'))
  await page.route('**/api/church-events*', (route) => route.fulfill({ json: EVENEMENTS }))
  await page.goto('/agenda')
  await expect(async () => {
    await page.getByRole('button', { name: 'Cartes', exact: true }).click()
    await expect(page.locator('.events-list .event-card').first()).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 20000 })
  await page.locator('.events-list .event-card').first().click()
  await expect(page.getByTestId('copier-evenement')).toBeVisible()
}

test('« Copier » met un texte lisible dans le presse-papiers', async ({ page }) => {
  await ouvrir(page)
  await page.getByTestId('copier-evenement').click()
  await expect(page.getByRole('status').filter({ hasText: 'Copié' })).toBeVisible()
  const texte = await page.evaluate(() => navigator.clipboard.readText())
  expect(texte).toContain('Soirée Cieux Ouverts')
  expect(texte).toContain('Vendredi 15 mars 2030')
  expect(texte).toContain('19:30 – 21:30')
  expect(texte).toContain('Salle Cieux Ouverts, Morlaix')
  expect(texte).toContain('Venez nombreux !')
})

test('« Ajouter à mon agenda » télécharge un fichier .ics', async ({ page }) => {
  await ouvrir(page)
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('ajouter-agenda').click()])
  expect(dl.suggestedFilename()).toBe('soiree-cieux-ouverts.ics')
  const contenu = (await (await import('node:fs/promises')).readFile(await dl.path()!, 'utf8'))
  expect(contenu).toContain('DTSTART;TZID=Europe/Paris:20300315T193000')
  expect(contenu).toContain('SUMMARY:Soirée Cieux Ouverts')
})

test('vue Semaine : « Copier la semaine » copie les événements de la semaine affichée', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2030-03-12T10:00:00+01:00'))
  await page.route('**/api/church-events*', (route) => route.fulfill({ json: EVENEMENTS }))
  await page.goto('/agenda')
  await expect(async () => {
    await page.getByRole('button', { name: 'Semaine', exact: true }).click()
    await expect(page.getByTestId('copier-semaine')).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 20000 })
  await page.getByTestId('copier-semaine').click()
  await expect(page.getByRole('status').filter({ hasText: 'Semaine copiée' })).toBeVisible()
  const texte = await page.evaluate(() => navigator.clipboard.readText())
  expect(texte).toContain('Vendredi 15 mars')
  expect(texte).toContain('19:30 – 21:30 · Soirée Cieux Ouverts — Salle Cieux Ouverts, Morlaix')
})
