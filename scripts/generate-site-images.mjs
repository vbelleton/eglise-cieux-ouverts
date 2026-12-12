// Liste des images fournies avec le site (dossier public/), affichées dans
// l'onglet « Images du site » de la médiathèque. Cloudflare Pages n'a pas de
// système de fichiers à l'exécution : la liste est donc figée dans
// utils/siteImages.json. À relancer après tout ajout d'image dans public/ :
//   node scripts/generate-site-images.mjs
// (tests/unit/image-library.spec.ts échoue si le fichier est périmé.)
// Les fonds de modèles d'affiches (public/affiches/modeles/, sans date ni
// heure) sont exclus : seul le générateur d'affiches de l'agenda s'en sert.
// Les écrans de démarrage iPhone (public/demarrage/) aussi : iOS seul les lit.
import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { VERSIONS_WEBP } from '../utils/imagesWebp.js'

const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = join(racine, 'public')
const EXT = /\.(png|jpe?g|webp|gif|svg)$/i

function parcourir(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom)
    return statSync(chemin).isDirectory() ? parcourir(chemin) : [chemin]
  })
}

export function listerImagesDuSite() {
  return parcourir(publicDir)
    .map(f => '/' + relative(publicDir, f).split('\\').join('/'))
    .filter(f => EXT.test(f) && !/^\/favicon/.test(f) && !/^\/test-/.test(f) && !/^\/affiches\/modeles\//.test(f) && !/^\/demarrage\//.test(f))
    // Versions WebP d'images existantes (utils/imagesWebp.js) : doublons.
    .filter(f => !VERSIONS_WEBP.has(f))
    // Pages du magazine : gérées par scripts/ajouter-magazine.mjs, pas des
    // images à réutiliser dans les blocs.
    .filter(f => !f.startsWith('/magazines/'))
    .sort()
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(racine, 'utils/siteImages.json'), JSON.stringify(listerImagesDuSite(), null, 2) + '\n')
}
