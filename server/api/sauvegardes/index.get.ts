import { requireSuperAdmin } from '../../utils/firebase-admin'
import { listeSauvegardes, sauvegardeEnCours } from '../../utils/sauvegarde'
import { getCoffre } from '../../utils/sauvegarde-sources'

export default defineEventHandler(async (event) => {
  await requireSuperAdmin(event)
  const coffre = getCoffre(event)
  return { sauvegardes: await listeSauvegardes(coffre), enCours: await sauvegardeEnCours(coffre) }
})
