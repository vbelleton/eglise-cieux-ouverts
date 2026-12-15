// Flux iCalendar (RFC 5545) de l'agenda public, servi par /agenda.ics
// (server/routes/agenda.ics.ts) pour l'abonnement depuis Google Agenda,
// Apple Calendrier ou Outlook.
//
// Même source et mêmes règles que la page Agenda (utils/churchEvents.js) :
// événements du Worker eglise-app, filtrés sur l'agenda Cieux Ouverts, fin de
// série (`lastDay`), occurrences annulées ou déplacées (`exceptions`).
//
// Les séries s'écrivent en RRULE quand la règle du site a un équivalent exact
// (hebdomadaire, toutes les N semaines, « 2ᵉ lundi du mois », même jour du
// mois jusqu'au 28) ; sinon (« | » plusieurs règles, 29-31 du mois ramené au
// dernier jour) en occurrences individuelles sur 12 mois.
//
// Les calculs de jour se font sur des chaînes AAAA-MM-JJ et Date.UTC (heures
// « flottantes ») : le résultat ne dépend pas du fuseau du serveur (UTC sur
// Cloudflare, Europe/Paris en test).

import { agendaDe, visibleSur, lastDay, isoDay, isWeekly, weeklyRule, expandPastRecurring, AGENDA_CIEUX_OUVERTS } from './churchEvents.js'

export const TZID = 'Europe/Paris'
// Un événement terminé reste ce temps dans le flux : sans cela il disparaît
// des agendas abonnés dès le lendemain.
export const RETENTION_PASSE_JOURS = 30
// Séries sans équivalent RRULE : occurrences générées sur cette durée.
export const HORIZON_OCCURRENCES_MOIS = 12
// Heure de fin absente : durée supposée.
export const DUREE_PAR_DEFAUT_MIN = 120
const LONGUEUR_DESCRIPTION = 400

const JOURS_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Paris',
  'X-LIC-LOCATION:Europe/Paris',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
]

// ─── Dates « flottantes » (heure murale de Paris portée par un Date UTC) ───

function jourVersUtc(jour) {
  const [y, m, d] = jour.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
function utcVersJour(date) {
  return date.toISOString().slice(0, 10)
}
function ajouterJours(jour, n) {
  const d = jourVersUtc(jour)
  d.setUTCDate(d.getUTCDate() + n)
  return utcVersJour(d)
}
function heureValide(h) {
  const m = typeof h === 'string' && h.match(/^(\d{1,2}):(\d{2})/)
  if (!m) return null
  const hh = Number(m[1]), mm = Number(m[2])
  return hh < 24 && mm < 60 ? { hh, mm } : null
}
function flottant(jour, heure) {
  const d = jourVersUtc(jour)
  d.setUTCHours(heure.hh, heure.mm, 0, 0)
  return d
}
const p2 = (n) => String(n).padStart(2, '0')
function fmtJour(jour) {
  return jour.replace(/-/g, '')
}
function fmtFlottant(d) {
  return `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}T${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}00`
}
export function fmtUtc(d) {
  return `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}T${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}${p2(d.getUTCSeconds())}Z`
}

// Décalage (ms) de Paris par rapport à UTC à l'instant donné.
function decalageParis(instant) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZID, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(instant)
  const v = Object.fromEntries(parts.map(p => [p.type, Number(p.value)]))
  return Date.UTC(v.year, v.month - 1, v.day, v.hour % 24, v.minute, v.second) - Math.floor(instant.getTime() / 1000) * 1000
}
/** Heure murale de Paris (portée par un Date flottant) → instant UTC. */
export function parisVersUtc(flot) {
  const t = flot.getTime()
  const essai = t - decalageParis(new Date(t))
  return new Date(t - decalageParis(new Date(essai)))
}

// ─── Texte ───

