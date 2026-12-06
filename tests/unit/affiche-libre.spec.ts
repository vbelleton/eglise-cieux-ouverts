import { test, expect } from '@playwright/test'
import { zonesLibres, urlAfficheLibre, imageSansAffiche, modelePourImage, reglagesAffiche, textesAfficheSeance, zoneLibreValide } from '../../utils/posterTemplates.js'

// Affiche libre : zones placées sur n'importe quelle image, rangées dans le
// fragment de son adresse (jamais envoyé au serveur, aucun appel en plus).

const IMAGE = 'https://www.cieuxouverts.bzh/api/media/uploads/123_reveillon.jpg'
const ZONES = [
  { c: 'heure', x: 0.1, y: 0.8, w: 0.2, h: 0.06, p: 'lexend', k: '#104770', a: 'c', f: 'auto' },
  { c: 'date', x: 0.1, y: 0.7, w: 0.5, h: 0.05 },
]

test('les zones font l\'aller-retour par l\'adresse, sans toucher au chemin de l\'image', () => {
  const url = urlAfficheLibre(IMAGE, ZONES, { rythme: 'Chaque vendredi', jours: '0,1' })
  expect(url.startsWith(`${IMAGE}#affiche=`)).toBe(true)
  expect(imageSansAffiche(url)).toBe(IMAGE)
  // Le chemin demandé au serveur est inchangé : même fichier, même cache.
  expect(new URL(url).pathname + new URL(url).search).toBe('/api/media/uploads/123_reveillon.jpg')
  const z = zonesLibres(url)!
  expect(z).toHaveLength(2)
  expect(z[0]).toMatchObject({ c: 'heure', p: 'lexend', k: '#104770', a: 'c', f: 'auto' })
  expect(z[1]).toMatchObject({ c: 'date', p: 'dm', k: '#ffffff', a: 'g' })
  expect(reglagesAffiche(url)).toEqual({ rythme: 'Chaque vendredi', jours: [0, 1] })
  // Ré-encoder une image déjà réglée remplace ses zones, sans empiler les fragments.
  expect(urlAfficheLibre(url, [ZONES[1]]).split('#')).toHaveLength(2)
})

test('l\'heure de la fiche s\'écrit sur l\'affiche : 19 h et non 18 h 30', () => {
  const url = urlAfficheLibre(IMAGE, ZONES)
  const m = modelePourImage(url)!
  expect(m.libre).toBe(true)
  expect(m.fond).toBe(IMAGE)
  const a = textesAfficheSeance(url, { date: '2026-12-31', heure: '19:00', titre: 'Réveillon du Nouvel An 🥂' })!
  expect(a.textes).toEqual({ heure: '19H', date: 'Jeudi 31 décembre' })
})

test('valeurs bornées, zones inconnues ou fragments abîmés ignorés', () => {
  expect(zoneLibreValide({ c: 'inconnue', x: 0, y: 0, w: 1, h: 1 })).toBeNull()
  const z = zoneLibreValide({ c: 'titre', x: 5, y: -3, w: 9, h: 9, k: 'red', f: 'javascript:' })!
  expect(z.x).toBeLessThanOrEqual(0.98)
  expect(z.y).toBe(0)
  expect(z.x + z.w).toBeLessThanOrEqual(1.0001)
  expect(z.k).toBe('#ffffff')
  expect(z).not.toHaveProperty('f')
  expect(zonesLibres(`${IMAGE}#affiche=%%%`)).toBeNull()
  expect(modelePourImage(`${IMAGE}#autre=1`)).toBeNull()
  expect(urlAfficheLibre(IMAGE, [])).toBe(IMAGE)
  // Les modèles codés restent reconnus.
  expect(modelePourImage('/affiches/modeles/evenement.jpg?r=x')?.id).toBe('evenement')
})

test('texte accentué dans le rythme et zones avec majuscules', () => {
  const url = urlAfficheLibre('/api/media/uploads/a.png', [{ c: 'rythme', x: 0, y: 0, w: 0.5, h: 0.1, m: 'maj' }], { rythme: 'Chaque 1er mercredi à l\'église' })
  expect(reglagesAffiche(url).rythme).toBe('Chaque 1er mercredi à l\'église')
  expect(zonesLibres(url)![0].m).toBe('maj')
})

test('inclinaison : angle en degrés gardé dans l\'adresse, borné, absent quand le texte est droit', () => {
  const url = urlAfficheLibre(IMAGE, [{ c: 'heure', x: 0.1, y: 0.1, w: 0.2, h: 0.05, r: -12.4 }, { c: 'date', x: 0.1, y: 0.3, w: 0.2, h: 0.05, r: 0 }])
  const z = zonesLibres(url)!
  expect(z[0].r).toBe(-12)
  expect(z[1]).not.toHaveProperty('r')
  expect(zoneLibreValide({ c: 'heure', r: 400 })!.r).toBe(180)
  expect(zoneLibreValide({ c: 'heure', r: 'n\'importe quoi' })).not.toHaveProperty('r')
})
