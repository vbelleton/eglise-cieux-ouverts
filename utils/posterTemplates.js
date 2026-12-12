// Modèles d'affiches d'agenda : un fond sans les textes variables (date,
// heure…) + des zones de texte réécrites dans le style d'origine. Une fiche
// d'agenda dont l'image est le fond d'un modèle a une affiche par séance,
// générée à l'affichage (voir « Affiche automatique » plus bas).
//
// Les fonds viennent du PowerPoint exporté de Canva (« Annonces
// Présentation.pptx ») : chaque affiche y est en calques séparés, on empile
// les calques image sans les zones de texte variables — pas d'effacement
// automatique, donc pas de trace. Les positions, tailles et couleurs sont
// relevées sur l'affiche d'origine (coordonnées en pixels du fond 1600×900).
//
// Polices : seules des polices libres (OFL) servies depuis public/fonts/affiches
// — les polices payantes des affiches Canva (Telegraf, ITC Benguiat) restent
// figées dans le fond. « 19H30 » était en Telegraf Bold : Lexend 800 est la
// police libre la plus proche (mesurée sur l'affiche d'origine).
//
// Ajouter un modèle : déposer le fond dans public/affiches/modeles/ et
// décrire ses zones ci-dessous (voir FEATURES.md, « Affiches d'agenda »).

export const POLICES_AFFICHES = [
  { famille: 'DM Sans Affiche', fichier: '/fonts/affiches/dm-sans-700.woff2', graisse: '700' },
  { famille: 'Lexend Affiche', fichier: '/fonts/affiches/lexend-800.woff2', graisse: '800' },
  { famille: 'Bebas Affiche', fichier: '/fonts/affiches/bebas-neue-400.woff2', graisse: '400' },
  { famille: 'Montserrat Affiche', fichier: '/fonts/affiches/montserrat-400.woff2', graisse: '400' },
  { famille: 'Crimson Affiche', fichier: '/fonts/affiches/crimson-pro-400.woff2', graisse: '400' },
]

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

// « Vendredi 27 novembre » — date au format AAAA-MM-JJ (lue en heure locale :
// new Date('2026-11-27') serait minuit UTC, donc la veille aux Antilles).
export function dateEnToutesLettres(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  if (!m) return ''
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const jour = JOURS[d.getDay()]
  return `${jour.charAt(0).toUpperCase()}${jour.slice(1)} ${d.getDate()} ${MOIS[d.getMonth()]}`
}

// Une ou plusieurs dates AAAA-MM-JJ (affiche qui annonce deux jours alors que
// l'agenda a une fiche par jour) : toujours traitées comme une liste.
const liste = x => (Array.isArray(x) ? x : [x]).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || ''))
const dateObj = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) }
// « Vendredi 19 et samedi 20 mars » ; mois différents : « Samedi 31 janvier et dimanche 1 février ».
export function datesEnToutesLettres(isos) {
  const ds = liste(isos)
  if (ds.length < 2) return dateEnToutesLettres(ds[0])
  const mois = d => dateObj(d).getMonth()
  const morceaux = ds.map((d, i) => {
    const t = dateEnToutesLettres(d)
    // Le mois n'est écrit qu'à la fin d'un groupe de jours du même mois.
    return i < ds.length - 1 && mois(d) === mois(ds[i + 1]) ? t.split(' ').slice(0, 2).join(' ') : t
  })
  const minuscule = t => t.charAt(0).toLowerCase() + t.slice(1)
  const tete = morceaux.slice(0, -1).map((t, i) => (i ? minuscule(t) : t)).join(', ')
  return `${tete} et ${minuscule(morceaux[morceaux.length - 1])}`
}
// « 19:30 » → « 19H30 », « 20:00 » → « 20H » (usage des affiches existantes).
export function heureAffiche(hhmm) {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || '')
  if (!m) return ''
  return `${Number(m[1])}H${m[2] === '00' ? '' : m[2]}`
}

export const MODELES_AFFICHES = [
  {
    id: 'soiree-cieux-ouverts',
    libelle: 'Soirée Cieux Ouverts',
    // Titres de fiche d'agenda auxquels ce modèle est proposé en premier.
    motsCles: ['soirée cieux ouverts'],
    fond: '/affiches/modeles/soiree-cieux-ouverts.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'date',
        libelle: 'Date',
        valeur: ({ dates }) => datesEnToutesLettres(dates),
        x: 47, // bord gauche de l'encre
        haut: 712, // haut de l'encre (majuscules / hampes)
        largeurMax: 1000,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 62,
        couleur: '#FFFFFF',
        ombre: { couleur: 'rgba(40, 20, 10, 0.28)', flou: 14 },
      },
      {
        cle: 'heure',
        libelle: 'Heure',
        valeur: ({ heure }) => heureAffiche(heure),
        x: 57,
        haut: 791,
        largeurMax: 700,
        famille: 'Lexend Affiche',
        graisse: '800',
        taille: 91,
        espacement: -0.04, // en em, comme le resserrement de l'original
        couleur: '#104770',
      },
    ],
  },
]

