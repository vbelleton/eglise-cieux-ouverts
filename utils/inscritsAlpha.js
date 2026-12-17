// Inscrits au Parcours Alpha : mise en forme, recherche, tri et export CSV,
// partagés par la page /inscrits-alpha et l'export de l'admin (📬 Messages).
// Pur JavaScript, sans accès au navigateur : testé en Node (tests/unit).

/** En-têtes des exports (CSV et Excel), dans cet ordre. */
export const COLONNES_INSCRITS = ['Date', 'Prénom', 'Nom', 'E-mail', 'Téléphone', 'Adresse', 'Code postal', 'Ville', 'Allergies', 'Message']

const FUSEAU = 'Europe/Paris'

/** « 17/12/2026 19:30:00 » — toujours à l'heure de Morlaix, quel que soit l'appareil. */
export function formaterDate(iso) {
  const d = new Date(iso)
  if (!iso || Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('fr-FR', { timeZone: FUSEAU })
}

function horodatage(m) {
  const t = new Date(m.date).getTime()
  return Number.isNaN(t) ? 0 : t
}

/** Plus récents d'abord (affichage par défaut de la page). */
export function trierParDateDecroissante(inscrits) {
  return [...inscrits].sort((a, b) => horodatage(b) - horodatage(a))
}

/** Ordre chronologique : celui des exports, le premier inscrit en tête. */
export function trierParDateCroissante(inscrits) {
  return [...inscrits].sort((a, b) => horodatage(a) - horodatage(b))
}

// Chiffres d'un numéro, en notation française : « +33 7 11 22 33 44 » et
// « 0033711223344 » deviennent « 0711223344 », pour qu'une recherche en « 07… »
// retrouve un numéro saisi avec l'indicatif du pays.
function chiffresTelephone(texte) {
  const chiffres = String(texte ?? '').replace(/\D/g, '')
  if (chiffres.startsWith('0033') && chiffres.length >= 13) return '0' + chiffres.slice(4)
  if (chiffres.startsWith('33') && chiffres.length >= 11) return '0' + chiffres.slice(2)
  return chiffres
}

function sansAccents(texte) {
  return String(texte ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr')
}

/**
 * Recherche par nom, e-mail ou téléphone, sans tenir compte des majuscules ni
 * des accents. Le téléphone se cherche aussi sans espaces ni points : « 06 12 »
 * trouve « 0612345678 ».
 */
export function rechercherInscrits(inscrits, terme) {
  const t = sansAccents(terme).trim()
  if (!t) return inscrits
  const chiffres = chiffresTelephone(t)
  return inscrits.filter((m) => {
    const nom = sansAccents(`${m.prenom} ${m.nom}`)
    const nomInverse = sansAccents(`${m.nom} ${m.prenom}`)
    if (nom.includes(t) || nomInverse.includes(t) || sansAccents(m.email).includes(t)) return true
    const tel = String(m.telephone ?? '')
    if (sansAccents(tel).includes(t)) return true
    return chiffres.length >= 3 && chiffresTelephone(tel).includes(chiffres)
  })
}

/** Valeurs saisies dans l'inscription ; à défaut (anciennes inscriptions), lues dans l'adresse. */
export function codePostalEtVille(m) {
  const cp = String(m?.codePostal || '').trim()
  const vi = String(m?.ville || '').trim()
  if (cp && vi) return { codePostal: cp, ville: vi }
  const lu = decouperAdresse(m?.adresse)
  return { codePostal: cp || lu.codePostal, ville: vi || lu.ville }
}


/**
 * Code postal et ville lus dans l'adresse saisie (un seul champ libre dans le
 * formulaire) : « 12 rue des Lilas, 29600 Morlaix » → 29600 / Morlaix ;
 * « 3 quai de Léon, Morlaix 29600 » → 29600 / Morlaix. Ce que l'adresse ne
 * contient pas reste vide : rien n'est deviné. L'adresse d'origine est toujours
 * conservée telle quelle dans sa propre colonne.
 */
export function decouperAdresse(adresse) {
  const texte = String(adresse ?? '').replace(/\s+/g, ' ').trim()
  const codes = [...texte.matchAll(/(?<!\d)(\d{5})(?!\d)/g)]
  if (!codes.length) return { codePostal: '', ville: '' }
  const dernier = codes[codes.length - 1]
  const nettoyer = t => t.replace(/^[\s,;:\-–—/]+|[\s,;:\-–—/]+$/g, '').replace(/\s*\bfrance\b\s*$/i, '').replace(/[\s,;\-–—]+$/g, '')
  // Après le code postal (« 29600 Morlaix »), sinon avant (« Morlaix 29600 »).
  let ville = nettoyer(texte.slice(dernier.index + 5)).split(/[,;]/)[0].trim()
  if (!ville) {
    const avant = nettoyer(texte.slice(0, dernier.index))
    ville = avant.includes(',') ? avant.slice(avant.lastIndexOf(',') + 1).trim() : ''
    if (!ville && /^[^\d]+$/.test(avant)) ville = avant
  }
  return { codePostal: dernier[1], ville }
}

/** Lignes de données (sans en-tête) dans l'ordre de COLONNES_INSCRITS. */
export function lignesInscrits(inscrits) {
  return trierParDateCroissante(inscrits).map((m) => {
    const { codePostal, ville } = codePostalEtVille(m)
    return [
      formaterDate(m.date), m.prenom, m.nom, m.email, m.telephone, m.adresse, codePostal, ville, m.allergies, m.message,
    ].map(v => String(v ?? ''))
  })
}

// Un tableur exécute comme une formule toute cellule qui commence par = + - @
// (ou une tabulation / un retour chariot) : le formulaire est public, ce texte
// est choisi par n'importe qui. Elles sont préfixées d'une apostrophe.
const DEBUT_DE_FORMULE = /^[=+\-@\t\r]/

export function neutraliserFormule(texte) {
  return DEBUT_DE_FORMULE.test(texte) ? "'" + texte : texte
}

export function celluleCsv(valeur) {
  const t = neutraliserFormule(String(valeur ?? '').replace(/\r?\n/g, ' '))
  return `"${t.replace(/"/g, '""')}"`
}

/**
 * CSV séparé par « ; » avec BOM : s'ouvre correctement dans Excel en français.
 * (Excel y lit un téléphone comme un nombre et retire le 0 initial : pour le
 * conserver, utiliser l'export Excel .xlsx, où il est écrit en texte.)
 */
export function construireCsv(inscrits) {
  const lignes = [COLONNES_INSCRITS, ...lignesInscrits(inscrits)]
  return '\ufeff' + lignes.map(l => l.map(celluleCsv).join(';')).join('\r\n')
}

export function nomFichier(extension, maintenant = new Date()) {
  // Jour calendaire à Morlaix (jamais toISOString().slice(0, 10) : veille possible, voir CLAUDE.md).
  const jour = maintenant.toLocaleDateString('sv-SE', { timeZone: FUSEAU })
  return `inscrits-alpha-${jour}.${extension}`
}
