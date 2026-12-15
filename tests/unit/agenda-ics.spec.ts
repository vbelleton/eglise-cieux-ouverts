import { test, expect } from '@playwright/test'
import { genererIcs, regleIcs, plier, echapper, liensAbonnement, parisVersUtc } from '../../utils/agendaIcs.js'

// Flux /agenda.ics (server/routes/agenda.ics.ts). Le résultat ne doit pas
// dépendre du fuseau du serveur (UTC chez Cloudflare) : on le vérifie en
// Europe/Paris, fuseau où les décalages d'un jour apparaissent.
let tzAvant: string | undefined
test.beforeAll(() => { tzAvant = process.env.TZ; process.env.TZ = 'Europe/Paris' })
test.afterAll(() => { if (tzAvant === undefined) delete process.env.TZ; else process.env.TZ = tzAvant })

const NOW = new Date('2026-12-15T11:00:00Z')
function ev(over: Record<string, any>) {
  return { id: 1, title: 'Test', start_date: '2026-12-20', start_time: '10:00', end_time: '12:00', end_date: null, repeat_period: null, status: 'active', location: '2 rue Jean Monnet, 29600 Morlaix', source: 'cieuxouverts.bzh', exceptions: [], ...over }
}
const deplier = (ics: string) => ics.replace(/\r\n /g, '')
const blocs = (ics: string) => deplier(ics).split('BEGIN:VEVENT').slice(1).map(b => b.split('END:VEVENT')[0])