// Titre sans emoji ni pictogramme : les polices des affiches n'en ont pas.
function titreAffiche(titre) {
  return String(titre || '')
    .replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// « chaque mardi » → « Chaque mardi ».
function rythmeAffiche(rythme) {
  const r = String(rythme || '').trim()
  return r ? r.charAt(0).toUpperCase() + r.slice(1) : ''
}

// Modèle pour tout événement : le titre, le rythme (« Chaque mardi »), la
// date et l'heure viennent de la fiche. Sert à tous les événements sans
// modèle à eux, y compris les rendez-vous récurrents.
MODELES_AFFICHES.push({
  id: 'evenement',
  libelle: 'Tout événement (titre, rythme, date et heure de la fiche)',
  motsCles: [],
  fond: '/affiches/modeles/evenement.jpg',
  largeur: 1600,
  hauteur: 900,
  zones: [
    {
      cle: 'titre',
      libelle: 'Titre',
      valeur: ({ titre }) => titreAffiche(titre),
      x: 90,
      haut: 96,
      largeurMax: 1420,
      lignesMax: 3,
      interligne: 1.08,
      famille: 'DM Sans Affiche',
      graisse: '700',
      taille: 132,
      couleur: '#104770',
    },
    {
      cle: 'rythme',
      libelle: 'Rythme',
      valeur: ({ rythme }) => rythmeAffiche(rythme),
      x: 94,
      haut: 538,
      largeurMax: 1300,
      famille: 'DM Sans Affiche',
      graisse: '700',
      taille: 58,
      couleur: '#c2455a',
    },
    {
      cle: 'date',
      libelle: 'Date',
      valeur: ({ dates }) => datesEnToutesLettres(dates),
      x: 94,
      haut: 700,
      largeurMax: 1000,
      famille: 'DM Sans Affiche',
      graisse: '700',
      taille: 62,
      couleur: '#104770',
    },
    {
      cle: 'heure',
      libelle: 'Heure',
      valeur: ({ heure }) => heureAffiche(heure),
      x: 98,
      haut: 780,
      largeurMax: 700,
      famille: 'Lexend Affiche',
      graisse: '800',
      taille: 91,
      espacement: -0.04,
      couleur: '#104770',
    },
  ],
})

// « Tout événement », version date : le même fond que « Tout événement »
// (copie du fichier, pour que modelePourImage le reconnaisse), mais la
// prochaine date de la séance au lieu du rythme : l'affiche annonce la date
// qui vient, pas un « Chaque mardi ». Jamais proposé d'office.
MODELES_AFFICHES.push({
  id: 'evenement-date',
  libelle: 'Tout événement (titre, prochaine date et heure)',
  motsCles: [],
  fond: '/affiches/modeles/evenement-date.jpg',
  largeur: 1600,
  hauteur: 900,
  zones: [
    { ...MODELES_AFFICHES.find(m => m.id === 'evenement').zones[0] },
    {
      cle: 'date',
      libelle: 'Date',
      valeur: ({ dates }) => datesEnToutesLettres(dates),
      x: 94,
      haut: 700,
      largeurMax: 1000,
      famille: 'DM Sans Affiche',
      graisse: '700',
      taille: 62,
      couleur: '#104770',
    },
    {
      cle: 'heure',
      libelle: 'Heure',
      valeur: ({ heure }) => heureAffiche(heure),
      x: 98,
      haut: 780,
      largeurMax: 700,
      famille: 'Lexend Affiche',
      graisse: '800',
      taille: 91,
      espacement: -0.04,
      couleur: '#104770',
    },
  ],
})

// Soirée Cieux Ouverts, version « rythme » : le même fond, mais au lieu de la
// date d'une séance, le rythme de la fiche (« Chaque dernier vendredi du
// mois ») — pour l'affiche générique qui ne change pas d'un mois à l'autre.
// Positions relevées sur l'affiche d'origine (Canva, « generique »).
MODELES_AFFICHES.push({
  id: 'soiree-cieux-ouverts-rythme',
  libelle: 'Soirée Cieux Ouverts — rythme (« Chaque dernier vendredi du mois »)',
  motsCles: [],
  fond: '/affiches/modeles/soiree-cieux-ouverts-rythme.jpg',
  largeur: 1600,
  hauteur: 900,
  zones: [
    {
      cle: 'rythme',
      libelle: 'Rythme',
      valeur: ({ rythme }) => rythmeAffiche(rythme),
      x: 47,
      haut: 712,
      largeurMax: 1040,
      famille: 'DM Sans Affiche',
      graisse: '700',
      taille: 60.5,
      couleur: '#FFFFFF',
      ombre: { couleur: 'rgba(40, 20, 10, 0.28)', flou: 14 },
    },
    {
      cle: 'heure',
      libelle: 'Heure',
      valeur: ({ heure }) => heureAffiche(heure),
      x: 57,
      haut: 791,
      largeurMax: 700,
      famille: 'Lexend Affiche',
      graisse: '800',
      taille: 91,
      espacement: -0.04,
      couleur: '#104770',
    },
  ],
})

// ── Modèles tirés du PowerPoint Canva (autres affiches de l'église) ──────
// Fonds recomposés depuis les calques, sans le texte qui change (rythme,
// date, heure) ; les titres fixes (« Réunion de prières »…) restent dans le
// fond, dans leurs polices d'origine. Les textes variables sont réécrits en
// polices libres : Bebas Neue et Montserrat (OFL) là où l'original en est
// proche, DM Sans pour les polices payantes (Garet, TAN Nimbus).

// « Chaque mercredi • 19H30 » ; sans rythme (événement d'un jour) : la date.
function horaireAffiche({ rythme, dates, heure }, { majuscules = false, avecHeure = true } = {}) {
  const base = rythmeAffiche(rythme) || datesEnToutesLettres(dates)
  const h = avecHeure ? heureAffiche(heure) : ''
  const texte = [base, h].filter(Boolean).join(' • ')
  return majuscules ? texte.toUpperCase() : texte
}

const OMBRE_SOMBRE = { couleur: 'rgba(20, 10, 5, 0.45)', flou: 12 }

MODELES_AFFICHES.push(
  {
    id: 'reunion-de-prieres',
    libelle: 'Réunion de prières (rythme et heure)',
    motsCles: ['réunion de prière', 'reunion de priere'],
    fond: '/affiches/modeles/reunion-de-prieres.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'horaire',
        libelle: 'Rythme et heure (dans le cadre)',
        valeur: v => horaireAffiche(v, { majuscules: true }),
        x: 1095, // centre du cadre
        alignement: 'centre',
        base: 127,
        largeurMax: 700,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 42,
        espacement: 0.03,
        couleur: '#15141E',
      },
    ],
  },
  {
    // Visuel fini (texte déjà dans l'image) : sans zone à remplir, donc rien à
    // écrire. Choisi à la main dans la liste ; jamais proposé d'office.
    id: 'soiree-louanges-caladea',
    libelle: 'Soirée Louanges & Prières (visuel Caladea, fixe)',
    motsCles: [],
    fond: '/affiches/modeles/soiree-louanges-caladea.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [],
  },
  {
    id: 'autel-de-louange',
    libelle: 'Autel de louanges (rythme et heure)',
    motsCles: ['autel de louange'],
    fond: '/affiches/modeles/autel-de-louange.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'horaire',
        libelle: 'Rythme et heure',
        valeur: v => horaireAffiche(v),
        x: 800,
        alignement: 'centre',
        haut: 488,
        largeurMax: 1000,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 60,
        couleur: '#104770',
      },
    ],
  },
  {
    id: 'autel-de-louange-date',
    libelle: 'Autel de louange (date et heure d\'une séance)',
    motsCles: [],
    fond: '/affiches/modeles/autel-de-louange-date.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'date',
        libelle: 'Date',
        valeur: ({ dates }) => datesEnToutesLettres(dates).toUpperCase(),
        x: 50,
        base: 210,
        largeurMax: 1350,
        famille: 'Bebas Affiche',
        graisse: '400',
        taille: 125,
        couleur: '#FFFFFF',
        ombre: OMBRE_SOMBRE,
      },
      {
        cle: 'heure',
        libelle: 'Heure',
        valeur: ({ heure }) => heureAffiche(heure),
        x: 62,
        base: 350,
        largeurMax: 700,
        famille: 'Bebas Affiche',
        graisse: '400',
        taille: 125,
        couleur: '#FFFFFF',
        ombre: OMBRE_SOMBRE,
      },
    ],
  },
  {
    id: 'ecole-du-disciple',
    libelle: 'École du disciple (rythme et heure)',
    motsCles: ['école du disciple', 'ecole du disciple'],
    fond: '/affiches/modeles/ecole-du-disciple.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'horaire',
        libelle: 'Rythme et heure',
        valeur: v => horaireAffiche(v, { majuscules: true }),
        x: 420,
        alignement: 'centre',
        base: 874,
        largeurMax: 780,
        famille: 'Bebas Affiche',
        graisse: '400',
        taille: 97,
        espacement: -0.02,
        couleur: '#FFFFFF',
        ombre: OMBRE_SOMBRE,
      },
    ],
  },
  {
    id: 'celebration',
    libelle: 'Célébration (rythme)',
    motsCles: ['célébration', 'celebration'],
    fond: '/affiches/modeles/celebration.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'rythme',
        libelle: 'Rythme',
        valeur: v => horaireAffiche(v, { majuscules: true, avecHeure: false }),
        x: 800,
        alignement: 'centre',
        base: 381,
        largeurMax: 1100,
        famille: 'Montserrat Affiche',
        graisse: '400',
        taille: 47,
        couleur: '#10529B',
      },
    ],
  },
  {
    id: 'agape',
    libelle: 'Agape (rythme et heure)',
    motsCles: ['agape'],
    fond: '/affiches/modeles/agape.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'horaire',
        libelle: 'Rythme et heure (sous « Repas en commun »)',
        valeur: v => horaireAffiche(v),
        x: 811,
        alignement: 'centre',
        haut: 705,
        largeurMax: 900,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 54,
        couleur: '#FEE296',
        ombre: OMBRE_SOMBRE,
      },
    ],
  },
)

