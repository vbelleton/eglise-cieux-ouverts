// Versions WebP des images lourdes de public/. Les fichiers d'origine gardent
// leur nom (les adresses sont figées dans le contenu Firestore et dans
// BLOCK_TYPES) ; l'affichage propose la version WebP au navigateur et garde
// l'original en repli (<picture>, image-set).
const WEBP = {
  // 876 Ko en PNG → 30 Ko en WebP (photo de ciel, écart invisible).
  '/foule-croix.png': '/foule-croix.webp',
}

export function versionWebp(src) {
  return WEBP[String(src || '')] || null
}

/** Les versions WebP elles-mêmes (exclues de la médiathèque : ce sont des doublons). */
export const VERSIONS_WEBP = new Set(Object.values(WEBP))
