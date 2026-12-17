import { test, expect } from '@playwright/test'
import { crc32 } from 'node:zlib'
import {
  COLONNES_INSCRITS, formaterDate, rechercherInscrits, trierParDateDecroissante, trierParDateCroissante,
  lignesInscrits, construireCsv, celluleCsv, nomFichier, decouperAdresse, codePostalEtVille,
} from '../../utils/inscritsAlpha.js'
import { construireXlsx, nomColonne } from '../../utils/xlsxMinimal.js'

// Données fictives uniquement.
const inscrit = (over: Record<string, string> = {}) => ({
  date: '2026-12-10T09:30:00.000Z', parcours: 'Parcours Alpha', prenom: 'Camille', nom: 'Test',
  email: 'camille@example.com', telephone: '0612345678', adresse: '1 rue de Test, 29600 Morlaix',
  allergies: '', message: '', ...over,
})

const LISTE = [
  inscrit({ date: '2026-12-01T10:00:00.000Z', prenom: 'Zoé', nom: 'Ancienne', email: 'zoe@example.com', telephone: '06 98 76 54 32' }),
  inscrit({ date: '2026-12-15T10:00:00.000Z', prenom: 'Élodie', nom: 'Récente', email: 'elodie@example.com' }),
  inscrit({ date: '2026-12-08T10:00:00.000Z', prenom: 'Marc', nom: 'Milieu', email: 'marc@example.net', telephone: '+33 7 11 22 33 44' }),
]

test.describe('utils/inscritsAlpha — tri, recherche, dates', () => {
  test('tri : décroissant par défaut, croissant pour les exports', () => {
    expect(trierParDateDecroissante(LISTE).map(m => m.prenom)).toEqual(['Élodie', 'Marc', 'Zoé'])
    expect(trierParDateCroissante(LISTE).map(m => m.prenom)).toEqual(['Zoé', 'Marc', 'Élodie'])
    // Le tableau d'origine n'est pas modifié.
    expect(LISTE[0].prenom).toBe('Zoé')
  })

  test('recherche par nom (sans accents ni casse), e-mail et téléphone', () => {
    expect(rechercherInscrits(LISTE, 'elodie').map(m => m.nom)).toEqual(['Récente'])
    expect(rechercherInscrits(LISTE, 'ÉLODIE RÉC').map(m => m.nom)).toEqual(['Récente'])
    expect(rechercherInscrits(LISTE, 'récente élodie').map(m => m.nom)).toEqual(['Récente'])
    expect(rechercherInscrits(LISTE, 'example.net').map(m => m.prenom)).toEqual(['Marc'])
    // Téléphone saisi sans les espaces de l'enregistrement, et inversement.
    expect(rechercherInscrits(LISTE, '0698765').map(m => m.prenom)).toEqual(['Zoé'])
    expect(rechercherInscrits(LISTE, '06 98 76').map(m => m.prenom)).toEqual(['Zoé'])
    expect(rechercherInscrits(LISTE, '07 11 22').map(m => m.prenom)).toEqual(['Marc'])
    expect(rechercherInscrits(LISTE, 'introuvable')).toEqual([])
    expect(rechercherInscrits(LISTE, '   ')).toHaveLength(3)
  })

  test('date affichée à l\'heure de Morlaix, quel que soit le fuseau de l\'appareil', () => {
    // 09:30 UTC = 10:30 à Morlaix en décembre.
    expect(formaterDate('2026-12-10T09:30:00.000Z')).toContain('10:30:00')
    expect(formaterDate('')).toBe('')
    expect(formaterDate('pas une date')).toBe('')
  })

  test('nom de fichier : jour calendaire de Morlaix (pas la veille UTC)', () => {
    // 23:30 UTC le 16 = 00:30 le 17 à Morlaix.
    expect(nomFichier('csv', new Date('2026-12-16T23:30:00.000Z'))).toBe('inscrits-alpha-2026-12-17.csv')
    expect(nomFichier('xlsx', new Date('2026-12-16T12:00:00.000Z'))).toBe('inscrits-alpha-2026-12-16.xlsx')
  })
})