// ── Quatre autres affiches du PowerPoint ─────────────────────────────────
const SEP_JOURS = ' • '
const numJour = iso => String(dateObj(iso).getDate())
const unique = a => [...new Set(a)]
const jourSemaineMaj = isos => liste(isos).map(d => JOURS[dateObj(d).getDay()].toUpperCase()).join(SEP_JOURS)
const moisDe = d => MOIS[dateObj(d).getMonth()]
// « 19 • 20 MARS » ; mois différents : « 31 JANVIER • 1 FÉVRIER ».
const dateCourteMaj = (isos) => {
  const ds = liste(isos)
  if (!ds.length) return ''
  return ds.map((d, i) => (i < ds.length - 1 && moisDe(d) === moisDe(ds[i + 1]) ? numJour(d) : `${numJour(d)} ${moisDe(d)}`)).join(SEP_JOURS).toUpperCase()
}
const NUM_JOUR = isos => liste(isos).map(numJour).join(SEP_JOURS)
const moisMaj = isos => unique(liste(isos).map(moisDe)).join(SEP_JOURS).toUpperCase()

MODELES_AFFICHES.push(
  {
    id: 'sentin-elles',
    libelle: 'Sentin-Elles (jour et heure)',
    motsCles: ['sentin'],
    fond: '/affiches/modeles/sentin-elles.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'jour',
        libelle: 'Jour et date (dans l\'étiquette en haut)',
        // « LUN. 7 DÉC. » : le jour et la date de la séance tiennent dans l'étiquette.
        // Plusieurs jours : seulement les jours de la semaine, comme avant.
        valeur: ({ dates }) => {
          const ds = liste(dates)
          if (ds.length !== 1) return jourSemaineMaj(dates)
          const d = dateObj(ds[0])
          return `${ABR_JOURS[d.getDay()]} ${d.getDate()} ${MOIS_ABR[d.getMonth()]}`.toUpperCase()
        },
        x: 209,
        alignement: 'centre',
        haut: 68,
        largeurMax: 250,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 34,
        espacement: 0.19,
        couleur: '#FFF8EA',
        angle: -2.9,
      },
      {
        cle: 'heure',
        libelle: 'Heure (dans l\'étiquette en bas)',
        valeur: ({ heure }) => heureAffiche(heure),
        x: 957,
        alignement: 'centre',
        haut: 752,
        largeurMax: 240,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 38,
        espacement: 0.19,
        couleur: '#FFF8EA',
        angle: -2.9,
      },
    ],
  },
  {
    id: 'jeune-et-prieres',
    libelle: 'Jeûne & prières (jour et mois)',
    motsCles: ['jeûne'],
    fond: '/affiches/modeles/jeune-et-prieres.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'jour',
        libelle: 'Jour',
        valeur: ({ dates }) => NUM_JOUR(dates),
        x: 722,
        alignement: 'centre',
        base: 428,
        largeurMax: 900,
        famille: 'Crimson Affiche',
        graisse: '400',
        taille: 128,
        couleur: '#FFC989',
      },
      {
        cle: 'mois',
        libelle: 'Mois',
        valeur: ({ dates }) => moisMaj(dates),
        x: 728,
        alignement: 'centre',
        base: 538,
        largeurMax: 900,
        famille: 'Crimson Affiche',
        graisse: '400',
        taille: 128,
        couleur: '#FFC989',
      },
    ],
  },
  {
    id: 'soiree-priere-malades',
    libelle: 'Soirée de prières pour les malades (date et accueil)',
    motsCles: ['malades'],
    fond: '/affiches/modeles/soiree-priere-malades.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'date',
        libelle: 'Date',
        valeur: ({ dates }) => dateCourteMaj(dates),
        x: 53,
        base: 833,
        largeurMax: 720,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 100,
        couleur: '#FFFFFF',
      },
      {
        cle: 'accueil',
        libelle: 'Accueil (heure)',
        valeur: ({ heure }) => (heure ? `ACCUEIL ${heureAffiche(heure)}` : ''),
        x: 872,
        base: 833,
        largeurMax: 700,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 100,
        couleur: '#FFFFFF',
      },
    ],
  },
  {
    id: 'cafe-cine',
    libelle: 'Café-ciné (date et heure)',
    motsCles: ['café-ciné', 'cafe-cine', 'café ciné'],
    fond: '/affiches/modeles/cafe-cine.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'date',
        libelle: 'Date',
        valeur: ({ dates }) => dateCourteMaj(dates),
        x: 1380,
        alignement: 'centre',
        base: 472,
        largeurMax: 440,
        famille: 'Bebas Affiche',
        graisse: '400',
        taille: 76,
        couleur: '#FFFFFF',
      },
      {
        cle: 'heure',
        libelle: 'Heure',
        valeur: ({ heure }) => heureAffiche(heure),
        x: 1378,
        alignement: 'centre',
        base: 546,
        largeurMax: 440,
        famille: 'Bebas Affiche',
        graisse: '400',
        taille: 76,
        couleur: '#FFFFFF',
      },
    ],
  },
)

