import { test, expect } from '@playwright/test'
import { resetMock } from './helpers/reset'
import { loginAsAdmin, cliquerOutil } from './helpers/admin'

// Affiches automatiques (utils/posterTemplates.js) : une fiche dont l'image
// est le fond d'un modèle a une affiche par séance, avec la date et l'heure
// de chaque occurrence écrites dans le navigateur.

test.use({ timezoneId: 'Europe/Paris' })

const FOND = '/affiches/modeles/soiree-cieux-ouverts.jpg'
const SOIREE = {
  id: 23, title: 'Soirée Cieux Ouverts ❤️‍🔥', start_date: '2026-01-30', start_time: '19:30', end_time: '22:00',
  repeat_period: 'monthly_weekday:-1:5', status: 'active', color: '', image_url: '', exceptions: [],
}

// Empreinte de la zone date/heure (bas gauche) d'une image : deux séances
// différentes doivent donner deux empreintes différentes.
async function empreinte(page, src: string) {
  return page.evaluate(async (s) => {
    const i = new Image(); i.src = s; await i.decode()
    const c = document.createElement('canvas'); c.width = 160; c.height = 90
    const x = c.getContext('2d')!
    x.drawImage(i, 0, 0, 160, 90)
    const d = x.getImageData(0, 68, 80, 22).data
    let t = 0
    for (let k = 0; k < d.length; k += 4) t += d[k] * (k % 97) + d[k + 2]
    return t
  }, src)
}

test.beforeEach(async ({ request }) => {
  await resetMock(request)
})

test('admin : « Affiche automatique » met le fond du modèle comme image de la fiche', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00+01:00'))
  let envoye: any = null
  await page.route('**/api/church-events**', async (route) => {
    const req = route.request()
    if (req.method() === 'PUT') { envoye = req.postDataJSON(); return route.fulfill({ json: { ok: true } }) }
    return route.fulfill({ json: [SOIREE] })
  })
  await loginAsAdmin(page)
  await cliquerOutil(page, page.locator('button[title="Gérer les événements"]'))
  await page.locator('.event-row', { hasText: 'Soirée Cieux Ouverts' }).click()
  await page.getByTestId('event-affiche-auto').click()
  await expect(page.getByTestId('affiche-auto-modele')).toHaveValue('soiree-cieux-ouverts')
  // Aperçu : affiche générée (blob:), jamais le fond seul.
  await expect(page.getByTestId('affiche-auto-panneau').locator('img')).toHaveAttribute('src', /^blob:/)
  await page.getByTestId('affiche-auto-utiliser').click()
  await expect(page.locator('.event-image-controls input[type=url]')).toHaveValue(FOND)
  await expect(page.getByTestId('affiche-auto-active')).toBeVisible()

  await page.getByRole('button', { name: /Enregistrer/ }).click()
  await expect.poll(() => envoye).not.toBeNull()
  expect(envoye.image_url).toBe(FOND)
})

test('admin : rythme modifié et jours annoncés sont portés par l\'adresse de l\'image', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00+01:00'))
  let envoye: any = null
  await page.route('**/api/church-events**', async (route) => {
    const req = route.request()
    if (req.method() === 'PUT') { envoye = req.postDataJSON(); return route.fulfill({ json: { ok: true } }) }
    return route.fulfill({ json: [SOIREE] })
  })
  await loginAsAdmin(page)
  await cliquerOutil(page, page.locator('button[title="Gérer les événements"]'))
  await page.locator('.event-row', { hasText: 'Soirée Cieux Ouverts' }).click()
  await page.getByTestId('event-affiche-auto').click()
  await page.getByTestId('affiche-auto-rythme').fill('Chaque vendredi')
  await page.getByTestId('affiche-auto-jours').selectOption('0,1')
  await page.getByTestId('affiche-auto-utiliser').click()
  await expect(page.locator('.event-image-controls input[type=url]')).toHaveValue(`${FOND}?r=Chaque+vendredi&j=0,1`)
  await page.getByRole('button', { name: /Enregistrer/ }).click()
  await expect.poll(() => envoye).not.toBeNull()
  expect(envoye.image_url).toBe(`${FOND}?r=Chaque+vendredi&j=0,1`)
})

test('agenda : chaque séance a sa propre affiche, jamais le fond seul', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00+01:00'))
  await page.route('**/api/church-events*', (route) => route.fulfill({ json: [{ ...SOIREE, image_url: FOND }] }))
  await page.goto('/agenda')
  await page.getByRole('button', { name: 'Cartes', exact: true }).click()
  const img = page.locator('.event-card', { hasText: 'Soirée Cieux Ouverts' }).locator('img').first()
  await expect(img).toHaveAttribute('src', /^blob:/)
  await expect(page.locator(`img[src$="${FOND}"]`)).toHaveCount(0)
  expect(await empreinte(page, (await img.getAttribute('src'))!)).toBeGreaterThan(0)
})

test('l\'affiche suit la fiche : changer l\'heure change le texte écrit', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00+01:00'))
  await page.route('**/api/church-events**', (route) => route.fulfill({ json: [{ ...SOIREE, image_url: FOND }] }))
  await loginAsAdmin(page)
  await cliquerOutil(page, page.locator('button[title="Gérer les événements"]'))
  await page.locator('.event-row', { hasText: 'Soirée Cieux Ouverts' }).click()
  const apercu = page.locator('.event-image-section img').first()
  await expect(apercu).toHaveAttribute('src', /^blob:/)
  const avant = await apercu.getAttribute('src')
  const empreinteAvant = await empreinte(page, avant!)
  await page.locator('input[type=time]').first().fill('20:00')
  await expect(apercu).not.toHaveAttribute('src', avant!)
  await expect(apercu).toHaveAttribute('src', /^blob:/)
  expect(await empreinte(page, (await apercu.getAttribute('src'))!)).not.toBe(empreinteAvant)
})

