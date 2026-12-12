import { test, expect, type Page } from '@playwright/test'
import { resetMock } from './helpers/reset'

// Dates relatives au jour du test : le spec ne doit pas expirer avec les
// affiches réelles.
function jour(offset: number) {
  const d = new Date(Date.now() + offset * 86400000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d)
}

const DIAPORAMA = {
  id: 'test-diaporama',
  type: 'diaporama',
  props: {
    interval: 3,
    items: [
      { image: '/images/slides/noel-2026-12-13.jpg', alt: 'Affiche à venir A', link: '/agenda', fin: jour(5) },
      { image: '/images/slides/autel-perime.jpg', alt: 'Affiche périmée', link: '', fin: jour(-1) },
      { image: '/images/slides/baptemes-2027-01-10.jpg', alt: 'Affiche du jour B', link: '', fin: jour(0) },
      { image: '/images/slides/librairie-ephemere.jpg', alt: 'Affiche sans date C', link: '', fin: '' },
    ],
  },
  visibility: { desktop: true, tablet: true, mobile: true },
}

async function seed(request: any) {
  await resetMock(request)
  const res = await request.put('/api/pages/accueil', { data: { blocks: [DIAPORAMA] } })
  expect(res.ok()).toBe(true)
}

async function positionPiste(page: Page) {
  return page.locator('.dia-piste').evaluate((el: HTMLElement) => Math.round(el.scrollLeft / el.clientWidth))
}