// ── Six affiches de plus : rendez-vous réguliers du PowerPoint ───────────
const ABR_JOURS = ['DIM.', 'LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.']
const MOIS_ABR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const jourAbrege = isos => liste(isos).map(d => ABR_JOURS[dateObj(d).getDay()]).join(SEP_JOURS)
// « 11 août » : jour et mois en minuscules ; plusieurs jours : « 11 • 12 août ».
const jourMois = isos => dateCourteMaj(isos).toLowerCase()
const ROSE_FUNNY = '#FF5D5D'

MODELES_AFFICHES.push(
  {
    id: 'chemin-de-liberte',
    libelle: 'Chemin de liberté (date et heure)',
    motsCles: ['chemin de liberté'],
    fond: '/affiches/modeles/chemin-de-liberte.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'horaire',
        libelle: 'Date et heure',
        valeur: ({ dates, heure }) => [jourMois(dates), heureAffiche(heure)].filter(Boolean).join(' '),
        x: 798,
        alignement: 'centre',
        base: 481,
        largeurMax: 700,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 60,
        couleur: '#000000',
      },
    ],
  },
  {
    id: 'groupe-de-marche',
    libelle: 'Groupe de marche (date, heure et rythme)',
    motsCles: ['groupe de marche'],
    fond: '/affiches/modeles/groupe-de-marche.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'date',
        libelle: 'Date et heure',
        valeur: ({ dates, heure }) => [dateCourteMaj(dates), heureAffiche(heure)].filter(Boolean).join(' '),
        x: 94,
        base: 458,
        largeurMax: 900,
        famille: 'Montserrat Affiche',
        graisse: '400',
        taille: 70,
        couleur: '#FFFFFF',
      },
      {
        cle: 'rythme',
        libelle: 'Rythme (dans l\'étiquette en bas)',
        valeur: ({ rythme }) => rythmeAffiche(rythme).toUpperCase(),
        x: 1350,
        alignement: 'centre',
        base: 812,
        largeurMax: 420,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 31,
        couleur: '#7B0200',
      },
    ],
  },
  {
    id: 'funny-time',
    libelle: 'Funny Time (jour et date)',
    motsCles: ['funny time'],
    fond: '/affiches/modeles/funny-time.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'jour',
        libelle: 'Jour (« DIM. »)',
        valeur: ({ dates }) => jourAbrege(dates),
        x: 245,
        alignement: 'centre',
        base: 690,
        largeurMax: 290,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 118,
        couleur: ROSE_FUNNY,
        angle: -10.3,
        inclinaison: 0.18,
      },
      {
        cle: 'date',
        libelle: 'Date',
        valeur: ({ dates }) => dateCourteMaj(dates),
        x: 236,
        alignement: 'centre',
        base: 810,
        largeurMax: 230,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 61,
        couleur: '#FEE296',
        angle: -10,
        inclinaison: 0.18,
      },
    ],
  },
  {
    id: 'testimony-time',
    libelle: 'Testimony Time (jour et date)',
    motsCles: ['testimony'],
    fond: '/affiches/modeles/testimony-time.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'jour',
        libelle: 'Jour (« DIM. »)',
        valeur: ({ dates }) => jourAbrege(dates),
        x: 245,
        alignement: 'centre',
        base: 690,
        largeurMax: 290,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 118,
        couleur: ROSE_FUNNY,
        angle: -10.3,
        inclinaison: 0.18,
      },
      {
        cle: 'date',
        libelle: 'Date',
        valeur: ({ dates }) => dateCourteMaj(dates),
        x: 236,
        alignement: 'centre',
        base: 810,
        largeurMax: 230,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 61,
        couleur: '#FEE296',
        angle: -10,
        inclinaison: 0.18,
      },
    ],
  },
  {
    id: 'explorateurs-time',
    libelle: 'Explorateurs Time (rythme et heure)',
    motsCles: ['explorateurs'],
    fond: '/affiches/modeles/explorateurs-time.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'horaire',
        libelle: 'Rythme et heure (sous « 0-5 ans »)',
        valeur: v => horaireAffiche(v),
        x: 800,
        alignement: 'centre',
        haut: 548,
        largeurMax: 760,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 44,
        couleur: '#FFF8EA',
        ombre: OMBRE_SOMBRE,
      },
    ],
  },
  {
    id: 'fondements-de-la-foi',
    libelle: 'Les fondements de la foi (rythme et heure)',
    motsCles: ['fondements de la foi'],
    fond: '/affiches/modeles/fondements-de-la-foi.jpg',
    largeur: 1600,
    hauteur: 900,
    zones: [
      {
        cle: 'horaire',
        libelle: 'Rythme et heure (dans le bandeau)',
        valeur: ({ rythme, dates, heure }) => [rythmeAffiche(rythme) || datesEnToutesLettres(dates), heureAffiche(heure)].filter(Boolean).join(', '),
        x: 825,
        alignement: 'centre',
        base: 716,
        largeurMax: 1000,
        famille: 'DM Sans Affiche',
        graisse: '700',
        taille: 62,
        couleur: '#FFFFFF',
        angle: 2.6,
      },
    ],
  },
)

export function modeleParId(id) {
  return MODELES_AFFICHES.find(m => m.id === id) || null
}