test.describe('utils/inscritsAlpha — code postal et ville', () => {
  test('lus dans l\'adresse libre, rien n\'est deviné', () => {
    const cas: [string, string, string][] = [
      ['12 rue des Lilas, 29600 Morlaix', '29600', 'Morlaix'],
      ['12 rue des Lilas 29600 Morlaix', '29600', 'Morlaix'],
      ['3 quai de Léon, Morlaix 29600', '29600', 'Morlaix'],
      ['3 quai de Léon\n29600 Plourin-lès-Morlaix, France', '29600', 'Plourin-lès-Morlaix'],
      ['27 route de Plourin - 29600 SAINT-MARTIN-DES-CHAMPS', '29600', 'SAINT-MARTIN-DES-CHAMPS'],
      ['1 rue X, 01000 Bourg-en-Bresse', '01000', 'Bourg-en-Bresse'],
      ['29600', '29600', ''],
      ['29600 Morlaix (Finistère)', '29600', 'Morlaix (Finistère)'],
      ['12345 rue du Test, 29600 Morlaix', '29600', 'Morlaix'],
      ['1 rue de Test, Morlaix', '', ''],
      ['Morlaix', '', ''],
      ['', '', ''],
    ]
    for (const [adresse, codePostal, ville] of cas) {
      expect(decouperAdresse(adresse), adresse).toEqual({ codePostal, ville })
    }
    expect(decouperAdresse(undefined as any)).toEqual({ codePostal: '', ville: '' })
  })

  test('code postal et ville saisis priment sur l\'adresse, sinon lus dans l\'adresse', () => {
    expect(codePostalEtVille({ adresse: '5 rue Neuve', codePostal: '29200', ville: 'Brest' })).toEqual({ codePostal: '29200', ville: 'Brest' })
    expect(codePostalEtVille({ adresse: '12 rue des Lilas, 29600 Morlaix', ville: 'Morlaix' })).toEqual({ codePostal: '29600', ville: 'Morlaix' })
    expect(codePostalEtVille({ adresse: '12 rue des Lilas, 29600 Morlaix' })).toEqual({ codePostal: '29600', ville: 'Morlaix' })
    expect(codePostalEtVille({})).toEqual({ codePostal: '', ville: '' })
  })
})

test.describe('utils/inscritsAlpha — export CSV', () => {
  test('mêmes colonnes que l\'export historique, BOM, séparateur « ; », ordre chronologique', () => {
    const csv = construireCsv(LISTE)
    expect(csv.startsWith('\ufeff')).toBe(true)
    const lignes = csv.slice(1).split('\r\n')
    expect(lignes[0]).toBe(COLONNES_INSCRITS.map(c => `"${c}"`).join(';'))
    // Pas de colonne Parcours ; Code postal et Ville après l'adresse.
    expect(COLONNES_INSCRITS).toEqual(['Date', 'Prénom', 'Nom', 'E-mail', 'Téléphone', 'Adresse', 'Code postal', 'Ville', 'Allergies', 'Message'])
    expect(lignes).toHaveLength(4)
    expect(lignes[1]).toContain('"Zoé";"Ancienne"')
    expect(lignes[1]).toContain('"1 rue de Test, 29600 Morlaix";"29600";"Morlaix"')
    expect(lignes[3]).toContain('"Élodie";"Récente"')
  })

  test('guillemets doublés, retours à la ligne aplatis', () => {
    expect(celluleCsv('Il a dit "oui"\nà demain')).toBe('"Il a dit ""oui"" à demain"')
  })

  test('protection contre l\'injection de formules', () => {
    for (const dangereux of ['=1+1', '+33612345678', '-2+3', '@SUM(A1)', '=HYPERLINK("http://x","clic")', '\t=1+1']) {
      expect(celluleCsv(dangereux)).toBe(`"'${dangereux.replace(/"/g, '""')}"`)
    }
    expect(celluleCsv('Bonjour = ça va')).toBe('"Bonjour = ça va"')
    expect(celluleCsv('0612345678')).toBe('"0612345678"')
  })
})

// ─── Lecture d'un .xlsx (ZIP « stocké ») sans dépendance, pour vérifier le fichier produit ───
function lireZip(octets: Uint8Array) {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength)
  let fin = octets.length - 22
  expect(vue.getUint32(fin, true)).toBe(0x06054b50)
  const nombre = vue.getUint16(fin + 10, true)
  let pos = vue.getUint32(fin + 16, true)
  const fichiers: Record<string, string> = {}
  for (let i = 0; i < nombre; i++) {
    expect(vue.getUint32(pos, true)).toBe(0x02014b50)
    const crc = vue.getUint32(pos + 16, true)
    const taille = vue.getUint32(pos + 24, true)
    const nomLongueur = vue.getUint16(pos + 28, true)
    const decalage = vue.getUint32(pos + 42, true)
    const nom = new TextDecoder().decode(octets.subarray(pos + 46, pos + 46 + nomLongueur))
    // En-tête local : signature, mêmes tailles, données juste après le nom.
    expect(vue.getUint32(decalage, true)).toBe(0x04034b50)
    const debut = decalage + 30 + vue.getUint16(decalage + 26, true) + vue.getUint16(decalage + 28, true)
    const donnees = octets.subarray(debut, debut + taille)
    expect(crc32(donnees)).toBe(crc)
    fichiers[nom] = new TextDecoder().decode(donnees)
    pos += 46 + nomLongueur
  }
  return fichiers
}

