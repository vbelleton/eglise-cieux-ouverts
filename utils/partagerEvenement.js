// Partager un événement de l'agenda : texte prêt à coller dans un SMS, et
// fichier .ics pour l'ajouter à l'agenda de son téléphone ou de son ordinateur.
// Tout se calcule dans le navigateur : aucun appel réseau, aucun quota.
import { isoDay } from './churchEvents.js'

const SITE = 'https://www.cieuxouverts.bzh'

/** Description en texte brut : balises retirées, retours à la ligne gardés. */
export function texteBrut(html) {
  if (!html || typeof html !== 'string') return ''
  return html
    .replace(/\\n/g, '\n')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')
    .trim()
}

function jourLong(date) {
  const t = new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function jourCourt(date) {
  const t = new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function plage(heure, fin) {
  if (!heure) return ''
  return fin ? `${heure} – ${fin}` : heure
}

/**
 * Texte lisible pour un SMS. `dates` : autres dates à venir (même forme que
 * `regrouperCartes`), `rythme` : « Chaque mardi », `lieuParDefaut` : repli.
 */
export function texteEvenement(evt, { dates = [], rythme = '', url = SITE + '/agenda' } = {}) {
  const lignes = [evt.titre]
  if (rythme) lignes.push(`🔁 ${rythme}`)
  if (evt.date) {
    let jour = `📅 ${jourLong(evt.date)}`
    if (evt.dateFin) jour += ` → ${jourLong(evt.dateFin)}`
    lignes.push(jour)
  }
  const h = plage(evt.heure, evt.fin)
  if (h) lignes.push(`🕙 ${h}`)
  if (evt.lieu) lignes.push(`📍 ${evt.lieu}`)
  if (dates.length > 1) {
    lignes.push('', 'Prochaines dates :')
    for (const d of dates.slice(0, 8)) lignes.push(`• ${jourCourt(d.date)}${d.heure ? ` à ${d.heure}` : ''}`)
  }
  const desc = texteBrut(evt.description)
  if (desc) lignes.push('', desc)
  if (evt.lien) lignes.push('', evt.lien)
  lignes.push('', `Église Cieux Ouverts · ${url}`)
  return lignes.join('\n')
}

/**
 * Texte des événements d'une semaine, jour après jour, pour un SMS.
 * `jours` : [{ date, events: [{ titre, heure, fin, lieu }] }] ; les jours sans
 * événement sont omis. Renvoie '' s'il n'y a rien.
 */
export function texteSemaine(jours, { url = SITE + '/agenda' } = {}) {
  const avec = (jours || []).filter(j => j.events && j.events.length)
  if (!avec.length) return ''
  const court = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
  const premier = jours[0].date
  const dernier = jours[jours.length - 1].date
  const lignes = [`📅 Cette semaine à l'Église Cieux Ouverts (du ${court(premier)} au ${court(dernier)})`]
  for (const j of avec) {
    lignes.push('', jourCourt(j.date))
    const tries = [...j.events].sort((a, b) => (minutes(a.heure) ?? -1) - (minutes(b.heure) ?? -1))
    for (const e of tries) {
      const h = plage(e.heure, e.fin)
      lignes.push(`• ${h ? h + ' · ' : ''}${e.titre}${e.lieu ? ' — ' + e.lieu : ''}`)
    }
  }
  lignes.push('', url)
  return lignes.join('\n')
}

// ---- Fichier .ics (RFC 5545) ----

const ECHAPPE = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

// Lignes de 75 octets au plus, suite précédée d'une espace.
function plier(ligne) {
  const enc = new TextEncoder()
  if (enc.encode(ligne).length <= 75) return ligne
  const morceaux = []
  let courant = ''
  for (const car of ligne) {
    const limite = morceaux.length ? 74 : 75
    if (enc.encode(courant + car).length > limite) { morceaux.push(courant); courant = car } else courant += car
  }
  morceaux.push(courant)
  return morceaux.join('\r\n ')
}

const sansTirets = (iso) => iso.replace(/-/g, '')
const pad = (n) => String(n).padStart(2, '0')

function minutes(h) {
  const m = /^(\d{1,2})\s*[h:H]\s*(\d{2})?/.exec(String(h || ''))
  return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null
}

function localIcs(jourIso, min) {
  const j = new Date(jourIso + 'T00:00:00')
  j.setMinutes(min)
  return `${isoDay(j).replace(/-/g, '')}T${pad(j.getHours())}${pad(j.getMinutes())}00`
}

const VTIMEZONE = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Paris',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE',
]

/**
 * Fichier .ics : une séance par date de `occurrences` (au plus 8), chacune
 * avec son heure. Sans heure : événement sur la journée. Heures de Paris.
 */
export function fichierIcs(evt, occurrences = [], { maintenant = new Date() } = {}) {
  const liste = (occurrences.length ? occurrences : [{ date: evt.date, heure: evt.heure, evt }]).slice(0, 8)
  const stamp = `${maintenant.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`
  const desc = texteBrut(evt.description)
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Eglise Cieux Ouverts//Agenda//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...VTIMEZONE]
  for (const o of liste) {
    const e = o.evt || evt
    const jour = isoDay(o.date)
    const heure = o.heure ?? e.heure
    const debut = minutes(heure)
    const lignes = ['BEGIN:VEVENT', `UID:${e.id ?? 'evt'}-${sansTirets(jour)}-${debut ?? 'j'}@cieuxouverts.bzh`, `DTSTAMP:${stamp}`]
    if (debut == null) {
      const finJour = e.dateFin ? new Date(e.dateFin) : new Date(jour + 'T00:00:00')
      finJour.setDate(finJour.getDate() + 1)
      lignes.push(`DTSTART;VALUE=DATE:${sansTirets(jour)}`, `DTEND;VALUE=DATE:${sansTirets(isoDay(finJour))}`)
    } else {
      let fin = minutes(e.fin)
      if (fin == null || fin <= debut) fin = debut + 60 // durée par défaut : 1 h
      lignes.push(`DTSTART;TZID=Europe/Paris:${localIcs(jour, debut)}`, `DTEND;TZID=Europe/Paris:${localIcs(jour, fin)}`)
    }
    lignes.push(`SUMMARY:${ECHAPPE(e.titre || evt.titre)}`)
    if (e.lieu || evt.lieu) lignes.push(`LOCATION:${ECHAPPE(e.lieu || evt.lieu)}`)
    const corps = [desc, evt.lien || '', `${SITE}/agenda`].filter(Boolean).join('\n\n')
    lignes.push(`DESCRIPTION:${ECHAPPE(corps)}`, `URL:${SITE}/agenda`, 'END:VEVENT')
    out.push(...lignes)
  }
  out.push('END:VCALENDAR')
  return out.map(plier).join('\r\n') + '\r\n'
}

export function nomFichierIcs(titre) {
  const base = String(titre || 'evenement').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 50)
  return `${base || 'evenement'}.ics`
}