// Modèle le plus probable pour une fiche d'agenda (par son titre), sinon le premier.
export function modelePourEvenement(titre) {
  const t = (titre || '').toLowerCase()
  return MODELES_AFFICHES.find(m => m.motsCles.some(k => t.includes(k))) || modeleParId('evenement') || MODELES_AFFICHES[0]
}

export function textesParDefaut(modele, { date, dates, heure, titre, rythme } = {}) {
  // `dates` : tous les jours annoncés (affiche à plusieurs jours) ; sinon le jour de la séance.
  const jours = liste(dates && dates.length ? dates : [date])
  return Object.fromEntries(modele.zones.map(z => [z.cle, z.valeur({ date: jours[0] || date, dates: jours, heure, titre, rythme })]))
}

let policesChargees = null
// Charge les polices une fois (FontFace : le canvas ne dessine qu'avec des
// polices déjà chargées — sinon il retombe en silence sur une police système).
export function chargerPolicesAffiches() {
  if (!policesChargees) {
    policesChargees = Promise.all(POLICES_AFFICHES.map(async (p) => {
      const face = new FontFace(p.famille, `url(${p.fichier})`, { weight: p.graisse })
      await face.load()
      document.fonts.add(face)
    })).catch((err) => { policesChargees = null; throw err })
  }
  return policesChargees
}

const fondsCharges = new Map()
function chargerFond(url) {
  if (!fondsCharges.has(url)) {
    fondsCharges.set(url, new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => { fondsCharges.delete(url); reject(new Error('Fond d\'affiche introuvable')) }
      img.src = url
    }))
  }
  return fondsCharges.get(url)
}

function largeurTexte(ctx, texte, espacementPx) {
  if (!espacementPx) return ctx.measureText(texte).width
  return [...texte].reduce((w, c) => w + ctx.measureText(c).width + espacementPx, 0) - espacementPx
}

// Coupe un texte en lignes de `largeurMax` au plus (aux espaces).
function decouper(ctx, texte, largeurMax) {
  const lignes = []
  let courante = ''
  for (const mot of texte.split(/\s+/)) {
    const essai = courante ? `${courante} ${mot}` : mot
    if (courante && ctx.measureText(essai).width > largeurMax) { lignes.push(courante); courante = mot } else courante = essai
  }
  if (courante) lignes.push(courante)
  return lignes
}

// Zone sur plusieurs lignes (titre) : la plus grande taille, au plus la taille
// de départ, pour laquelle le texte tient en `lignesMax` lignes dans la
// largeur ET dans la hauteur prévues.
function dessinerZoneLignes(ctx, zone, texte) {
  const police = t => `${zone.graisse} ${t}px "${zone.famille}"`
  const interligne = zone.interligne || 1.1
  const hauteurMax = zone.hauteurMax || 430
  let taille = zone.taille
  let lignes = []
  for (; taille >= 24; taille -= 2) {
    ctx.font = police(taille)
    lignes = decouper(ctx, texte, zone.largeurMax)
    const largeurOk = lignes.every(l => ctx.measureText(l).width <= zone.largeurMax)
    const hauteur = taille * interligne * (lignes.length - 1) + taille
    if (lignes.length <= (zone.lignesMax || 1) && largeurOk && hauteur <= hauteurMax) break
  }
  ctx.font = police(taille)
  ctx.save()
  ctx.fillStyle = zone.couleur
  ctx.textBaseline = 'alphabetic'
  const m0 = ctx.measureText(lignes[0] || 'H')
  lignes.forEach((l, i) => {
    const m = ctx.measureText(l)
    ctx.fillText(l, zone.x + m.actualBoundingBoxLeft, zone.haut + m0.actualBoundingBoxAscent + i * taille * interligne)
  })
  ctx.restore()
}

function dessinerZone(ctx, zone, texte) {
  if (!texte) return
  if (zone.lignesMax) return dessinerZoneLignes(ctx, zone, texte)
  let taille = zone.taille
  const police = t => `${zone.graisse} ${t}px "${zone.famille}"`
  ctx.font = police(taille)
  // Texte trop long pour la place prévue : on réduit plutôt que de déborder.
  const largeur = largeurTexte(ctx, texte, (zone.espacement || 0) * taille)
  if (zone.largeurMax && largeur > zone.largeurMax) {
    taille = Math.floor(taille * zone.largeurMax / largeur)
    ctx.font = police(taille)
  }
  const espacementPx = (zone.espacement || 0) * taille
  const mesure = ctx.measureText(texte)
  // `base` (ligne de base) l'emporte sur `haut` : pour des majuscules, un accent (É, Û) ne doit pas faire descendre la ligne.
  const y = zone.base != null ? zone.base : zone.haut + mesure.actualBoundingBoxAscent
  // `x` est le bord gauche de l'encre, ou son centre / son bord droit selon `alignement`.
  const largeurFinale = largeurTexte(ctx, texte, espacementPx)
  const gauche = zone.alignement === 'centre' ? zone.x - largeurFinale / 2 : zone.alignement === 'droite' ? zone.x - largeurFinale : zone.x
  let x = gauche + mesure.actualBoundingBoxLeft
  ctx.save()
  ctx.fillStyle = zone.couleur
  ctx.textBaseline = 'alphabetic'
  if (zone.inclinaison) ctx.transform(1, 0, -zone.inclinaison, 1, zone.inclinaison * y, 0) // italique simulé
  if (zone.angle) {
    // Texte penché (étiquettes de l'original) : rotation autour du centre du texte.
    ctx.translate(gauche + largeurFinale / 2, y - mesure.actualBoundingBoxAscent / 2)
    ctx.rotate(zone.angle * Math.PI / 180)
    ctx.translate(-(gauche + largeurFinale / 2), -(y - mesure.actualBoundingBoxAscent / 2))
  }
  if (zone.ombre) {
    ctx.shadowColor = zone.ombre.couleur
    ctx.shadowBlur = zone.ombre.flou
  }
  if (!espacementPx) {
    ctx.fillText(texte, x, y)
  } else {
    for (const c of texte) {
      ctx.fillText(c, x, y)
      x += ctx.measureText(c).width + espacementPx
    }
  }
  ctx.restore()
}

