import { requireSuperAdmin } from '../../utils/firebase-admin'
import { exporterSauvegarde } from '../../utils/sauvegarde'
import { getCoffre } from '../../utils/sauvegarde-sources'

// Téléchargement d'une sauvegarde complète (fichier JSON). Réservé au rôle
// admin : elle contient aussi les messages de contact et la liste des comptes.
export default defineEventHandler(async (event) => {
  await requireSuperAdmin(event)
  const id = getRouterParam(event, 'id') || ''
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/.test(id)) throw createError({ statusCode: 400, message: 'Identifiant de sauvegarde invalide' })
  const contenu = await exporterSauvegarde(getCoffre(event), id)
  if (contenu === null) throw createError({ statusCode: 404, message: 'Sauvegarde introuvable' })
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  setResponseHeader(event, 'content-disposition', `attachment; filename="sauvegarde-site-${id}.json"`)
  return contenu
})
