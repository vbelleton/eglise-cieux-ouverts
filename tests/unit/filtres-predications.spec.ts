import { test, expect } from '@playwright/test'
import {
  decouperTitre, lireNoms, preparerVideos, correspond, options, filtresDepuisQuery, nombreFiltres, themesDe, FILTRES_VIDES,
} from '../../utils/filtresPredications.js'

// Titres repris de la vraie chaîne (déc. 2026), avec leurs irrégularités.
const v = (id: string, titre: string, date: string, description = '') => ({ id, titre, description, date: `${date}T10:00:00Z`, vignette: '' })
const videos = [
  v('a1', 'Qu’est-ce que l’amour (partie 1) - Pst. Nathanaël Brandao - 03/08/2025', '2025-08-03', '1 Corinthiens 13:4-7'),
  v('a2', "Qu'est-ce que l'amour (partie 3) - Nathanaël Brandao - 17/08/2025", '2025-08-17'),
  v('a3', 'Qu’est-ce que l’amour (partie 2) - Pst. Nathanaël Brandao - 10/08/2025', '2025-08-10', 'Jean 3:16'),
  v('b1', 'Le caractère qui protège l\'unité - Pst. Nathanël Brandao - 23/11/2025', '2025-11-23', 'Éphésiens 4:1-6'),
  v('b2', 'Ne crois pas tout ce que tu penses - Pst. Nathanaël Brando - 17/05/2026', '2026-05-17'),
  v('c1', 'Des clés pour des cieux ouverts - Pasteurs Ermano et Angela Giuliotti - 25/10/2026', '2026-10-25', 'Genèse 28:12-22. La prière ouvre les cieux, prier sans cesse.'),
  v('c2', 'Les implications de la Résurrection - Pst. Nathanaël Brandao-27/04/25', '2025-04-27'),
  v('d1', 'Vision de l\'église - Faire découvrir Dieu - Pst. Nathanaël Brandao - 02/02/25', '2025-02-02'),
  v('d2', 'Vision de l\'église - La puissance de l\'Evangile - Pst. Nathanaël Brandao - 09/02/25', '2025-02-09'),
  v('e1', 'Nos vœux pour 2024 (Nathanaël & Elysa Brandao)', '2024-01-08'),
  v('e2', 'Reconnaître le Roi - Préparer nos coeurs pour le retour de Jésus - 26/04/2026', '2026-04-26'),
  v('e3', 'Dieu dans mes activités - Jérome & Peiyan Froger - 02/11/2025', '2025-11-02'),
  v('e4', '10 buts du travail - Jérôme & Peiyan Froger - 19/01/25', '2025-01-19'),
]

test.describe('Lecture des titres', () => {
  test('sépare le titre, le prédicateur et la date', () => {
    expect(decouperTitre(videos[0].titre)).toEqual({ titreCourt: 'Qu’est-ce que l’amour (partie 1)', noms: ['Nathanaël Brandao'] })
    // Date collée au nom, sans espace.
    expect(decouperTitre(videos[6].titre).noms).toEqual(['Nathanaël Brandao'])
    // Nom entre parenthèses.
    expect(decouperTitre(videos[9].titre)).toEqual({ titreCourt: 'Nos vœux pour 2024', noms: ['Nathanaël Brandao', 'Elysa Brandao'] })
  })

  test('un sous-titre n\'est pas pris pour un nom', () => {
    expect(decouperTitre(videos[10].titre)).toEqual({ titreCourt: 'Reconnaître le Roi - Préparer nos coeurs pour le retour de Jésus', noms: [] })
    expect(lireNoms('Fête de l\'Été')).toBeNull()
    expect(lireNoms('Pâques 2024')).toBeNull()
    expect(lireNoms('Marie')).toBeNull() // un seul mot sans « Pst. »
    expect(lireNoms('Pasteur Martin')).toEqual(['Martin'])
  })

  test('les couples donnent deux prédicateurs, avec le nom de famille', () => {
    expect(lireNoms('Pasteurs Ermano et Angela Giuliotti')).toEqual(['Ermano Giuliotti', 'Angela Giuliotti'])
    expect(lireNoms('Pst. Jean-Claude et Marie-Claire Buis')).toEqual(['Jean-Claude Buis', 'Marie-Claire Buis'])
  })
})