// Dessine l'affiche dans `canvas` (redimensionné au format du fond).
// `echelle` < 1 : image réduite (cartes d'agenda, bien moins lourdes à dessiner
// et à compresser) ; toutes les positions restent celles du format du fond.
export async function dessinerAffiche(canvas, modele, textes, echelle = 1) {
  if (modele.libre) return dessinerAfficheLibre(canvas, modele, textes, echelle)
  const [fond] = await Promise.all([chargerFond(modele.fond), chargerPolicesAffiches()])
  canvas.width = Math.round(modele.largeur * echelle)
  canvas.height = Math.round(modele.hauteur * echelle)
  const ctx = canvas.getContext('2d')
  ctx.scale(echelle, echelle)
  ctx.drawImage(fond, 0, 0, modele.largeur, modele.hauteur)
  for (const zone of modele.zones) dessinerZone(ctx, zone, (textes?.[zone.cle] || '').trim())
  return canvas
}

// ── Affiche automatique ─────────────────────────────────────────────
// Une fiche d'agenda dont l'image est le FOND d'un modèle (image_url =
// "/affiches/modeles/<id>.jpg", choisi dans l'admin) a une affiche par
// séance : la date et l'heure de chaque occurrence sont écrites à
// l'affichage, dans le navigateur. Rien à refaire chaque mois, et un
// changement d'heure dans la fiche se répercute tout seul. Un site qui ne
// connaît pas ce mécanisme (Bras Ouverts, ancien cache) montre le fond seul :
// titre et logo restent lisibles.

// Modèle dont `url` est le fond (adresse relative ou absolue), sinon null.
export function modelePourImage(url) {
  if (!url || typeof url !== 'string') return null
  if (url.includes('#')) return modeleLibre(url)
  let chemin = url
  try { chemin = new URL(url, 'https://x.invalid').pathname } catch { return null }
  return MODELES_AFFICHES.find(m => m.fond === chemin) || null
}

// Date AAAA-MM-JJ d'une occurrence (Date ou chaîne), en heure locale.
function jourIso(date) {
  if (!date) return ''
  if (typeof date === 'string') return date.slice(0, 10)
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ── Réglages d'une affiche automatique ──────────────────────────────
// Portés par l'adresse de l'image de la fiche, dans la fiche elle-même (le
// Worker des événements n'a rien à connaître de plus) :
//   /affiches/modeles/<id>.jpg?r=Chaque+vendredi&j=0,1
// - `r` : le rythme écrit sur l'affiche, à la place de celui de la fiche
//   (vide : aucun rythme, la date prend sa place) ;
// - `j` : les jours annoncés, en décalage par rapport au jour de la séance
//   (« 0,1 » : ce jour et le lendemain). Pour une affiche qui annonce deux
//   jours quand l'agenda a une fiche par jour : « 0,1 » sur la fiche du premier
//   jour, « -1,0 » sur celle du second — les deux affichent les deux jours.
// Sans réglage, l'adresse reste celle du fond seul (rien ne change).
export const CHOIX_JOURS = [
  { valeur: '0', libelle: 'Ce jour seulement' },
  { valeur: '0,1', libelle: 'Ce jour et le lendemain' },
  { valeur: '-1,0', libelle: 'La veille et ce jour' },
  { valeur: '0,1,2', libelle: 'Ce jour et les deux suivants' },
  { valeur: '-1,0,1', libelle: 'La veille, ce jour et le lendemain' },
  { valeur: '-2,-1,0', libelle: 'Les deux jours précédents et ce jour' },
]

function decalagesValides(texte) {
  const v = String(texte || '').split(',').map(x => x.trim()).filter(x => /^-?\d$/.test(x)).map(Number)
  return [...new Set(v)].sort((a, b) => a - b).slice(0, 7)
}

// { rythme: texte | null (automatique), jours: [décalages] ([] : ce jour) }.
export function reglagesAffiche(url) {
  // Affiche libre : réglages dans le fragment (#affiche=…&r=…&j=…).
  let q = zonesLibres(url) ? parametresFragment(url) : null
  if (!q) try { q = new URL(String(url || ''), 'https://x.invalid').searchParams } catch { /* adresse illisible : aucun réglage */ }
  if (!q) return { rythme: null, jours: [] }
  const jours = decalagesValides(q.get('j'))
  return { rythme: q.has('r') ? q.get('r').trim().slice(0, 80) : null, jours: jours.length === 1 && jours[0] === 0 ? [] : jours }
}

// Adresse de l'image pour un modèle et ses réglages (fond seul si aucun).
export function urlAffiche(modele, { rythme = null, jours = [] } = {}) {
  const q = new URLSearchParams()
  if (rythme !== null && rythme !== undefined) q.set('r', String(rythme).trim().slice(0, 80))
  const j = decalagesValides(Array.isArray(jours) ? jours.join(',') : jours)
  if (j.length && !(j.length === 1 && j[0] === 0)) q.set('j', j.join(','))
  const texte = q.toString().replace(/%2C/g, ',')
  return texte ? `${modele.fond}?${texte}` : modele.fond
}

function ajouterJours(iso, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  if (!m) return ''
  return jourIso(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n))
}

// Jours annoncés sur l'affiche de la séance du `jour` (AAAA-MM-JJ).
export function joursAnnonces(jour, jours) {
  return jours?.length ? jours.map(n => ajouterJours(jour, n)).filter(Boolean) : [jour]
}

// Textes écrits sur l'affiche de cette séance (réglages de `url` appliqués),
// ou null si `url` n'est pas un modèle. Sert aussi à reconnaître deux fiches
// dont l'affiche serait identique (une affiche à deux jours, une fiche par jour).
export function textesAfficheSeance(url, { date, heure, titre, rythme } = {}) {
  const modele = modelePourImage(url)
  if (!modele) return null
  const jour = jourIso(date)
  const reg = reglagesAffiche(url)
  return { modele, textes: textesParDefaut(modele, { date: jour, dates: joursAnnonces(jour, reg.jours), heure, titre, rythme: reg.rythme !== null ? reg.rythme : rythme }) }
}

