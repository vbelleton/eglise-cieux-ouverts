import { getFirestoreConfig, getAccessToken, getFirestoreDoc, parseFirestoreDoc, setFirestoreDoc } from '../utils/firebase'
import { choisirLogoEnTete, valeurLogoEnTete } from '../../utils/logoEnTete.js'

// Dernier menu lu avec succès dans cet isolat. Sur un isolat froid, la lecture
// Firestore échoue parfois : l'en-tête rendu côté serveur n'avait alors aucun
// menu, et ses liens restaient masqués jusqu'au chargement complet du JS
// (plusieurs secondes sur téléphone). On ressert la dernière copie connue.
let dernierMenu: { menuItems: any; menuBgImage: string; logoEnTete: any } | null = null

export default defineEventHandler(async (event) => {
  // En mode test, sert le mock RAM — le menu réel de production ne doit
  // jamais être lu/écrit pendant un run de tests ou une session de dev mockée
  const isTest = process.env.NODE_ENV === 'test' || process.env.PW_TEST === '1' || process.env.TEST_ENV === '1'
  if (isTest) {
    const { getMenuMock } = await import('../utils/firestore-mock.js')
    return getMenuMock()
  }

  const config_ = getFirestoreConfig(event)
  if (!config_) {
    throw createError({ statusCode: 500, message: 'Firestore non configuré' })
  }
  try {
    const accessToken = await getAccessToken(config_.clientEmail, config_.privateKey)
    const doc = await getFirestoreDoc(config_.projectId, accessToken, 'settings', 'menu')
    const data = doc ? parseFirestoreDoc(doc) : null
    // Choix du logo : si la copie de settings/config manque dans settings/menu
    // (menu enregistré avant qu'elle existe), on la lit à la source et on la
    // recopie une fois pour toutes. Une lecture de plus seulement ce jour-là.
    let logoEnTete = valeurLogoEnTete(data?.logoEnTete)
    if (!logoEnTete) {
      let config: Record<string, any> | null = null
      let lectureOk = true
      try {
        const docConfig = await getFirestoreDoc(config_.projectId, accessToken, 'settings', 'config')
        config = docConfig ? parseFirestoreDoc(docConfig) : null
      } catch { lectureOk = false /* on retombe sur « symbole » */ }
      const choix = choisirLogoEnTete(data, config, lectureOk)
      logoEnTete = choix.logo
      if (choix.copier) {
        try {
          await setFirestoreDoc(config_.projectId, accessToken, 'settings', 'menu', { logoEnTete }, ['logoEnTete'])
        } catch { /* la copie sera retentée à la prochaine visite */ }
      }
    }
    if (!doc) return { menuItems: null, menuBgImage: '', logoEnTete }
    // `logoEnTete` (choix du logo de l'en-tête, réglé dans ⚙️ Config) est rangé
    // ici, avec le menu, parce que l'en-tête lit déjà /api/menu à chaque page :
    // le lire depuis /api/settings coûterait un appel de fonction de plus par
    // page vue sur le quota Cloudflare. Copie de settings/config, tenue à jour
    // par PUT /api/settings (voir index.put.ts).
    dernierMenu = {
      menuItems: data?.menuItems || null,
      menuBgImage: data?.menuBgImage || '',
      logoEnTete,
    }
    return dernierMenu
  } catch (err: any) {
    if (dernierMenu) {
      console.warn('[menu] lecture Firestore échouée, dernière copie servie :', err?.message || err)
      return dernierMenu
    }
    throw createError({ statusCode: 500, message: `Erreur chargement menu: ${err.message || err}` })
  }
})
