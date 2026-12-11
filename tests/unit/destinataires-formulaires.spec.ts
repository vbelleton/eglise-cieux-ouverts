import { test, expect } from '@playwright/test'
import { destinatairesNotification, listeEmails, emailInvalide } from '../../utils/destinatairesFormulaires.js'

// Une inscription au Parcours Alpha part aux emails de contact ET aux
// « Emails en plus pour les inscriptions Alpha » ; un message de contact
// ordinaire, jamais à ces derniers.

const config = {
  contactEmails: ['contact@eglise.fr', 'pasteur@eglise.fr'],
  alphaEmails: ['alpha@exemple.fr', 'Pasteur@eglise.fr'],
}

test('inscription Alpha : contacts + emails Alpha, sans doublon', () => {
  expect(destinatairesNotification(config, true)).toEqual(['contact@eglise.fr', 'pasteur@eglise.fr', 'alpha@exemple.fr'])
})

test('message de contact : jamais les emails Alpha', () => {
  expect(destinatairesNotification(config, false)).toEqual(['contact@eglise.fr', 'pasteur@eglise.fr'])
})

test('sans réglage Alpha, l\'inscription part aux seuls contacts', () => {
  expect(destinatairesNotification({ contactEmails: ['contact@eglise.fr'] }, true)).toEqual(['contact@eglise.fr'])
})

test('ancien format contactEmail (une seule adresse) toujours lu', () => {
  expect(destinatairesNotification({ contactEmail: 'ancien@eglise.fr', alphaEmails: ['alpha@exemple.fr'] }, true))
    .toEqual(['ancien@eglise.fr', 'alpha@exemple.fr'])
})

test('saisie libre : virgules, points-virgules, retours à la ligne', () => {
  expect(listeEmails(' a@b.fr ; c@d.fr,\nA@B.fr ')).toEqual(['a@b.fr', 'c@d.fr'])
  expect(listeEmails(undefined)).toEqual([])
  expect(emailInvalide(['a@b.fr', 'pas-un-email'])).toBe('pas-un-email')
  expect(emailInvalide(['a@b.fr'])).toBeNull()
})