test.describe('Diaporama d\'affiches en page d\'accueil', () => {
  test.beforeEach(async ({ request, context }) => {
    await seed(request)
    // Agenda vide : ces tests ne regardent que les affiches posées à la main
    // (l'ajout d'office depuis l'agenda est couvert plus bas).
    await context.route('**/api/church-events**', (route) => route.fulfill({ json: [] }))
  })

  test('masque l\'affiche périmée, garde celle du jour et celle sans date', async ({ page }) => {
    await page.goto('/')
    const bloc = page.locator('.block-diaporama')
    await expect(bloc).toBeVisible({ timeout: 15000 })
    await expect(bloc.locator('img.dia-image')).toHaveCount(3)
    await expect(bloc.getByAltText('Affiche périmée')).toHaveCount(0)
    await expect(bloc.getByAltText('Affiche du jour B')).toHaveCount(1)
    await expect(bloc.locator('a.dia-lien[href="/agenda"]')).toHaveCount(1)
  })

  test('admin : une affiche dépassée n\'est plus affichée, l\'encadré dit de la retirer', async ({ page }) => {
    await page.goto('/?admin=true')
    const bloc = page.locator('.block-diaporama')
    await expect(bloc).toBeVisible({ timeout: 15000 })
    await expect(bloc.locator('img.dia-image')).toHaveCount(3)
    await expect(bloc.getByAltText('Affiche périmée')).toHaveCount(0)
    await expect(page.getByTestId('diaporama-verif')).toContainText('1 affiche dépassée ou remplacée', { timeout: 15000 })
  })

  test('affiche en brouillon ou programmée : cachée aux visiteurs, montrée et étiquetée dans l\'admin', async ({ page, request }) => {
    const items = [
      ...DIAPORAMA.props.items,
      { image: '/images/slides/ecole-du-disciple-janvier.jpg', alt: 'Affiche brouillon D', link: '', brouillon: true },
      { image: '/images/slides/soiree-cieux-ouverts-2026-11-27.jpg', alt: 'Affiche programmée E', link: '', debut: jour(3) },
    ]
    const res = await request.put('/api/pages/accueil', { data: { blocks: [{ ...DIAPORAMA, props: { ...DIAPORAMA.props, items } }] } })
    expect(res.ok()).toBe(true)

    await page.goto('/')
    const bloc = page.locator('.block-diaporama')
    await expect(bloc).toBeVisible({ timeout: 15000 })
    await expect(bloc.locator('img.dia-image')).toHaveCount(3)
    await expect(bloc.getByAltText('Affiche brouillon D')).toHaveCount(0)
    await expect(bloc.getByAltText('Affiche programmée E')).toHaveCount(0)

    await page.goto('/?admin=true')
    await expect(bloc).toBeVisible({ timeout: 15000 })
    await expect(bloc.locator('img.dia-image')).toHaveCount(5)
    const badges = bloc.getByTestId('diaporama-badge-brouillon')
    await expect(badges).toHaveCount(2)
    await expect(badges.first()).toContainText('Pas encore publiée')
    await expect(badges.nth(1)).toContainText('Publiée à partir du')
  })

  test('flèches, points et pause', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('.block-diaporama')).toBeVisible({ timeout: 15000 })
    // Mouvement réduit : pas de défilement automatique, bouton « relancer ».
    await expect(page.getByRole('button', { name: 'Relancer le diaporama' })).toBeVisible()
    await page.getByRole('button', { name: 'Affiche suivante' }).click()
    await expect.poll(() => positionPiste(page)).toBe(1)
    await page.getByRole('button', { name: 'Affiche 3' }).click()
    await expect.poll(() => positionPiste(page)).toBe(2)
    await expect(page.getByRole('button', { name: 'Affiche 3' })).toHaveAttribute('aria-current', 'true')
    // Boucle : après la dernière, la première.
    await page.getByRole('button', { name: 'Affiche suivante' }).click()
    await expect.poll(() => positionPiste(page)).toBe(0)
  })

  test('mosaïque : toutes les affiches en miniatures, la montrée en évidence, un clic y saute', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/')
    const mosaique = page.getByTestId('diaporama-mosaique')
    await expect(mosaique.locator('.dia-mini')).toHaveCount(3, { timeout: 15000 })
    // Les points sont remplacés par la mosaïque.
    await expect(page.locator('.dia-point')).toHaveCount(0)
    await expect(mosaique.locator('.dia-mini').first()).toHaveClass(/dia-mini-active/)
    await mosaique.locator('.dia-mini').nth(2).click()
    await expect.poll(() => positionPiste(page)).toBe(2)
    await expect(mosaique.locator('.dia-mini').nth(2)).toHaveClass(/dia-mini-active/)
    await expect(mosaique.locator('.dia-mini').first()).not.toHaveClass(/dia-mini-active/)
    // Grand écran : à droite du diaporama, à sa hauteur.
    const cadre = await page.locator('.dia-cadre').boundingBox()
    const boite = await mosaique.boundingBox()
    expect(boite!.x).toBeGreaterThan(cadre!.x + cadre!.width - 1)
    expect(Math.abs(boite!.height - cadre!.height)).toBeLessThan(2)
    // Téléphone : en rangée sous le diaporama.
    await page.setViewportSize({ width: 390, height: 800 })
    // (mesuré une fois la mise en page refaite : le changement de taille n'est pas instantané)
    await expect.poll(async () => {
      const c = await page.locator('.dia-cadre').boundingBox()
      const m = await mosaique.boundingBox()
      return m!.y >= c!.y + c!.height - 1
    }).toBe(true)
  })

  test('défile tout seul, et s\'arrête avec le bouton pause', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.block-diaporama')).toBeVisible({ timeout: 15000 })
    await page.mouse.move(0, 0)
    await expect.poll(() => positionPiste(page), { timeout: 8000 }).toBe(1)
    await page.getByRole('button', { name: 'Mettre le diaporama en pause' }).click()
    await page.mouse.move(0, 0)
    const avant = await positionPiste(page)
    await page.waitForTimeout(4500)
    expect(await positionPiste(page)).toBe(avant)
  })

  test('téléphone : s\'arrête dès qu\'on le touche, le bouton lecture le relance', async ({ browser }) => {
    const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
    await ctx.route('**/api/church-events**', (route) => route.fulfill({ json: [] }))
    const page = await ctx.newPage()
    await page.goto('/')
    await expect(page.locator('.block-diaporama')).toBeVisible({ timeout: 15000 })
    // Toucher répété jusqu'à l'hydratation (avant, aucun écouteur n'est posé).
    await expect(async () => {
      await page.locator('.dia-piste').dispatchEvent('touchstart')
      await expect(page.getByRole('button', { name: 'Relancer le diaporama' })).toBeVisible({ timeout: 500 })
    }).toPass({ timeout: 15000 })
    const avant = await positionPiste(page)
    await page.waitForTimeout(4500)
    expect(await positionPiste(page)).toBe(avant)
    // Toucher le bouton lui-même le bascule normalement (pas d'arrêt-relance).
    await page.locator('.dia-pause').tap()
    await expect(page.getByRole('button', { name: 'Mettre le diaporama en pause' })).toBeVisible()
    await page.getByRole('button', { name: 'Mettre le diaporama en pause' }).tap()
    await expect(page.getByRole('button', { name: 'Mettre le diaporama en pause' })).toHaveCount(0)
    await ctx.close()
  })

  test('écran tactile : points de 10 px dans une zone d\'au moins 34 px', async ({ browser, request }) => {
    // Les points n'existent que sans la mosaïque (elle les remplace).
    await request.put('/api/pages/accueil', { data: { blocks: [{ ...DIAPORAMA, props: { ...DIAPORAMA.props, mosaique: false } }] } })
    const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
    await ctx.route('**/api/church-events**', (route) => route.fulfill({ json: [] }))
    const page = await ctx.newPage()
    await page.goto('/')
    const point = page.locator('.dia-point').first()
    await expect(point).toBeVisible({ timeout: 15000 })
    const boite = (await point.boundingBox())!
    expect(boite.width).toBeGreaterThanOrEqual(34)
    expect(boite.height).toBeGreaterThanOrEqual(34)
    await ctx.close()
  })

  test('sans JavaScript : affiches rendues, commandes retirées', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false })
    const page = await ctx.newPage()
    await page.goto('/')
    await expect(page.locator('.block-diaporama img.dia-image')).toHaveCount(3)
    await expect(page.locator('.dia-fleche').first()).toBeHidden()
    await expect(page.locator('.dia-commandes')).toBeHidden()
    await ctx.close()
  })

  test('aucune affiche valable : le bloc ne s\'affiche pas', async ({ page, request }) => {
    const vide = { ...DIAPORAMA, props: { ...DIAPORAMA.props, items: [{ image: '/x.jpg', alt: 'x', fin: jour(-3) }] } }
    await request.put('/api/pages/accueil', { data: { blocks: [vide, { id: 'q', type: 'quote', props: { quote: 'Repère' }, visibility: { desktop: true, tablet: true, mobile: true } }] } })
    await page.goto('/')
    await expect(page.getByText('Repère')).toBeVisible({ timeout: 15000 })
    await expect(page.locator('.block-diaporama')).toHaveCount(0)
  })
})