// Affiche libre : n'importe quelle image, zones placées dans l'admin,
// rangées dans le fragment de l'adresse (aucun appel serveur en plus).
const IMAGE_LIBRE = '/images/activites-celebration.jpg'
const REVEILLON = {
  id: 38, title: 'Réveillon du Nouvel An 🥂', start_date: '2026-12-31', start_time: '19:00',
  repeat_period: null, status: 'active', color: '', image_url: IMAGE_LIBRE, exceptions: [],
}

test('admin : zones placées à la main sur une image téléversée, rangées dans son adresse', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T10:00:00+01:00'))
  let envoye: any = null
  await page.route('**/api/church-events**', async (route) => {
    const req = route.request()
    if (req.method() === 'PUT') { envoye = req.postDataJSON(); return route.fulfill({ json: { ok: true } }) }
    return route.fulfill({ json: [REVEILLON] })
  })
  await loginAsAdmin(page)
  await cliquerOutil(page, page.locator('button[title="Gérer les événements"]'))
  await page.locator('.event-row', { hasText: 'Réveillon' }).click()
  await page.getByTestId('event-affiche-auto').click()
  // Pas de modèle pour ce titre et une image téléversée : « Mon image » d'office.
  await expect(page.getByTestId('affiche-auto-modele')).toHaveValue('libre')
  await expect(page.getByTestId('affiche-auto-utiliser')).toBeDisabled()
  await page.getByTestId('affiche-zone-ajout-heure').click()
  const zone = page.getByTestId('affiche-zone-heure')
  await expect(zone).toBeVisible()
  // Glisser la zone vers le bas à droite.
  const avant = (await zone.boundingBox())!
  await page.mouse.move(avant.x + avant.width / 2, avant.y + avant.height / 2)
  await page.mouse.down()
  await page.mouse.move(avant.x + avant.width / 2 + 80, avant.y + avant.height / 2 + 60, { steps: 5 })
  await page.mouse.up()
  const apres = (await zone.boundingBox())!
  expect(apres.x).toBeGreaterThan(avant.x + 40)
  expect(apres.y).toBeGreaterThan(avant.y + 30)
  await page.getByTestId('affiche-zone-masque').selectOption('auto')
  // Incliner : la poignée ⟳ tirée à droite du centre penche le texte de 90°…
  const centre = (await zone.boundingBox())!
  const poignee = (await page.getByTestId('affiche-zone-rotation-heure').boundingBox())!
  await page.mouse.move(poignee.x + poignee.width / 2, poignee.y + poignee.height / 2)
  await page.mouse.down()
  await page.mouse.move(centre.x + centre.width / 2 + 150, centre.y + centre.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByTestId('affiche-zone-angle')).toHaveValue('90')
  // … et le champ en degrés règle un angle précis.
  await page.getByTestId('affiche-zone-angle').fill('-12')
  await expect(zone).toHaveAttribute('style', /rotate\(-12deg\)/)

  await page.getByTestId('affiche-auto-utiliser').click()
  const champ = page.locator('.event-image-controls input[type=url]')
  await expect(champ).toHaveValue(new RegExp(`^${IMAGE_LIBRE}#affiche=`))
  await expect(page.getByTestId('affiche-auto-active')).toBeVisible()
  await expect(page.locator('.event-image-section img').first()).toHaveAttribute('src', /^blob:/)

  await page.getByRole('button', { name: /Enregistrer/ }).click()
  await expect.poll(() => envoye).not.toBeNull()
  expect(envoye.image_url).toMatch(new RegExp(`^${IMAGE_LIBRE}#affiche=`))
  const { zonesLibres } = await import('../../utils/posterTemplates.js')
  expect(zonesLibres(envoye.image_url)![0].r).toBe(-12)
})

test('agenda : l\'affiche libre écrit l\'heure de la fiche, sans demander les zones au serveur', async ({ browser }) => {
  const { urlAfficheLibre } = await import('../../utils/posterTemplates.js')
  const url = urlAfficheLibre(IMAGE_LIBRE, [{ c: 'heure', x: 0.05, y: 0.8, w: 0.3, h: 0.08, f: '#000000', k: '#ffffff' }])
  const empreintes: number[] = []
  for (const heure of ['19:00', '18:30']) {
    const ctx = await browser.newContext({ timezoneId: 'Europe/Paris' })
    const page = await ctx.newPage()
    await page.clock.setFixedTime(new Date('2026-12-06T10:00:00+01:00'))
    const demandes: string[] = []
    page.on('request', (r) => { if (r.url().includes('activites-celebration')) demandes.push(r.url()) })
    await page.route('**/api/church-events*', (route) => route.fulfill({ json: [{ ...REVEILLON, start_time: heure, image_url: url }] }))
    await page.goto('/agenda')
    await page.getByRole('button', { name: 'Cartes', exact: true }).click()
    const img = page.locator('.event-card', { hasText: 'Réveillon' }).locator('img').first()
    await expect(img).toHaveAttribute('src', /^blob:/)
    empreintes.push(await empreinte(page, (await img.getAttribute('src'))!))
    // Le fragment reste dans le navigateur : aucune requête ne porte les zones.
    expect(demandes.length).toBeGreaterThan(0)
    expect(demandes.every(d => !d.includes('affiche='))).toBe(true)
    await ctx.close()
  }
  expect(empreintes[0]).not.toBe(empreintes[1])
})
