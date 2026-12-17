// Écriture d'un classeur Excel (.xlsx) sans dépendance : un .xlsx est une
// archive ZIP de quelques fichiers XML. Une seule feuille, texte uniquement.
//
// Chaque cellule est écrite en chaîne explicite (`t="inlineStr"`) avec le
// format « Texte » : un téléphone garde son 0 initial et une cellule qui
// commence par = + - @ n'est jamais évaluée comme une formule. Celles-ci
// reçoivent en plus `quotePrefix`, qui la garde en texte même si on la modifie
// ensuite dans Excel (équivalent de l'apostrophe saisie à la main).
//
// Chargé à la demande (import dynamique au clic sur « Excel ») : inutile au
// reste de la page.

const encodeur = new TextEncoder()

// ─── ZIP (méthode « stockée », sans compression : les fichiers sont minuscules) ───

let TABLE_CRC = null
function crc32(octets) {
  if (!TABLE_CRC) {
    TABLE_CRC = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      TABLE_CRC[n] = c >>> 0
    }
  }
  let crc = 0xffffffff
  for (let i = 0; i < octets.length; i++) crc = TABLE_CRC[(crc ^ octets[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

export function construireZip(fichiers, maintenant = new Date()) {
  const annee = Math.max(1980, maintenant.getFullYear())
  const dosDate = ((annee - 1980) << 9) | ((maintenant.getMonth() + 1) << 5) | maintenant.getDate()
  const dosHeure = (maintenant.getHours() << 11) | (maintenant.getMinutes() << 5) | (maintenant.getSeconds() >> 1)

  const morceaux = []
  const annuaire = []
  let decalage = 0

  for (const { nom, contenu } of fichiers) {
    const nomOctets = encodeur.encode(nom)
    const donnees = typeof contenu === 'string' ? encodeur.encode(contenu) : contenu
    const crc = crc32(donnees)

    const entete = new DataView(new ArrayBuffer(30))
    entete.setUint32(0, 0x04034b50, true)
    entete.setUint16(4, 20, true) // version requise
    entete.setUint16(6, 0x0800, true) // noms en UTF-8
    entete.setUint16(8, 0, true) // méthode : stockée
    entete.setUint16(10, dosHeure, true)
    entete.setUint16(12, dosDate, true)
    entete.setUint32(14, crc, true)
    entete.setUint32(18, donnees.length, true)
    entete.setUint32(22, donnees.length, true)
    entete.setUint16(26, nomOctets.length, true)
    entete.setUint16(28, 0, true)
    morceaux.push(new Uint8Array(entete.buffer), nomOctets, donnees)

    const central = new DataView(new ArrayBuffer(46))
    central.setUint32(0, 0x02014b50, true)
    central.setUint16(4, 20, true)
    central.setUint16(6, 20, true)
    central.setUint16(8, 0x0800, true)
    central.setUint16(10, 0, true)
    central.setUint16(12, dosHeure, true)
    central.setUint16(14, dosDate, true)
    central.setUint32(16, crc, true)
    central.setUint32(20, donnees.length, true)
    central.setUint32(24, donnees.length, true)
    central.setUint16(28, nomOctets.length, true)
    central.setUint32(42, decalage, true)
    annuaire.push(new Uint8Array(central.buffer), nomOctets)

    decalage += 30 + nomOctets.length + donnees.length
  }

  const tailleAnnuaire = annuaire.reduce((t, m) => t + m.length, 0)
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true)
  fin.setUint16(8, fichiers.length, true)
  fin.setUint16(10, fichiers.length, true)
  fin.setUint32(12, tailleAnnuaire, true)
  fin.setUint32(16, decalage, true)

  const tout = [...morceaux, ...annuaire, new Uint8Array(fin.buffer)]
  const resultat = new Uint8Array(tout.reduce((t, m) => t + m.length, 0))
  let pos = 0
  for (const m of tout) {
    resultat.set(m, pos)
    pos += m.length
  }
  return resultat
}

// ─── Classeur ───

const ESPACE_NOMS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const LIMITE_CELLULE = 32767 // longueur maximale d'une cellule Excel
const CARACTERES_INTERDITS_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g
const DEBUT_DE_FORMULE = /^[=+\-@\t\r]/

function echapperXml(texte) {
  return texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function nettoyer(valeur) {
  let t = String(valeur ?? '').replace(/\r\n?/g, '\n').replace(CARACTERES_INTERDITS_XML, '')
  if (typeof t.toWellFormed === 'function') t = t.toWellFormed()
  return t.slice(0, LIMITE_CELLULE)
}

/** « A », « B », … « Z », « AA » : nom de colonne Excel (index à partir de 0). */
export function nomColonne(index) {
  let n = index + 1
  let nom = ''
  while (n > 0) {
    const reste = (n - 1) % 26
    nom = String.fromCharCode(65 + reste) + nom
    n = Math.floor((n - 1) / 26)
  }
  return nom
}

// Styles : 0 = défaut, 1 = texte, 2 = en-tête en gras, 3 = texte à apostrophe protectrice.
const STYLE_TEXTE = 1
const STYLE_ENTETE = 2
const STYLE_TEXTE_PROTEGE = 3

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="${ESPACE_NOMS}">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1" quotePrefix="1"><alignment vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

function cellule(colonne, ligne, valeur, style) {
  const texte = echapperXml(nettoyer(valeur))
  return `<c r="${nomColonne(colonne)}${ligne}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${texte}</t></is></c>`
}

/**
 * @param {string[]} entetes
 * @param {string[][]} lignes
 * @param {{ nomFeuille?: string, largeurs?: number[] }} [options]
 * @returns {Uint8Array} contenu du fichier .xlsx
 */
export function construireXlsx(entetes, lignes, options = {}) {
  const nomFeuille = echapperXml(nettoyer(options.nomFeuille || 'Inscrits')).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Feuille1'
  const largeurs = options.largeurs || []

  const rangees = []
  rangees.push(`<row r="1">${entetes.map((e, c) => cellule(c, 1, e, STYLE_ENTETE)).join('')}</row>`)
  lignes.forEach((ligne, i) => {
    const r = i + 2
    const cellules = entetes.map((_, c) => {
      const valeur = nettoyer(ligne[c])
      return cellule(c, r, valeur, DEBUT_DE_FORMULE.test(valeur) ? STYLE_TEXTE_PROTEGE : STYLE_TEXTE)
    })
    rangees.push(`<row r="${r}">${cellules.join('')}</row>`)
  })

  const colonnes = largeurs.length
    ? `<cols>${largeurs.map((l, c) => `<col min="${c + 1}" max="${c + 1}" width="${l}" customWidth="1"/>`).join('')}</cols>`
    : ''
  const derniere = `${nomColonne(entetes.length - 1)}${lignes.length + 1}`

  const feuille = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${ESPACE_NOMS}">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${colonnes}
<sheetData>${rangees.join('')}</sheetData>
<autoFilter ref="A1:${derniere}"/>
</worksheet>`

  const classeur = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${ESPACE_NOMS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${nomFeuille}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`

  return construireZip([
    {
      nom: '[Content_Types].xml',
      contenu: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    },
    {
      nom: '_rels/.rels',
      contenu: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    { nom: 'xl/workbook.xml', contenu: classeur },
    {
      nom: 'xl/_rels/workbook.xml.rels',
      contenu: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    { nom: 'xl/styles.xml', contenu: STYLES },
    { nom: 'xl/worksheets/sheet1.xml', contenu: feuille },
  ])
}

export const TYPE_MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
