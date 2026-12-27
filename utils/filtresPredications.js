// Filtres cumulables de la recherche des prédications (/messages?recherche).
//
// YouTube ne donne que le titre, la description et la date de chaque vidéo :
// prédicateur, série, livres de la Bible et thèmes en sont déduits ici. Les
// titres de la chaîne suivent presque tous la forme
// « Titre - Pst. Prénom Nom - JJ/MM/AAAA » ; ceux qui s'en écartent restent
// trouvables par la recherche, simplement sans prédicateur ou sans série.
//
// Tous les filtres s'additionnent : une vidéo doit remplir CHAQUE critère
// choisi (y compris chaque thème coché) pour rester dans la liste.

import { normaliser } from './rechercheVideos.js'
import { trouverPassages, LIVRES_BIBLE } from './livresBible.js'

// ── Prédicateur et titre court ───────────────────────────────────────────

const DATE_FIN = /\s*[-–—]?\s*\d{1,2}[./]\d{1,2}[./]\d{2,4}\s*$/
const SEPARATEUR = /\s+[-–—]\s+/
const PREFIXE = /^(?:pst|pasteure?s?|past)\.?\s+/i

// « Pst. Nathanaël & Elysa Brandao » → ['Nathanaël Brandao', 'Elysa Brandao'] ;
// null si le morceau ne ressemble pas à des noms de personnes.
export function lireNoms(morceau) {
  const brut = String(morceau || '').trim()
  const avecPrefixe = PREFIXE.test(brut)
  const reste = brut.replace(PREFIXE, '').trim()
  if (!reste || /[\d?!:«»"]/.test(reste)) return null
  const mots = reste.split(/\s+/).filter((m) => !['&', 'et'].includes(m.toLowerCase()))
  if (mots.length < 1 || mots.length > 7) return null
  if (!mots.every((m) => /^\p{Lu}/u.test(m))) return null
  if (!avecPrefixe && mots.length < 2) return null
  const parties = reste.split(/\s+(?:&|et)\s+/i).map((p) => p.trim()).filter(Boolean)
  const derniere = parties[parties.length - 1].split(/\s+/)
  const nomFamille = derniere.length >= 2 ? derniere[derniere.length - 1] : ''
  return parties.map((p) => (p.split(/\s+/).length === 1 && nomFamille && p !== nomFamille ? `${p} ${nomFamille}` : p))
}

/** { titreCourt, noms } : le titre sans le prédicateur ni la date. */
export function decouperTitre(titre) {
  let reste = String(titre || '').trim().replace(DATE_FIN, '').trim()
  let noms = null
  // « Nos vœux pour 2024 (Nathanaël & Elysa Brandao) »
  const parenthese = reste.match(/\s*\(([^()]+)\)\s*$/)
  if (parenthese && (noms = lireNoms(parenthese[1]))) {
    reste = reste.slice(0, parenthese.index).trim()
  } else {
    const morceaux = reste.split(SEPARATEUR)
    if (morceaux.length >= 2 && (noms = lireNoms(morceaux[morceaux.length - 1]))) {
      reste = morceaux.slice(0, -1).join(' - ')
    }
  }
  return { titreCourt: reste || String(titre || ''), noms: noms || [] }
}

function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cour = [i]
    for (let j = 1; j <= b.length; j++) {
      cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prec = cour
  }
  return prec[b.length]
}

const accents = (s) => (s.normalize("NFD").match(/[\u0300-\u036f]/g) || []).length

// Un même prédicateur écrit de plusieurs façons (« Nathanaël », « Nathanël »,
// « Brando ») ne doit compter qu'une fois : les noms à une ou deux lettres
// près d'un nom plus fréquent lui sont rattachés.
function regrouperNoms(occurrences) {
  const parCle = new Map()
  for (const nom of occurrences) {
    const cle = normaliser(nom)
    const e = parCle.get(cle) || { cle, nombre: 0, graphies: new Map() }
    e.nombre++
    e.graphies.set(nom, (e.graphies.get(nom) || 0) + 1)
    parCle.set(cle, e)
  }
  const tries = [...parCle.values()].sort((a, b) => b.nombre - a.nombre || a.cle.localeCompare(b.cle))
  const canon = new Map() // clé lue → clé retenue
  const retenus = []
  for (const e of tries) {
    const proche = e.cle.length >= 8 && retenus.find((r) => r.cle.split(' ').length === e.cle.split(' ').length && distance(r.cle, e.cle) <= 2)
    if (proche) {
      proche.nombre += e.nombre
      for (const [g, n] of e.graphies) proche.graphies.set(g, (proche.graphies.get(g) || 0) + n)
      canon.set(e.cle, proche.cle)
    } else {
      retenus.push(e)
      canon.set(e.cle, e.cle)
    }
  }
  const nomAffiche = new Map()
  for (const r of retenus) {
    const [meilleur] = [...r.graphies].sort((a, b) => b[1] - a[1] || accents(b[0]) - accents(a[0]))
    nomAffiche.set(r.cle, meilleur[0])
  }
  return { canon, nomAffiche }
}

// ── Séries ───────────────────────────────────────────────────────────────

const MARQUES_EPISODE = [
  /\s*\(?\s*(?:partie|part\.?|[ée]pisode)\s*\d+\s*\)?/gi,
  /\s*\(?\s*\d+\s*(?:e|ere|ère|eme|ème|nde?)\s+partie\s*\)?/gi,
  /\s*\(\s*\d+\s*\)/g,
  /\s*\(\s*suite\s*\)/gi,
  /\s+\d+\s*\/\s*\d+\s*$/g,
]

export function baseDeSerie(titreCourt) {
  const premier = String(titreCourt || '').split(SEPARATEUR)[0]
  let base = premier
  for (const m of MARQUES_EPISODE) base = base.replace(m, '')
  base = base.trim()
  const indice = base !== premier.trim() || String(titreCourt || '').split(SEPARATEUR).length > 1
  return { base, cle: normaliser(base), indice }
}

// ── Thèmes ───────────────────────────────────────────────────────────────
// Mots entiers (forme sans accents ni majuscules). Un thème est retenu s'il
// est dans le titre, ou au moins deux fois dans la description (qui cite
// souvent un mot en passant).

export const THEMES = [
  { id: 'amour', nom: 'Amour', mots: ['amour', 'aimer', 'aimez', 'aime', 'aimes', 'aimons'] },
  { id: 'foi', nom: 'Foi et confiance', mots: ['foi', 'croire', 'confiance', 'confier', 'appuie toi'] },
  { id: 'priere', nom: 'Prière', mots: ['priere', 'prieres', 'prier', 'priez', 'prions', 'intercession'] },
  { id: 'esprit', nom: 'Saint-Esprit', mots: ['esprit', 'saint esprit', 'langues', 'prophetique', 'onction'] },
  { id: 'eglise', nom: 'Église', mots: ['eglise', 'eglises', 'communaute', 'unite', 'ministere'] },
  { id: 'famille', nom: 'Famille et couple', mots: ['famille', 'familles', 'couple', 'mariage', 'mere', 'femme', 'femmes', 'enfants'] },
  { id: 'reveil', nom: 'Réveil', mots: ['reveil', 'reveils'] },
  { id: 'jesus', nom: 'Suivre Jésus', mots: ['disciple', 'disciples', 'suis moi', 'suivre jesus', 'rencontrer jesus', 'qui est jesus', 'appel'] },
  { id: 'esperance', nom: 'Espérance et joie', mots: ['esperance', 'espoir', 'encouragement', 'joie'] },
  { id: 'liberation', nom: 'Libération et guérison', mots: ['liens', 'malediction', 'maledictions', 'forteresse', 'forteresses', 'prison', 'delivrance', 'guerison', 'guerir', 'liberte', 'brise'] },
  { id: 'combat', nom: 'Combat spirituel', mots: ['satan', 'diable', 'ennemi', 'piege', 'cuirasse', 'combat'] },
  { id: 'retour', nom: 'Retour de Jésus', mots: ['retour de jesus', 'temps de la fin', 'derniers temps', 'eternite', 'son retour'] },
  { id: 'repentance', nom: 'Repentance et pardon', mots: ['repentance', 'pardon', 'pardonner', 'grace'] },
  { id: 'transformation', nom: 'Croissance et transformation', mots: ['transformation', 'transformations', 'transforme', 'croissance', 'fruit', 'caractere'] },
  { id: 'argent', nom: 'Argent et travail', mots: ['argent', 'travail', 'succes', 'richesse', 'finances'] },
  { id: 'fetes', nom: 'Noël et Pâques', mots: ['noel', 'paques', 'resurrection'] },
  { id: 'temps', nom: 'Le temps', mots: ['temps', 'lentement', 'patience'] },
]

function compter(texte, forme) {
  const cible = ` ${forme} `
  let n = 0
  let i = texte.indexOf(cible)
  while (i !== -1) { n++; i = texte.indexOf(cible, i + cible.length - 1) }
  return n
}

export function themesDe(titre, description) {
  const t = ` ${normaliser(titre)} `
  // « Église Cieux Ouverts » est le nom de l'église, pas un thème.
  const d = ` ${normaliser(description).replace(/eglise cieux ouverts/g, ' ')} `
  return THEMES.filter((th) => th.mots.some((m) => compter(t, m) > 0) || th.mots.reduce((n, m) => n + compter(d, m), 0) >= 2).map((th) => th.id)
}

// ── Préparation de la liste ──────────────────────────────────────────────

const NOM_LIVRE = Object.fromEntries(LIVRES_BIBLE.map((l) => [l.code, l.nom]))

/**
 * Ajoute à chaque vidéo ce que les filtres utilisent :
 * { video, titreCourt, orateurs: [{ cle, nom }], serie: { cle, nom, episode, total } | null,
 *   livres: [code], themes: [id], annee }
 */
export function preparerVideos(videos) {
  const decoupes = (videos || []).map((v) => ({ video: v, ...decouperTitre(v.titre) }))
  const { canon, nomAffiche } = regrouperNoms(decoupes.flatMap((d) => d.noms))

  const series = new Map()
  for (const d of decoupes) {
    d.serieBrute = baseDeSerie(d.titreCourt)
    if (!d.serieBrute.cle) continue
    const s = series.get(d.serieBrute.cle) || { membres: [], indice: false, graphies: new Map() }
    s.membres.push(d)
    s.indice ||= d.serieBrute.indice
    s.graphies.set(d.serieBrute.base, (s.graphies.get(d.serieBrute.base) || 0) + 1)
    series.set(d.serieBrute.cle, s)
  }
  for (const [cle, s] of series) {
    if (s.membres.length < 2 || !s.indice) continue
    const nom = [...s.graphies].sort((a, b) => b[1] - a[1])[0][0]
    const ordre = s.membres.slice().sort((a, b) => String(a.video.date || '').localeCompare(String(b.video.date || '')))
    ordre.forEach((d, i) => { d.serie = { cle, nom, episode: i + 1, total: ordre.length } })
  }

  return decoupes.map((d) => {
    const vus = new Set()
    const orateurs = []
    for (const n of d.noms) {
      const cle = canon.get(normaliser(n))
      if (!cle || vus.has(cle)) continue
      vus.add(cle)
      orateurs.push({ cle, nom: nomAffiche.get(cle) })
    }
    const livres = [...new Set(trouverPassages(`${d.video.titre}\n${d.video.description}`).map((p) => p.code))]
    return {
      video: d.video,
      titreCourt: d.titreCourt,
      orateurs,
      serie: d.serie || null,
      livres,
      themes: themesDe(d.titreCourt, d.video.description),
      annee: /^\d{4}/.test(String(d.video.date || '')) ? String(d.video.date).slice(0, 4) : '',
    }
  })
}

// ── Filtrage et compteurs ────────────────────────────────────────────────

export const FILTRES_VIDES = Object.freeze({ annee: '', orateur: '', livre: '', serie: '', themes: [] })

export function correspond(p, filtres, sauf = '') {
  const f = filtres || FILTRES_VIDES
  if (sauf !== 'annee' && f.annee && p.annee !== f.annee) return false
  if (sauf !== 'orateur' && f.orateur && !p.orateurs.some((o) => o.cle === f.orateur)) return false
  if (sauf !== 'livre' && f.livre && !p.livres.includes(f.livre)) return false
  if (sauf !== 'serie' && f.serie && p.serie?.cle !== f.serie) return false
  if (sauf !== 'themes' && f.themes?.length && !f.themes.every((t) => p.themes.includes(t))) return false
  return true
}

function trierOptions(map, parNom = false) {
  return [...map.values()].sort((a, b) => (parNom ? 0 : b.nombre - a.nombre) || a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'fr'))
}