export function echapper(texte) {
  return String(texte)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

/** Coupe une ligne à 75 octets (RFC 5545 §3.1) sans casser un caractère UTF-8. */
export function plier(ligne) {
  const enc = new TextEncoder()
  const morceaux = []
  let courant = '', taille = 0, limite = 75
  for (const car of ligne) {
    const t = enc.encode(car).length
    if (taille + t > limite) {
      morceaux.push(courant)
      courant = ''
      taille = 0
      limite = 74 // la ligne suivante commence par une espace
    }
    courant += car
    taille += t
  }
  morceaux.push(courant)
  return morceaux.join('\r\n ')
}

function texteBrut(description) {
  return String(description || '')
    .replace(/\\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function descriptionCourte(ev, urlAgenda) {
  let texte = texteBrut(ev.description)
  if (texte.length > LONGUEUR_DESCRIPTION) texte = texte.slice(0, LONGUEUR_DESCRIPTION).replace(/\s+\S*$/, '') + '…'
  return (texte ? texte + '\n\n' : '') + `Agenda de l'église : ${urlAgenda}`
}

function urlEvenement(ev, site) {
  const brut = ev.link || ev.lien || ev.ticket_url || ev.billetterie
  if (typeof brut !== 'string' || !brut.trim()) return null
  const u = brut.trim()
  if (/^https?:\/\//i.test(u)) return u
  if (u.startsWith('/') && !u.startsWith('//')) return site + u
  return null
}

// ─── Récurrences ───

/**
 * Règle RRULE équivalente à `repeat_period`, avec la première occurrence de
 * la série (DTSTART). null quand il n'y a pas d'équivalent exact.
 */
export function regleIcs(ev) {
  const rp = ev.repeat_period
  if (!rp || rp.includes('|')) return null
  const debut = ev.start_date

  if (isWeekly(rp)) {
    const start = jourVersUtc(debut)
    // weeklyRule lit getDay() : un Date à minuit UTC lu en heure locale
    // pourrait tomber la veille. On lui passe donc un Date local du même jour.
    const { days, interval } = weeklyRule(rp, new Date(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()))
    // Même logique que expandRecurring : semaines comptées depuis celle de
    // start_date (lundi), jours antérieurs à start_date ignorés.
    const dow = start.getUTCDay()
    const lundi = ajouterJours(debut, -(dow === 0 ? 6 : dow - 1))
    const ordre = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    let premier = null
    for (const semaine of [0, interval]) {
      for (const j of ordre) {
        const jour = ajouterJours(lundi, semaine * 7 + ((j + 6) % 7))
        if (jour >= debut) { premier = jour; break }
      }
      if (premier) break
    }
    const byday = ordre.map(j => JOURS_ICS[j]).join(',')
    return { premier, regle: `FREQ=WEEKLY${interval > 1 ? `;INTERVAL=${interval}` : ''};BYDAY=${byday};WKST=MO` }
  }

  if (rp.startsWith('monthly_weekday:')) {
    const p = rp.split(':')
    const ordinal = parseInt(p[1]) || 1
    const weekday = parseInt(p[2]) || 0
    if (weekday < 0 || weekday > 6 || ordinal < -1 || ordinal > 5) return null
    // Première occurrence à partir de start_date.
    let [y, m] = debut.split('-').map(Number)
    m -= 1
    for (let i = 0; i < 24; i++) {
      const jour = nemeJourDuMois(y, m, weekday, ordinal)
      if (jour && jour >= debut) return { premier: jour, regle: `FREQ=MONTHLY;BYDAY=${ordinal}${JOURS_ICS[weekday]}` }
      if (++m > 11) { m = 0; y++ }
    }
    return null
  }

  if (rp === 'month') {
    const jourDuMois = Number(debut.slice(8, 10))
    // 29-31 : le site ramène au dernier jour du mois, RRULE sauterait ces mois.
    if (jourDuMois > 28) return null
    return { premier: debut, regle: `FREQ=MONTHLY;BYMONTHDAY=${jourDuMois}` }
  }
  return null
}

function nemeJourDuMois(y, m, weekday, ordinal) {
  if (ordinal === -1) {
    const dernier = new Date(Date.UTC(y, m + 1, 0))
    dernier.setUTCDate(dernier.getUTCDate() - ((dernier.getUTCDay() - weekday + 7) % 7))
    return utcVersJour(dernier)
  }
  const premier = new Date(Date.UTC(y, m, 1))
  const jour = 1 + ((weekday - premier.getUTCDay() + 7) % 7) + (ordinal - 1) * 7
  if (jour > new Date(Date.UTC(y, m + 1, 0)).getUTCDate()) return null
  return utcVersJour(new Date(Date.UTC(y, m, jour)))
}

// ─── Construction ───

function horaires(ev, jour, jourFin) {
  const debut = heureValide(ev.start_time)
  if (!debut) {
    // Journée entière : DTEND exclusif (lendemain du dernier jour).
    return {
      dtstart: `DTSTART;VALUE=DATE:${fmtJour(jour)}`,
      dtend: `DTEND;VALUE=DATE:${fmtJour(ajouterJours(jourFin || jour, 1))}`,
      exdate: (j) => `EXDATE;VALUE=DATE:${fmtJour(j)}`,
      recurrenceId: (j) => `RECURRENCE-ID;VALUE=DATE:${fmtJour(j)}`,
      journee: true,
    }
  }
  const fin = heureValide(ev.end_time)
  const t0 = flottant(jour, debut)
  let t1 = fin ? flottant(jourFin || jour, fin) : null
  if (!t1 || t1 <= t0) t1 = new Date(t0.getTime() + DUREE_PAR_DEFAUT_MIN * 60000)
  return {
    dtstart: `DTSTART;TZID=${TZID}:${fmtFlottant(t0)}`,
    dtend: `DTEND;TZID=${TZID}:${fmtFlottant(t1)}`,
    exdate: (j) => `EXDATE;TZID=${TZID}:${fmtFlottant(flottant(j, debut))}`,
    recurrenceId: (j) => `RECURRENCE-ID;TZID=${TZID}:${fmtFlottant(flottant(j, debut))}`,
    journee: false,
  }
}

function untilIcs(jourFin, journee) {
  if (journee) return fmtJour(jourFin)
  // Fin de la journée à Paris, exprimée en UTC (RFC 5545 : UNTIL en UTC
  // quand DTSTART porte un TZID).
  const finJournee = parisVersUtc(flottant(jourFin, { hh: 23, mm: 59 }))
  return fmtUtc(new Date(finJournee.getTime() + 59000))
}

function lignesCommunes(ev, { uid, dtstamp, site, urlAgenda }) {
  const lignes = [
    `UID:${uid}`,
    `DTSTAMP:${dtstamp}`,
    `SUMMARY:${echapper(String(ev.title || 'Événement').trim())}`,
  ]
  if (ev.location && String(ev.location).trim()) lignes.push(`LOCATION:${echapper(String(ev.location).trim())}`)
  lignes.push(`DESCRIPTION:${echapper(descriptionCourte(ev, urlAgenda))}`)
  const url = urlEvenement(ev, site)
  if (url) lignes.push(`URL:${url}`)
  if (ev.created_at && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ev.created_at)) {
    lignes.push(`CREATED:${ev.created_at.replace(/[-:]/g, '').replace(' ', 'T')}Z`)
  }
  lignes.push(`STATUS:${ev.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`)
  lignes.push('TRANSP:OPAQUE')
  return lignes
}

/**
 * Événements (VEVENT, en lignes non pliées) d'une fiche du Worker.
 */
export function vevents(ev, { now, site, dtstamp }) {
  const urlAgenda = `${site}/agenda`
  const idUid = (suffixe) => `evenement-${ev.id}${suffixe || ''}@${new URL(site).hostname.replace(/^www\./, '')}`
  const aujourdhui = isoDay(now)
  const borneBasse = ajouterJours(aujourdhui, -RETENTION_PASSE_JOURS)
  const fin = lastDay(ev)
  const jourFinSerie = fin ? isoDay(fin) : null
  if (jourFinSerie && jourFinSerie < borneBasse) return []

  // Ponctuel
  if (!ev.repeat_period) {
    const jourFin = ev.end_date && ev.end_date > ev.start_date ? ev.end_date : null
    const h = horaires(ev, ev.start_date, jourFin)
    const communes = lignesCommunes(ev, { uid: idUid(), dtstamp, site, urlAgenda })
    return [['BEGIN:VEVENT', ...communes.slice(0, 2), h.dtstart, h.dtend, ...communes.slice(2), 'END:VEVENT']]
  }

  const regle = regleIcs(ev)
  if (regle && regle.premier) {
    const h = horaires(ev, regle.premier)
    let rrule = `RRULE:${regle.regle}`
    if (jourFinSerie) rrule += `;UNTIL=${untilIcs(jourFinSerie, h.journee)}`
    const exceptions = (ev.exceptions || []).filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.exception_date || ''))
    const annulees = exceptions.filter(x => x.type === 'cancelled').map(x => x.exception_date).sort()
    const deplacees = exceptions.filter(x => x.type === 'moved' && /^\d{4}-\d{2}-\d{2}$/.test(x.new_date || ''))
    const communes = lignesCommunes(ev, { uid: idUid(), dtstamp, site, urlAgenda })
    const maitre = [
      'BEGIN:VEVENT',
      ...communes.slice(0, 2),
      h.dtstart,
      h.dtend,
      rrule,
      ...annulees.map(h.exdate),
      ...communes.slice(2),
      'END:VEVENT',
    ]
    // Occurrence déplacée : même UID, RECURRENCE-ID = date d'origine.
    const deplacements = deplacees.map((x) => {
      const hd = horaires(ev, x.new_date)
      return [
        'BEGIN:VEVENT',
        ...communes.slice(0, 2),
        h.recurrenceId(x.exception_date),
        hd.dtstart,
        hd.dtend,
        ...communes.slice(2),
        'END:VEVENT',
      ]
    })
    return [maitre, ...deplacements]
  }

  // Pas d'équivalent RRULE : occurrences individuelles (annulations et
  // déplacements déjà appliqués par expandPastRecurring).
  const debutFenetre = new Date(`${borneBasse}T00:00:00`)
  const finFenetre = new Date(`${aujourdhui}T00:00:00`)
  finFenetre.setMonth(finFenetre.getMonth() + HORIZON_OCCURRENCES_MOIS)
  return expandPastRecurring(ev, debutFenetre, finFenetre).map((occ) => {
    const jour = isoDay(occ.date)
    const h = horaires(ev, jour)
    const communes = lignesCommunes(ev, { uid: idUid(`-${fmtJour(jour)}`), dtstamp, site, urlAgenda })
    return ['BEGIN:VEVENT', ...communes.slice(0, 2), h.dtstart, h.dtend, ...communes.slice(2), 'END:VEVENT']
  })
}

/**
 * Calendrier complet à partir de la réponse brute du Worker
 * (`/api/church-events?include_exceptions=1&size=100`).
 */
export function genererIcs(evenements, { now = new Date(), site = 'https://www.cieuxouverts.bzh', agenda = AGENDA_CIEUX_OUVERTS } = {}) {
  const base = String(site).replace(/\/+$/, '')
  const dtstamp = fmtUtc(new Date(Math.floor(now.getTime() / 1000) * 1000))
  const lignes = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eglise Cieux Ouverts//Agenda//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Église Cieux Ouverts',
    `X-WR-CALDESC:${echapper(`Événements de l'église Cieux Ouverts à Morlaix — ${base}/agenda`)}`,
    `X-WR-TIMEZONE:${TZID}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
    ...VTIMEZONE,
  ]
  for (const ev of evenements || []) {
    if (!ev || !ev.id || !/^\d{4}-\d{2}-\d{2}$/.test(ev.start_date || '')) continue
    if (!visibleSur(agendaDe(ev), agenda)) continue
    for (const bloc of vevents(ev, { now, site: base, dtstamp })) lignes.push(...bloc)
  }
  lignes.push('END:VCALENDAR')
  return lignes.map(plier).join('\r\n') + '\r\n'
}

/**
 * Adresses d'abonnement affichées sur /agenda : `webcal://` ouvre
 * l'application d'agenda de l'appareil (Apple Calendrier, Outlook…), Google
 * Agenda prend l'adresse du flux dans `cid`.
 */
export function liensAbonnement(site = 'https://www.cieuxouverts.bzh') {
  const https = `${String(site).replace(/\/+$/, '')}/agenda.ics`
  const webcal = https.replace(/^https?:\/\//, 'webcal://')
  return { https, webcal, google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}` }
}
