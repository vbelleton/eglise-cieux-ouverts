import { test, expect } from '@playwright/test'

// Abonnement au flux iCal de l'agenda (utils/agendaIcs.js, server/routes/agenda.ics.ts).
test.describe('Agenda — abonnement au calendrier', () => {
  test('la page Agenda propose l\'abonnement webcal et Google Agenda, même sans JavaScript', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false })
    const page = await ctx.newPage()
    await page.goto('/agenda')
    const webcal = page.getByTestId('abonnement-webcal')
    await expect(webcal).toHaveText(/Suivre avec Apple, Outlook/)
    await expect(webcal).toHaveAttribute('href', /^webcal:\/\/[^/]+\/agenda\.ics$/)
    await expect(page.getByTestId('abonnement-google')).toHaveAttribute('href', /^https:\/\/calendar\.google\.com\/calendar\/render\?cid=webcal%3A%2F%2F.+%2Fagenda\.ics$/)
    await expect(page.getByTestId('abonnement-agenda')).toContainText('Suivre tout l\'agenda de l\'église')
    await expect(page.getByTestId('abonnement-google')).toHaveText(/Suivre avec Google Agenda/)
    await ctx.close()
  })

  test('/agenda.ics : calendrier ou 503, jamais un calendrier vide sur erreur', async ({ request }) => {
    // Le flux lit le Worker eglise-app réel : selon le réseau du runner, il
    // répond ou non. Les deux cas doivent être propres.
    const res = await request.get('/agenda.ics')
    expect(res.headers()['access-control-allow-origin']).toBe('*')
    if (res.status() === 503) {
      expect(res.headers()['cache-control']).toBe('no-store')
      expect(await res.text()).not.toContain('BEGIN:VCALENDAR')
      return
    }
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toBe('text/calendar; charset=utf-8')
    expect(res.headers()['cache-control']).toBe('public, max-age=3600')
    const corps = await res.text()
    expect(corps.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(corps).toContain('TZID:Europe/Paris')
  })
})