test.describe('utils/xlsxMinimal — classeur Excel', () => {
  test('noms de colonnes Excel', () => {
    expect([0, 1, 25, 26, 27, 51, 52, 701, 702].map(nomColonne)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA'])
  })

  test('archive valide : les six parties, CRC corrects, XML bien formé', () => {
    const fichiers = lireZip(construireXlsx(COLONNES_INSCRITS, lignesInscrits(LISTE)))
    expect(Object.keys(fichiers).sort()).toEqual([
      '[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml',
    ])
    for (const [nom, xml] of Object.entries(fichiers)) {
      expect(xml.startsWith('<?xml'), nom).toBe(true)
      // Balises ouvrantes et fermantes équilibrées (contrôle simple, sans parseur XML).
      const ouvertes = (xml.match(/<[A-Za-z][^>]*>/g) || []).filter(b => !b.endsWith('/>')).length
      const fermees = (xml.match(/<\/[A-Za-z]+>/g) || []).length
      expect(ouvertes, nom).toBe(fermees)
    }
  })

  test('téléphone en texte (0 initial conservé), colonnes et lignes complètes', () => {
    const feuille = lireZip(construireXlsx(COLONNES_INSCRITS, lignesInscrits(LISTE)))['xl/worksheets/sheet1.xml']
    expect(feuille).toContain('<c r="E1" t="inlineStr" s="2"><is><t xml:space="preserve">Téléphone</t></is></c>')
    // Ordre chronologique : la 1re ligne est l'inscrite la plus ancienne (Zoé).
    expect(feuille).toContain('<c r="E2" t="inlineStr" s="1"><is><t xml:space="preserve">06 98 76 54 32</t></is></c>')
    expect(feuille).toContain('<c r="E4" t="inlineStr" s="1"><is><t xml:space="preserve">0612345678</t></is></c>')
    // Code postal en texte aussi (un 0 initial ne doit pas disparaître), puis la ville.
    expect(feuille).toContain('<c r="G2" t="inlineStr" s="1"><is><t xml:space="preserve">29600</t></is></c>')
    expect(feuille).toContain('<c r="H2" t="inlineStr" s="1"><is><t xml:space="preserve">Morlaix</t></is></c>')
    expect(feuille).toContain('<autoFilter ref="A1:J4"/>')
    // Jamais de nombre, jamais de formule.
    expect(feuille).not.toContain('<f>')
    expect(feuille).not.toMatch(/<c [^>]*t="n"/)
    expect(feuille).not.toMatch(/<v>/)
  })

  test('formules neutralisées (texte explicite + apostrophe protectrice) et XML échappé', () => {
    const lignes = [
      ['d', 'p', '=cmd|calc', '+1', '@SUM(1)', '-1', '01000', 'Bourg', '<script>alert("a")</script> & "q"', 'ligne1\r\nligne2\u0007fin'],
    ]
    const fichiers = lireZip(construireXlsx(COLONNES_INSCRITS, lignes))
    const feuille = fichiers['xl/worksheets/sheet1.xml']
    expect(feuille).toContain('<c r="C2" t="inlineStr" s="3"><is><t xml:space="preserve">=cmd|calc</t></is></c>')
    expect(feuille).toContain('<c r="D2" t="inlineStr" s="3">')
    expect(feuille).toContain('<c r="E2" t="inlineStr" s="3">')
    expect(feuille).toContain('<c r="F2" t="inlineStr" s="3">')
    expect(feuille).toContain('<c r="G2" t="inlineStr" s="1">')
    expect(feuille).toContain('&lt;script&gt;alert(&quot;a&quot;)&lt;/script&gt; &amp; &quot;q&quot;')
    expect(feuille).not.toContain('<script>')
    // Caractère de contrôle retiré (interdit en XML), saut de ligne conservé.
    expect(feuille).toContain('ligne1\nligne2fin')
    // Le style 3 porte bien quotePrefix.
    expect(fichiers['xl/styles.xml']).toMatch(/<xf [^>]*numFmtId="49"[^>]*quotePrefix="1"/)
  })

  test('feuille vide : en-têtes seuls, filtre cohérent', () => {
    const feuille = lireZip(construireXlsx(COLONNES_INSCRITS, []))['xl/worksheets/sheet1.xml']
    expect(feuille).toContain('<autoFilter ref="A1:J1"/>')
  })
})