test.describe('Préparation des vidéos', () => {
  const p = preparerVideos(videos)
  const par = (id: string) => p.find((x) => x.video.id === id)!

  test('les fautes de frappe sur un nom sont regroupées', () => {
    expect(par('b1').orateurs).toEqual([{ cle: 'nathanael brandao', nom: 'Nathanaël Brandao' }])
    expect(par('b2').orateurs[0].cle).toBe('nathanael brandao')
    // « Jérome » / « Jérôme » : la graphie accentuée est retenue.
    expect(par('e3').orateurs[0].nom).toBe('Jérôme Froger')
    expect(par('e4').orateurs[0].cle).toBe(par('e3').orateurs[0].cle)
  })

  test('séries : parties numérotées et titres à sous-titre, épisodes dans l\'ordre des dates', () => {
    expect(par('a1').serie).toMatchObject({ nom: 'Qu’est-ce que l’amour', episode: 1, total: 3 })
    expect(par('a3').serie?.episode).toBe(2)
    expect(par('a2').serie?.episode).toBe(3)
    expect(par('d2').serie).toMatchObject({ nom: 'Vision de l\'église', episode: 2, total: 2 })
    // Une seule vidéo : pas de série.
    expect(par('c2').serie).toBeNull()
  })

  test('livres de la Bible et thèmes', () => {
    expect(par('a1').livres).toEqual(['1CO'])
    expect(par('c1').livres).toEqual(['GEN'])
    expect(par('a1').themes).toContain('amour')
    expect(par('c1').themes).toContain('priere') // deux fois dans la description
    expect(themesDe('Titre', 'Une seule prière.')).not.toContain('priere')
    // Le nom de l'église n'est pas le thème « Église ».
    expect(themesDe('Culte', 'Église Cieux Ouverts. Église Cieux Ouverts.')).not.toContain('eglise')
  })
})

test.describe('Filtres cumulés', () => {
  const p = preparerVideos(videos)
  const ids = (f: any) => p.filter((x) => correspond(x, { ...FILTRES_VIDES, ...f })).map((x) => x.video.id)

  test('chaque filtre ajouté réduit la liste', () => {
    expect(ids({ orateur: 'nathanael brandao' })).toHaveLength(9)
    expect(ids({ orateur: 'nathanael brandao', annee: '2025' })).toEqual(['a1', 'a2', 'a3', 'b1', 'c2', 'd1', 'd2'])
    expect(ids({ orateur: 'nathanael brandao', annee: '2025', themes: ['amour'] })).toEqual(['a1', 'a2', 'a3'])
    expect(ids({ orateur: 'nathanael brandao', annee: '2025', themes: ['amour'], livre: 'JHN' })).toEqual(['a3'])
  })

  test('plusieurs thèmes : il faut les avoir tous', () => {
    expect(ids({ themes: ['amour', 'priere'] })).toEqual([])
  })

  test('compteurs : ce qu\'il resterait en choisissant chaque option', () => {
    const o = options(p, { ...FILTRES_VIDES, annee: '2025' })
    expect(o.orateurs.find((x) => x.id === 'nathanael brandao')?.nombre).toBe(7)
    // Le compteur des années ignore l'année choisie (sinon on ne pourrait
    // pas en changer).
    expect(o.annees.find((x) => x.id === '2026')?.nombre).toBe(3)
    // Option sans vidéo avec les autres filtres : présente, à 0.
    expect(o.orateurs.find((x) => x.id === 'ermano giuliotti')?.nombre).toBe(0)
  })

  test('filtres lus dans l\'adresse, valeurs inconnues ignorées', () => {
    const f = filtresDepuisQuery({ annee: '2025', orateur: 'nathanael brandao', livre: 'jhn', themes: 'amour,inconnu', serie: 'x' })
    expect(f).toEqual({ annee: '2025', orateur: 'nathanael brandao', livre: 'JHN', serie: 'x', themes: ['amour'] })
    expect(nombreFiltres(f)).toBe(5)
    expect(filtresDepuisQuery({ annee: 'abc' }).annee).toBe('')
  })
})