const affichesGenerees = new Map()
// Adresse (blob:) de l'affiche de cette séance, générée une seule fois par
// modèle + date + heure. `url` : l'adresse de l'image de la fiche, qui porte
// les réglages (rythme, jours annoncés). Client uniquement.
export function afficheSeance(modele, { date, heure, titre, rythme, url, echelle = 1 } = {}) {
  const jour = jourIso(date)
  const reg = reglagesAffiche(url)
  const rythmeFinal = reg.rythme !== null ? reg.rythme : rythme
  const dates = joursAnnonces(jour, reg.jours)
  const cle = `${modele.libre ? url : modele.id}|${dates.join(',')}|${heure || ''}|${titre || ''}|${rythmeFinal || ''}|${echelle}`
  if (!affichesGenerees.has(cle)) {
    affichesGenerees.set(cle, (async () => {
      const canvas = document.createElement('canvas')
      await dessinerAffiche(canvas, modele, textesParDefaut(modele, { date: jour, dates, heure, titre, rythme: rythmeFinal }), echelle)
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Affiche impossible'))), 'image/jpeg', 0.88))
      return URL.createObjectURL(blob)
    })().catch((err) => {
      affichesGenerees.delete(cle)
      // Affiche libre impossible à dessiner (image d'un autre site qui
      // interdit sa lecture) : l'image telle quelle plutôt que rien.
      if (modele.libre) return imageSansAffiche(modele.fond)
      throw err
    }))
  }
  return affichesGenerees.get(cle)
}

// ── Affiche libre : n'importe quelle image, zones placées dans l'admin ──
// Plus besoin de coder un modèle par visuel : l'admin place, une fois, des
// zones (date, heure, rythme…) sur l'image de la fiche, et ces zones sont
// rangées dans l'adresse de l'image elle-même, après un « # » :
//   /api/media/uploads/affiche.jpg#affiche=<zones en base64url>&r=…&j=0,1
// Le fragment n'est jamais envoyé au serveur : même fichier, même cache, et
// aucun appel Cloudflare de plus — l'affiche se dessine dans le navigateur,
// comme les modèles. Un site qui ignore ce mécanisme montre l'image seule.
//
// Positions et tailles en fractions de l'image (0 à 1) : indépendantes de sa
// résolution. Une zone « masque » peut recouvrir le texte déjà imprimé sur
// l'image (« 18H30 ») d'une couleur unie, prise automatiquement autour d'elle.

export const ZONES_LIBRES = [
  { cle: 'date', libelle: 'Date', valeur: ({ dates }) => datesEnToutesLettres(dates) },
  { cle: 'heure', libelle: 'Heure', valeur: ({ heure }) => heureAffiche(heure) },
  { cle: 'date_heure', libelle: 'Date et heure', valeur: ({ dates, heure }) => [datesEnToutesLettres(dates), heureAffiche(heure)].filter(Boolean).join(' • ') },
  { cle: 'rythme', libelle: 'Rythme', valeur: ({ rythme }) => rythmeAffiche(rythme) },
  { cle: 'titre', libelle: 'Titre', valeur: ({ titre }) => titreAffiche(titre) },
]

export const POLICES_LIBRES = [
  { id: 'dm', libelle: 'DM Sans (gras)', famille: 'DM Sans Affiche', graisse: '700' },
  { id: 'lexend', libelle: 'Lexend (très gras)', famille: 'Lexend Affiche', graisse: '800' },
  { id: 'bebas', libelle: 'Bebas (capitales étroites)', famille: 'Bebas Affiche', graisse: '400' },
  { id: 'montserrat', libelle: 'Montserrat', famille: 'Montserrat Affiche', graisse: '400' },
  { id: 'crimson', libelle: 'Crimson (avec empattements)', famille: 'Crimson Affiche', graisse: '400' },
]

const MARQUE_LIBRE = 'affiche'
const borne = (v, min, max, defaut) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : defaut)
const arrondi = v => Math.round(v * 10000) / 10000
const COULEUR = /^#[0-9a-f]{6}$/i

// Zone propre (valeurs bornées, champs inconnus retirés) ; null si inutilisable.
export function zoneLibreValide(z) {
  if (!z || !ZONES_LIBRES.some(d => d.cle === z.c)) return null
  const x = borne(z.x, 0, 0.98, 0.05)
  const y = borne(z.y, 0, 0.98, 0.05)
  return {
    c: z.c,
    x: arrondi(x),
    y: arrondi(y),
    w: arrondi(borne(z.w, 0.02, 1 - x, 0.3)),
    h: arrondi(borne(z.h, 0.01, 1 - y, 0.08)),
    p: POLICES_LIBRES.some(p => p.id === z.p) ? z.p : 'dm',
    k: COULEUR.test(z.k || '') ? z.k.toLowerCase() : '#ffffff',
    a: ['g', 'c', 'd'].includes(z.a) ? z.a : 'g',
    m: ['', 'maj', 'min'].includes(z.m) ? z.m : '',
    ...(z.f === 'auto' || COULEUR.test(z.f || '') ? { f: z.f === 'auto' ? 'auto' : z.f.toLowerCase() } : {}),
    ...(z.o ? { o: 1 } : {}),
    // Inclinaison en degrés (sens des aiguilles d'une montre), autour du centre du cadre.
    ...(Math.round(borne(z.r, -180, 180, 0)) ? { r: Math.round(borne(z.r, -180, 180, 0)) } : {}),
  }
}

function versBase64Url(texte) {
  const octets = new TextEncoder().encode(texte)
  let bin = ''
  for (const o of octets) bin += String.fromCharCode(o)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function depuisBase64Url(texte) {
  const bin = atob(String(texte).replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))
}

// Adresse sans le fragment d'affiche (l'image elle-même).
export function imageSansAffiche(url) {
  return String(url || '').split('#')[0]
}

function parametresFragment(url) {
  const i = String(url || '').indexOf('#')
  return i < 0 ? null : new URLSearchParams(String(url).slice(i + 1))
}

// Zones d'une affiche libre lues dans l'adresse, ou null.
export function zonesLibres(url) {
  const q = parametresFragment(url)
  if (!q || !q.has(MARQUE_LIBRE)) return null
  try {
    const brut = JSON.parse(depuisBase64Url(q.get(MARQUE_LIBRE)))
    const zones = (Array.isArray(brut) ? brut : []).map(zoneLibreValide).filter(Boolean).slice(0, 8)
    return zones.length ? zones : null
  } catch { return null }
}

