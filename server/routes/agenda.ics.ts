// Flux iCalendar public de l'agenda : https://www.cieuxouverts.bzh/agenda.ics
// (abonnement Google Agenda / Apple Calendrier / Outlook, bouton sur /agenda).
//
// Généré à chaque demande depuis le Worker eglise-app : un événement ajouté,
// modifié ou annulé dans l'admin apparaît sans rien régénérer, au délai de
// cache près (copie gardée 5 min par isolat + `max-age` 1 h côté client ; les
// agendas abonnés relisent de toute façon à leur rythme, plusieurs heures
// chez Google).
//
// Si le Worker ne répond pas : 503, JAMAIS un calendrier vide — un agenda
// abonné qui recevrait un flux vide effacerait tous les événements chez
// l'abonné ; sur une erreur, il garde sa dernière copie.
import { genererIcs } from '~/utils/agendaIcs.js'
import { fetchWithTimeout } from '~/server/utils/http'

const COPIE_MS = 5 * 60 * 1000
let copie: { t: number, corps: string } | null = null

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    'access-control-allow-origin': '*',
  })
  if (copie && Date.now() - copie.t < COPIE_MS) return envoyer(event, copie.corps)

  const config = useRuntimeConfig()
  const apiUrl = String(config.public.apiUrl || 'https://eglise-app.belletonv.workers.dev').replace(/\/+$/, '')
  const site = String(config.public.SITE_URL || 'https://www.cieuxouverts.bzh').replace(/\/+$/, '')
  let liste: unknown
  try {
    const res = await fetchWithTimeout(`${apiUrl}/api/church-events?include_exceptions=1&size=100`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    liste = await res.json()
    if (!Array.isArray(liste)) throw new Error('réponse inattendue')
  } catch (e) {
    console.error('agenda.ics :', e)
    setResponseHeaders(event, { 'cache-control': 'no-store', 'retry-after': '600' })
    setResponseStatus(event, 503)
    return 'Agenda momentanément indisponible.'
  }

  const corps = genererIcs(liste, { now: new Date(), site })
  copie = { t: Date.now(), corps }
  return envoyer(event, corps)
})

function envoyer(event: any, corps: string) {
  setResponseHeaders(event, {
    'content-type': 'text/calendar; charset=utf-8',
    'content-disposition': 'inline; filename="cieux-ouverts.ics"',
    'cache-control': 'public, max-age=3600',
  })
  return corps
}
