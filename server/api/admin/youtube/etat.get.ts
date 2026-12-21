import { requireAdmin } from '../../../utils/firebase-admin'
import { indexer, configOAuth } from '../../../utils/youtube-chaine'

// État de la chaîne connectée et de la récupération des sous-titres (⚙ Config).
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  try {
    return await indexer(event, 0)
  } catch (err: any) {
    // configure : la vraie valeur, sinon ⚙ Config affiche « à régler dans
    // Cloudflare » pour n'importe quelle panne (jeton Google refusé, réseau…).
    return { configure: configOAuth().configure, connecte: false, traitees: 0, avecParoles: 0, restantes: 0, pauseQuota: null, derniereErreur: String(err?.message || err).slice(0, 300) }
  }
})