test.describe('utils/agendaIcs — flux iCal', () => {
  test('enveloppe : CRLF, VTIMEZONE Europe/Paris, lignes ≤ 75 octets', () => {
    const ics = genererIcs([ev({ description: 'x'.repeat(300) + ' é'.repeat(60) })], { now: NOW })
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Paris')
    expect(ics.replace(/\r\n/g, '').includes('\n')).toBe(false)
    for (const l of ics.split('\r\n')) expect(Buffer.byteLength(l, 'utf8')).toBeLessThanOrEqual(75)
  })

  test('événement ponctuel : UID stable, horaires Europe/Paris, lieu, lien vers l\'agenda, URL', () => {
    const [b] = blocs(genererIcs([ev({ id: 31, title: 'Noël; fête, joie', link: 'https://exemple.fr/noel' })], { now: NOW }))
    expect(b).toContain('UID:evenement-31@cieuxouverts.bzh')
    expect(b).toContain('DTSTAMP:20261215T110000Z')
    expect(b).toContain('DTSTART;TZID=Europe/Paris:20261220T100000')
    expect(b).toContain('DTEND;TZID=Europe/Paris:20261220T120000')
    expect(b).toContain('SUMMARY:Noël\\; fête\\, joie')
    expect(b).toContain('LOCATION:2 rue Jean Monnet\\, 29600 Morlaix')
    expect(b).toContain('https://www.cieuxouverts.bzh/agenda')
    expect(b).toContain('URL:https://exemple.fr/noel')
    expect(b).toContain('STATUS:CONFIRMED')
  })

  test('sans heure de fin : 2 h ; sans heure du tout : journée entière', () => {
    const [a, b] = blocs(genererIcs([ev({ id: 1, end_time: null }), ev({ id: 2, start_time: null, end_time: null })], { now: NOW }))
    expect(a).toContain('DTEND;TZID=Europe/Paris:20261220T120000')
    expect(b).toContain('DTSTART;VALUE=DATE:20261220')
    expect(b).toContain('DTEND;VALUE=DATE:20261221')
  })

  test('séries : RRULE hebdomadaire, toutes les N semaines, nᵉ jour du mois', () => {
    expect(regleIcs(ev({ start_date: '2025-02-05', repeat_period: 'weekly:0' }))).toEqual({ premier: '2025-02-09', regle: 'FREQ=WEEKLY;BYDAY=SU;WKST=MO' })
    expect(regleIcs(ev({ start_date: '2026-12-17', repeat_period: 'nweeks:4:4' }))).toEqual({ premier: '2026-12-17', regle: 'FREQ=WEEKLY;INTERVAL=4;BYDAY=TH;WKST=MO' })
    expect(regleIcs(ev({ start_date: '2026-11-12', repeat_period: 'biweek' }))?.regle).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=TH;WKST=MO')
    expect(regleIcs(ev({ start_date: '2026-01-30', repeat_period: 'monthly_weekday:-1:5' }))).toEqual({ premier: '2026-01-30', regle: 'FREQ=MONTHLY;BYDAY=-1FR' })
    expect(regleIcs(ev({ start_date: '2026-01-13', repeat_period: 'monthly_weekday:2:1' }))?.premier).toBe('2026-02-09')
    expect(regleIcs(ev({ start_date: '2026-01-10', repeat_period: 'month' }))?.regle).toBe('FREQ=MONTHLY;BYMONTHDAY=10')
    // Pas d'équivalent exact : occurrences individuelles.
    expect(regleIcs(ev({ start_date: '2026-01-31', repeat_period: 'month' }))).toBeNull()
    expect(regleIcs(ev({ repeat_period: 'weekly:1|monthly_weekday:1:0' }))).toBeNull()
  })

  test('série : annulations en EXDATE, fin de série en UNTIL (UTC), déplacement en RECURRENCE-ID', () => {
    const ics = genererIcs([ev({
      id: 3, start_date: '2026-11-04', start_time: '19:30', end_time: '21:00', end_date: '2027-03-24', repeat_period: 'week',
      exceptions: [
        { exception_date: '2026-12-23', type: 'cancelled' },
        { exception_date: '2026-12-30', type: 'moved', new_date: '2026-12-29' },
      ],
    })], { now: NOW })
    const [maitre, deplace] = blocs(ics)
    expect(maitre).toContain('RRULE:FREQ=WEEKLY;BYDAY=WE;WKST=MO;UNTIL=20270324T225959Z')
    expect(maitre).toContain('EXDATE;TZID=Europe/Paris:20261223T193000')
    expect(deplace).toContain('UID:evenement-3@cieuxouverts.bzh')
    expect(deplace).toContain('RECURRENCE-ID;TZID=Europe/Paris:20261230T193000')
    expect(deplace).toContain('DTSTART;TZID=Europe/Paris:20261229T193000')
  })

  test('UNTIL en heure d\'été', () => {
    expect(parisVersUtc(new Date(Date.UTC(2026, 6, 1, 23, 59))).toISOString()).toBe('2026-07-01T21:59:00.000Z')
    expect(parisVersUtc(new Date(Date.UTC(2026, 0, 1, 23, 59))).toISOString()).toBe('2026-01-01T22:59:00.000Z')
  })

  test('série sans équivalent RRULE : occurrences individuelles, UID par date', () => {
    const ics = genererIcs([ev({ id: 7, start_date: '2026-10-31', repeat_period: 'month', exceptions: [{ exception_date: '2027-01-31', type: 'cancelled' }] })], { now: NOW })
    const b = blocs(ics)
    expect(b.length).toBeGreaterThanOrEqual(11)
    expect(ics).toContain('UID:evenement-7-20261130@cieuxouverts.bzh')
    expect(ics).toContain('DTSTART;TZID=Europe/Paris:20270228T100000')
    expect(ics).not.toContain('20270131T100000')
    expect(ics).not.toContain('RRULE:FREQ=MONTHLY')
  })

  test('filtrage : terminé depuis plus de 30 jours, agenda Bras Ouverts exclus ; annulé en STATUS:CANCELLED', () => {
    const ics = genererIcs([
      ev({ id: 1, start_date: '2026-10-01' }),
      ev({ id: 2, start_date: '2026-12-01' }),
      ev({ id: 3, source: 'bras-ouverts' }),
      ev({ id: 4, source: 'cieux-et-bras-ouverts' }),
      ev({ id: 5, status: 'cancelled' }),
      ev({ id: 6, start_date: '2025-01-01', end_date: '2026-06-18', repeat_period: 'weekly:3' }),
    ], { now: NOW })
    const uids = [...deplier(ics).matchAll(/UID:evenement-(\d+)@/g)].map(m => m[1])
    expect(uids).toEqual(['2', '4', '5'])
    expect(blocs(ics)[2]).toContain('STATUS:CANCELLED')
  })

  test('échappement et pliage', () => {
    expect(echapper('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne')
    const plie = plier('SUMMARY:' + '🙌'.repeat(40))
    for (const l of plie.split('\r\n')) expect(Buffer.byteLength(l, 'utf8')).toBeLessThanOrEqual(75)
    expect(plie.replace(/\r\n /g, '')).toBe('SUMMARY:' + '🙌'.repeat(40))
  })

  test('liens d\'abonnement', () => {
    expect(liensAbonnement('https://www.cieuxouverts.bzh/')).toEqual({
      https: 'https://www.cieuxouverts.bzh/agenda.ics',
      webcal: 'webcal://www.cieuxouverts.bzh/agenda.ics',
      google: 'https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Fwww.cieuxouverts.bzh%2Fagenda.ics',
    })
  })
})
