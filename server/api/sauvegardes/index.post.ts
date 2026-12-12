import { requireSuperAdmin } from '../../utils/firebase-admin'
import { etapeSauvegarde } from '../../utils/sauvegarde'
import { getCoffre, getSourceFirestore } from '../../utils/sauvegarde-sources'

// « Sauvegarder maintenant » depuis l'admin : une étape par appel, l'écran
// rappelle jusqu'à `termine: true` (voir server/utils/sauvegarde.ts).
export default defineEventHandler(async (event) => {
  await requireSuperAdmin(event)
  try {
    return await etapeSauvegarde(getCoffre(event), getSourceFirestore(event), { force: true })
  } catch (e: any) {
    if (e?.statusCode) throw e
    console.error('Sauvegarde : étape échouée', e)
    throw createError({ statusCode: 502, message: `Sauvegarde : étape échouée (${e?.message || e})` })
  }
})
