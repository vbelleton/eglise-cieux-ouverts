import { etapeSauvegarde } from '../../utils/sauvegarde'
import { getCoffre, getSourceFirestore } from '../../utils/sauvegarde-sources'

// Sauvegarde hebdomadaire, appelée en boucle par .github/workflows/sauvegarde.yml
// jusqu'à `termine: true`. Sans authentification, et c'est voulu : l'appel ne
// fait rien si la dernière sauvegarde a moins de 6 jours, sauf poursuivre une
// sauvegarde déjà commencée. Il ne renvoie aucun contenu, seulement l'avancement.
export default defineEventHandler(async (event) => {
  try {
    const r = await etapeSauvegarde(getCoffre(event), getSourceFirestore(event))
    return { termine: r.termine, inutile: r.inutile || false, id: r.id, restantes: r.restantes ?? 0, documents: r.documents ?? r.resume?.documents ?? 0 }
  } catch (e: any) {
    if (e?.statusCode) throw e
    console.error('Sauvegarde : étape échouée', e)
    throw createError({ statusCode: 502, message: `Sauvegarde : étape échouée (${e?.message || e})` })
  }
})
