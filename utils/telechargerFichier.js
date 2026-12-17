// Déclenche le téléchargement d'un contenu généré dans le navigateur.
export function telechargerFichier(contenu, nom, type) {
  const url = URL.createObjectURL(new Blob([contenu], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Révoquer tout de suite peut interrompre le téléchargement sur Safari.
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
