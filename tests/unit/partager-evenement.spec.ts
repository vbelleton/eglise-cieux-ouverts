import { test, expect } from '@playwright/test'
import { texteEvenement, fichierIcs, texteBrut, nomFichierIcs } from '../../utils/partagerEvenement.js'

test.beforeAll(() => { process.env.TZ = 'Europe/Paris' })

const evt = {
  id: 7, titre: 'Soirée, louange; café', date: new Date('2026-12-18T00:00:00'), dateFin: null,
  heure: '19:30', fin: '21:00', lieu: '12 rue X, Morlaix',
  description: '<p>Venez <b>nombreux</b> &amp; amis</p><p>Ligne 2</p>', lien: 'https://exemple.fr',
}

test('texteBrut retire les balises et garde les retours à la ligne', () => {
  expect(texteBrut(evt.description)).toBe('Venez nombreux & amis\nLigne 2')
})

test('texte à copier : titre, date, heure, lieu, description', () => {
  const t = texteEvenement(evt, { rythme: 'Chaque vendredi' })
  expect(t).toContain('Soirée, louange; café')
  expect(t).toContain('📅 Vendredi 18 décembre 2026')
  expect(t).toContain('🕙 19:30 – 21:00')
  expect(t).toContain('📍 12 rue X, Morlaix')
  expect(t).toContain('Venez nombreux & amis')
  expect(t).toContain('🔁 Chaque vendredi')
})

test('.ics : heures de Paris, échappements, lignes ≤ 75 octets, une séance par date', () => {
  const dates = [{ date: evt.date, heure: '19:30', evt }, { date: new Date('2026-12-25T00:00:00'), heure: '20:00', evt }]
  const ics = fichierIcs(evt, dates, { maintenant: new Date('2026-12-06T10:00:00Z') })
  expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  expect(ics).toContain('DTSTART;TZID=Europe/Paris:20261218T193000')
  expect(ics).toContain('DTEND;TZID=Europe/Paris:20261218T210000')
  expect(ics).toContain('DTSTART;TZID=Europe/Paris:20261225T200000')
  expect(ics).toContain('DTEND;TZID=Europe/Paris:20261225T210000') // pas d'heure de fin : 1 h
  expect(ics).toContain('SUMMARY:Soirée\\, louange\; café')
  for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
})

test('.ics : sans heure, événement sur la journée', () => {
  const ics = fichierIcs({ ...evt, heure: null, fin: null })
  expect(ics).toContain('DTSTART;VALUE=DATE:20261218')
  expect(ics).toContain('DTEND;VALUE=DATE:20261219')
})

test('nom de fichier sans accents', () => {
  expect(nomFichierIcs('Soirée Cieux Ouverts !')).toBe('soiree-cieux-ouverts.ics')
})

test('texte de la semaine : jour après jour, par heure, jours vides omis', async () => {
  const { texteSemaine } = await import('../../utils/partagerEvenement.js')
  const j = (d: string, events: any[] = []) => ({ date: new Date(d + 'T00:00:00'), events })
  const t = texteSemaine([
    j('2030-03-11'), j('2030-03-12', [{ titre: 'Prière', heure: '20:00', lieu: 'Salle' }, { titre: 'Petit-déj', heure: '08:00', fin: '09:00' }]),
    j('2030-03-13'), j('2030-03-14'), j('2030-03-15', [{ titre: 'Soirée', heure: '19:30' }]), j('2030-03-16'), j('2030-03-17'),
  ])
  expect(t).toContain('du 11 mars au 17 mars')
  expect(t.indexOf('08:00 – 09:00 · Petit-déj')).toBeLessThan(t.indexOf('20:00 · Prière — Salle'))
  expect(t).toContain('Vendredi 15 mars')
  expect(t).not.toContain('Mercredi')
  expect(texteSemaine([j('2030-03-11')])).toBe('')
})