// Adresse de l'image `image` avec ses zones et ses réglages (rythme, jours).
export function urlAfficheLibre(image, zones, { rythme = null, jours = [] } = {}) {
  const propres = (zones || []).map(zoneLibreValide).filter(Boolean)
  const base = imageSansAffiche(image)
  if (!base || !propres.length) return base
  const q = new URLSearchParams()
  q.set(MARQUE_LIBRE, versBase64Url(JSON.stringify(propres)))
  if (rythme !== null && rythme !== undefined) q.set('r', String(rythme).trim().slice(0, 80))
  const j = decalagesValides(Array.isArray(jours) ? jours.join(',') : jours)
  if (j.length && !(j.length === 1 && j[0] === 0)) q.set('j', j.join(','))
  return `${base}#${q.toString().replace(/%2C/g, ',')}`
}

// Modèle « à la volée » d'une affiche libre : même forme que les modèles codés
// (zones avec `valeur`), positions en fractions résolues au dessin.
function modeleLibre(url) {
  const zones = zonesLibres(url)
  return zones ? modeleLibreDepuisZones(imageSansAffiche(url), zones) : null
}

// Même chose à partir d'une image et de zones (aperçu de l'éditeur).
export function modeleLibreDepuisZones(image, zonesBrutes) {
  const zones = (zonesBrutes || []).map(zoneLibreValide).filter(Boolean)
  const fond = imageSansAffiche(image)
  return {
    id: 'libre',
    libre: true,
    libelle: 'Mon image (zones placées à la main)',
    motsCles: [],
    fond,
    zones: zones.map(z => ({ ...z, cle: z.c, libelle: ZONES_LIBRES.find(d => d.cle === z.c).libelle, valeur: ZONES_LIBRES.find(d => d.cle === z.c).valeur })),
  }
}

// Une image téléversée sur le site est chargée par son chemin : même origine
// quel que soit le domaine (www, pages.dev), donc canvas lisible.
function adresseFondLibre(url) {
  try {
    const u = new URL(url, 'https://x.invalid')
    if (u.pathname.startsWith('/api/media/uploads/') || u.pathname.startsWith('/affiches/') || u.hostname === 'x.invalid') return u.pathname + u.search
  } catch { /* adresse illisible : telle quelle */ }
  return url
}

// Couleur dominante (médiane) d'une bande autour du rectangle : sert à
// recouvrir le texte imprimé sur l'image.
function couleurAutour(ctx, x, y, w, h) {
  const marge = Math.max(3, Math.round(Math.min(w, h) * 0.15))
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const x0 = Math.max(0, Math.floor(x - marge))
  const y0 = Math.max(0, Math.floor(y - marge))
  const x1 = Math.min(W, Math.ceil(x + w + marge))
  const y1 = Math.min(H, Math.ceil(y + h + marge))
  const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data
  const r = []; const g = []; const b = []
  const larg = x1 - x0
  for (let i = 0; i < d.length; i += 4) {
    const px = x0 + (i / 4) % larg
    const py = y0 + Math.floor(i / 4 / larg)
    if (px >= x && px < x + w && py >= y && py < y + h) continue // l'intérieur : le texte à cacher
    r.push(d[i]); g.push(d[i + 1]); b.push(d[i + 2])
  }
  if (!r.length) return '#ffffff'
  const med = a => a.sort((p, q) => p - q)[a.length >> 1]
  return `rgb(${med(r)}, ${med(g)}, ${med(b)})`
}

const casse = (texte, m) => (m === 'maj' ? texte.toLocaleUpperCase('fr') : m === 'min' ? texte.toLocaleLowerCase('fr') : texte)

// Dessine une affiche libre : l'image à sa taille (au plus 1600 de large),
// les masques d'abord (couleur prise sur l'image d'origine), puis les textes.
async function dessinerAfficheLibre(canvas, modele, textes, echelle) {
  const [fond] = await Promise.all([chargerFond(adresseFondLibre(modele.fond)), chargerPolicesAffiches()])
  const nw = fond.naturalWidth || fond.width || 1600
  const nh = fond.naturalHeight || fond.height || 900
  const W = Math.min(1600, nw)
  const H = Math.round(nh * W / nw)
  canvas.width = Math.round(W * echelle)
  canvas.height = Math.round(H * echelle)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.scale(echelle, echelle)
  ctx.drawImage(fond, 0, 0, W, H)
  const px = z => ({ x: z.x * W, y: z.y * H, w: z.w * W, h: z.h * H })
  const masques = modele.zones.filter(z => z.f).map((z) => {
    const r = px(z)
    let couleur = z.f
    if (z.f === 'auto') {
      // Mesuré à l'échelle réelle du canvas (scale ne s'applique pas à getImageData).
      try { couleur = couleurAutour(ctx, r.x * echelle, r.y * echelle, r.w * echelle, r.h * echelle) } catch { couleur = '#ffffff' }
    }
    return { r, couleur }
  })
  // Zone inclinée : tout (cache compris) tourne autour du centre du cadre.
  const pivoter = (r, angle) => {
    if (!angle) return
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2)
    ctx.rotate(angle * Math.PI / 180)
    ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2))
  }
  masques.forEach(({ r, couleur }, i) => {
    ctx.save()
    pivoter(r, modele.zones.filter(z => z.f)[i].r)
    ctx.fillStyle = couleur
    ctx.fillRect(r.x, r.y, r.w, r.h)
    ctx.restore()
  })
  for (const z of modele.zones) {
    const texte = casse((textes?.[z.cle] || '').trim(), z.m)
    if (!texte) continue
    const r = px(z)
    ctx.save()
    pivoter(r, z.r)
    const police = POLICES_LIBRES.find(p => p.id === z.p) || POLICES_LIBRES[0]
    // Le cadre est la hauteur des majuscules : taille de police ≈ 1,4 × cadre.
    const taille = r.h * 1.4
    ctx.font = `${police.graisse} ${taille}px "${police.famille}"`
    const capitale = ctx.measureText('H').actualBoundingBoxAscent || taille * 0.7
    const tailleFinale = taille * (r.h / capitale)
    dessinerZone(ctx, {
      x: z.a === 'c' ? r.x + r.w / 2 : z.a === 'd' ? r.x + r.w : r.x,
      alignement: z.a === 'c' ? 'centre' : z.a === 'd' ? 'droite' : undefined,
      base: r.y + r.h,
      largeurMax: r.w,
      famille: police.famille,
      graisse: police.graisse,
      taille: tailleFinale,
      couleur: z.k,
      ombre: z.o ? { couleur: 'rgba(0, 0, 0, 0.5)', flou: Math.max(4, r.h * 0.25) } : undefined,
    }, texte)
    ctx.restore()
  }
  return canvas
}
