// Destinataires des notifications des formulaires publics (/api/contact).
//
// Le formulaire de contact écrit à « Emails de destination » (⚙️ Config,
// `contactEmails`). Une inscription au Parcours Alpha écrit aux mêmes, plus
// aux « Emails en plus pour les inscriptions Alpha » (`alphaEmails`) : des
// personnes qui suivent le parcours sans avoir à recevoir tous les messages
// de contact.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Texte libre ou tableau → adresses nettoyées, en minuscules, sans doublon.
export function listeEmails(valeur) {
  const brut = Array.isArray(valeur)
    ? valeur
    : typeof valeur === 'string' ? valeur.split(/[,;\n]/) : []
  return [...new Set(brut.map(e => String(e ?? '').trim().toLowerCase()).filter(Boolean))]
}

export function emailInvalide(liste) {
  return liste.find(e => !EMAIL_RE.test(e)) || null
}

// `config` : document settings/config déjà lu (champs à plat).
export function destinatairesNotification(config, estInscription) {
  const contact = config?.contactEmails?.length
    ? listeEmails(config.contactEmails)
    : listeEmails(config?.contactEmail ? [config.contactEmail] : [])
  if (!estInscription) return contact
  return [...new Set([...contact, ...listeEmails(config?.alphaEmails)])]
}