// ─── Alignement sur l'agenda ────────────────────────────────────────────
test.describe('Diaporama aligné sur l\'agenda', () => {
  test.use({ timezoneId: 'Europe/Paris' })

  const SOIREE_FIN = jour(2)
  const AFFICHE_SOIREE = {
    image: '/images/slides/soiree-cieux-ouverts-2026-11-27.jpg',
    alt: 'Soirée Cieux Ouverts : louange, prières. 19 h 30.',
    link: '/agenda',
    fin: SOIREE_FIN,
  }
  const fiche = (o: any) => ({ status: 'active', color: '', exceptions: [], ...o })

  async function seedAvec(request: any, items: any[], props: Record<string, any> = {}) {
    await resetMock(request)
    const bloc = { ...DIAPORAMA, props: { ...DIAPORAMA.props, ...props, items } }
    const res = await request.put('/api/pages/accueil', { data: { blocks: [bloc] } })
    expect(res.ok()).toBe(true)
  }

  test('les prochains événements à affiche s\'ajoutent d\'eux-mêmes, avec date et heure de l\'agenda', async ({ page, request }) => {
    // Réglage « réunions de chaque semaine » coupé : la réunion hebdomadaire
    // est exclue par ce réglage, pas par hasard. (Avant, elle ne l'était que
    // parce que la date de son image, noel-2026-12-13, différait de sa séance ;
    // le 12/12/2026, sa prochaine séance tombait le 13 et le test cassait.)
    await seedAvec(request, [{ image: '/images/slides/librairie-ephemere.jpg', alt: 'Librairie', fin: '' }], { agendaHebdo: false })
    await page.route('**/api/church-events**', (route) => route.fulfill({
      json: [
        fiche({ id: 40, title: 'Concert de louange 🎶', start_date: jour(3), start_time: '18:00', image_url: '/images/slides/ecole-du-disciple-janvier.jpg' }),
        // Affiche datée de la première séance (passée) : jamais celle de la
        // prochaine, donc écartée. Une date fixe (« noel-2026-12-13 ») faisait
        // échouer le test la veille de ce jour-là, quand elle tombait pile sur la séance suivante.
        fiche({ id: 41, title: 'Réunion de prières', start_date: jour(-6), start_time: '19:30', repeat_period: 'week', image_url: `/images/slides/noel-${jour(-6)}.jpg` }),
      ],
    }))
    await page.goto('/')
    const bloc = page.locator('.block-diaporama')
    await expect(bloc.locator('.dia-slide')).toHaveCount(2, { timeout: 15000 })
    // Hebdomadaire exclue ; l'événement ponctuel arrive avant l'affiche sans date.
    const legende = bloc.locator('.dia-slide').first().locator('.dia-legende')
    await expect(legende).toContainText('Concert de louange')
    await expect(legende).toContainText('18 h')
    await expect(bloc.locator('.dia-slide').first().locator('a.dia-lien')).toHaveAttribute('href', '/agenda')
  })

  test('téléphone : le texte sous l\'affiche n\'est jamais coupé (titre long, date · heure · rythme)', async ({ page, request }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await seedAvec(request, [{ image: '/images/slides/librairie-ephemere.jpg', alt: 'Librairie éphémère', fin: '' }])
    await page.route('**/api/church-events**', (route) => route.fulfill({
      json: [fiche({ id: 50, title: 'Grande soirée de louange, de prière et d\'adoration avec toute l\'équipe 🎶', start_date: jour(-6), start_time: '18:00', repeat_period: 'week', image_url: '/images/slides/ecole-du-disciple-janvier.jpg' })],
    }))
    await page.goto('/')
    const legende = page.locator('.dia-slide').first().locator('.dia-legende')
    await expect(legende).toContainText('Grande soirée de louange')
    await expect(legende).toContainText('chaque')
    const coupe = await page.locator('.dia-legende, .dia-legende-titre, .dia-legende-detail').evaluateAll(
      els => els.some((e: HTMLElement) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1),
    )
    expect(coupe).toBe(false)
    // Les diapositives ont la même hauteur de texte : le cadre ne saute pas.
    const hauteurs = await page.locator('.dia-legende').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().height)))
    expect(new Set(hauteurs).size).toBe(1)
  })

  test('admin : alerte quand l\'heure de l\'affiche ne correspond plus à l\'agenda', async ({ page, request }) => {
    await seedAvec(request, [AFFICHE_SOIREE])
    await page.route('**/api/church-events**', (route) => route.fulfill({
      json: [fiche({ id: 23, title: 'Soirée Cieux Ouverts ❤️‍🔥', start_date: SOIREE_FIN, start_time: '20:00', image_url: '' })],
    }))
    await page.goto('/?admin=true')
    const verif = page.getByTestId('diaporama-verif')
    await expect(verif).toContainText('1 point à vérifier', { timeout: 15000 })
    await expect(verif).toContainText("l'affiche dit 19 h 30, l'agenda dit 20 h")
    await expect(page.locator('.dia-badge-alerte')).toBeVisible()
  })

  test('admin : tout est aligné, et rien n\'est montré aux visiteurs', async ({ page, request }) => {
    await seedAvec(request, [AFFICHE_SOIREE])
    await page.route('**/api/church-events**', (route) => route.fulfill({
      json: [fiche({ id: 23, title: 'Soirée Cieux Ouverts ❤️‍🔥', start_date: SOIREE_FIN, start_time: '19:30', image_url: '' })],
    }))
    await page.goto('/?admin=true')
    await expect(page.getByTestId('diaporama-verif')).toContainText('Diaporama aligné sur l\'agenda', { timeout: 15000 })
    await page.goto('/')
    await expect(page.locator('.block-diaporama')).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId('diaporama-verif')).toHaveCount(0)
  })

  test('agenda injoignable : le diaporama reste, l\'admin est prévenu', async ({ page, request }) => {
    await seedAvec(request, [AFFICHE_SOIREE])
    await page.route('**/api/church-events**', (route) => route.fulfill({ status: 503, body: 'down' }))
    await page.goto('/?admin=true')
    await expect(page.getByTestId('diaporama-verif')).toContainText('Agenda injoignable', { timeout: 15000 })
    await expect(page.locator('.dia-slide')).toHaveCount(1)
  })
})
