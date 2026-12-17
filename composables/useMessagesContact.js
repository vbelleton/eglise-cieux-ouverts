// Messages de contact de l'admin (📬 Messages) : lecture, filtre, tri, lu /
// non lu, suppression définitive et export CSV des inscrits Alpha.
// Extrait de components/AdminToolbar.vue (même comportement) ; la modale reste
// dans la barre d'outils, qui lui passe ses outils (jeton, toast, confirmation).
import { ref, computed, watch } from "vue";
import { construireCsv, nomFichier } from "../utils/inscritsAlpha.js";
import { telechargerFichier } from "../utils/telechargerFichier.js";

export function useMessagesContact({ isAdminUser, getFirebaseToken, showToast, confirmer }) {
  const showContactMessages = ref(false)
  const contactMessages = ref([])
  const contactMessagesLoading = ref(false)
  const contactMessageFilter = ref('all') // 'all' | 'unread' | 'alpha'
  const contactMessageSort = ref('date-desc') // 'date-desc', 'date-asc', 'sender'

  // L'archivage a été remplacé par une suppression définitive : il n'ajoutait
  // qu'un troisième état à côté de lu/non-lu tout en conservant indéfiniment
  // des données personnelles simplement masquées. Les messages restés au
  // statut 'archived' d'avant ce changement sont réaffichés normalement —
  // sans quoi ils seraient devenus invisibles pour toujours, l'onglet qui
  // les montrait n'existant plus.
  const inboxMessages = computed(() => contactMessages.value)
  const unreadContactCount = computed(() =>
    inboxMessages.value.filter(m => m.status !== 'read').length
  )
  const alphaInscrits = computed(() => contactMessages.value.filter(m => m.parcours))

  // Export CSV des inscrits Alpha (même fabrique que la page /inscrits-alpha :
  // utils/inscritsAlpha.js — séparateur « ; », BOM, protection contre les formules).
  function exporterInscritsAlpha() {
    const inscrits = alphaInscrits.value.map(m => ({ ...m, date: m.createdAt }))
    telechargerFichier(construireCsv(inscrits), nomFichier('csv'), 'text/csv;charset=utf-8')
  }

  const newsletterSubscriberCount = computed(() => contactMessages.value.filter(m => m.newsletter === true).length)

  const filteredContactMessages = computed(() => {
    let filtered = inboxMessages.value

    if (contactMessageFilter.value === 'alpha') {
      filtered = filtered.filter(m => m.parcours)
    }
    if (contactMessageFilter.value === 'unread') {
      filtered = filtered.filter(m => m.status !== 'read')
    }

    // Tri
    const sorted = [...filtered]
    if (contactMessageSort.value === 'date-desc') {
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    } else if (contactMessageSort.value === 'date-asc') {
      sorted.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    } else if (contactMessageSort.value === 'sender') {
      sorted.sort((a, b) => `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`))
    }

    return sorted
  })

  watch(isAdminUser, (val) => { if (val) loadContactMessages() }, { immediate: true })
  watch(showContactMessages, (show) => { if (show) loadContactMessages() })

  async function loadContactMessages() {
      contactMessagesLoading.value = true
      try {
          const token = await getFirebaseToken()
          const res = await fetch('/api/contacts', { headers: { Authorization: `Bearer ${token}` } })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const data = await res.json()
          contactMessages.value = (data.contacts || []).sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
      } catch (e) {
          console.error('[admin] load contact messages failed:', e)
          contactMessages.value = []
      } finally {
          contactMessagesLoading.value = false
      }
  }

  function openContactMessages() {
      showContactMessages.value = true
      loadContactMessages()
  }

  async function toggleContactRead(message) {
      try {
          const token = await getFirebaseToken()
          const newStatus = message.status === 'read' ? 'new' : 'read'
          const res = await fetch(`/api/contacts/${message.id}`, {
              method: 'PUT',
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: newStatus })
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          message.status = newStatus
      } catch (e) {
          console.error('[admin] toggle read failed:', e)
          showToast('Erreur lors de la mise à jour', 'toast-error')
      }
  }

  // Suppression définitive (l'archivage n'existe plus) : la confirmation est
  // indispensable, un message de contact effacé n'est récupérable nulle part.
  const deletingContactId = ref(null)

  async function deleteContactMessage(message) {
      const qui = `${message.prenom} ${message.nom}`.trim() || message.email
      if (!(await confirmer(`Supprimer définitivement le message de ${qui} ? Cette action est irréversible.`))) return

      deletingContactId.value = message.id
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/contacts/${message.id}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          contactMessages.value = contactMessages.value.filter(m => m.id !== message.id)
          showToast('Message supprimé', 'toast-success')
      } catch (e) {
          console.error('[admin] delete contact failed:', e)
          showToast('Erreur lors de la suppression', 'toast-error')
      } finally {
          deletingContactId.value = null
      }
  }

  return {
    showContactMessages, contactMessages, contactMessagesLoading,
    contactMessageFilter, contactMessageSort,
    inboxMessages, unreadContactCount, alphaInscrits, newsletterSubscriberCount,
    filteredContactMessages, exporterInscritsAlpha, loadContactMessages,
    openContactMessages, toggleContactRead, deletingContactId, deleteContactMessage,
  };
}