/**
 * Choix proposés pour chaque filtre, avec le nombre de vidéos qu'on
 * obtiendrait en le choisissant, compte tenu de la recherche et des AUTRES
 * filtres déjà choisis. `base` : les vidéos préparées retenues par la
 * recherche tapée (toutes s'il n'y en a pas). `tous` : toutes les vidéos,
 * pour que chaque choix reste listé (grisé à 0) et qu'un choix fait avant
 * la recherche reste visible dans sa liste.
 */
export function options(base, filtres, tous = base) {
  const f = filtres || FILTRES_VIDES
  const annees = new Map()
  const orateurs = new Map()
  const livres = new Map()
  const series = new Map()
  const themes = new Map()
  const ajouter = (map, id, nom, ordre = 0) => {
    const e = map.get(id) || { id, nom, nombre: 0, ordre }
    e.nombre++
    map.set(id, e)
  }
  // Tout ce qui existe, même absent des résultats (choix grisés à 0).
  for (const p of tous) {
    if (p.annee && !annees.has(p.annee)) annees.set(p.annee, { id: p.annee, nom: p.annee, nombre: 0, ordre: -Number(p.annee) })
    for (const o of p.orateurs) if (!orateurs.has(o.cle)) orateurs.set(o.cle, { id: o.cle, nom: o.nom, nombre: 0, ordre: 0 })
    for (const l of p.livres) if (!livres.has(l)) livres.set(l, { id: l, nom: NOM_LIVRE[l] || l, nombre: 0, ordre: LIVRES_BIBLE.findIndex((x) => x.code === l) })
    if (p.serie && !series.has(p.serie.cle)) series.set(p.serie.cle, { id: p.serie.cle, nom: p.serie.nom, nombre: 0, ordre: 0 })
    for (const t of p.themes) if (!themes.has(t)) themes.set(t, { id: t, nom: THEMES.find((x) => x.id === t)?.nom || t, nombre: 0, ordre: THEMES.findIndex((x) => x.id === t) })
  }
  for (const p of base) {
    if (correspond(p, f, 'annee') && p.annee) ajouter(annees, p.annee, p.annee)
    if (correspond(p, f, 'orateur')) for (const o of p.orateurs) ajouter(orateurs, o.cle, o.nom)
    if (correspond(p, f, 'livre')) for (const l of p.livres) ajouter(livres, l, NOM_LIVRE[l] || l)
    if (correspond(p, f, 'serie') && p.serie) ajouter(series, p.serie.cle, p.serie.nom)
    // Thèmes cumulés : le compteur d'un thème = vidéos qui ont déjà tous les
    // thèmes cochés ET celui-ci.
    if (correspond(p, f)) for (const t of p.themes) ajouter(themes, t, '')
  }
  return {
    annees: [...annees.values()].sort((a, b) => b.id.localeCompare(a.id)),
    orateurs: trierOptions(orateurs),
    livres: trierOptions(livres, true),
    series: trierOptions(series),
    themes: trierOptions(themes),
  }
}

/** Filtres lus dans l'adresse (?annee=…&orateur=…&livre=…&serie=…&themes=a,b). */
export function filtresDepuisQuery(query) {
  const s = (v) => (typeof v === 'string' ? v : '')
  return {
    annee: /^\d{4}$/.test(s(query.annee)) ? s(query.annee) : '',
    orateur: s(query.orateur),
    livre: s(query.livre).toUpperCase(),
    serie: s(query.serie),
    themes: s(query.themes).split(',').map((t) => t.trim()).filter((t) => THEMES.some((x) => x.id === t)),
  }
}

export function nombreFiltres(f) {
  return (f.annee ? 1 : 0) + (f.orateur ? 1 : 0) + (f.livre ? 1 : 0) + (f.serie ? 1 : 0) + (f.themes?.length || 0)
}
