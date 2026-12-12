// Demandes développeur (💬) : note par bloc dans la barre latérale et liste
// centralisée de toutes les pages. Extrait de components/AdminToolbar.vue
// (même comportement) ; les modales restent dans la barre d'outils.
import { ref, computed, watch, inject } from "vue";

export function useDemandesDeveloppeur({ props, sidebarBlock, isAdminUser, getFirebaseToken, showToast, confirmer, getBlockLabel, navigateToPage }) {
  const pageComments = ref([]) // toutes les demandes de la page courante (chargées à la demande)
  const commentDraft = ref('')
  const savingComment = ref(false)
  // Même ref réactive que layouts/default.vue provide/injecte pour le badge
  // 💬 sur les blocs (PageRenderer.vue) — la mettre à jour ici évite d'attendre
  // un changement de page pour que le badge reflète une création/résolution
  // tout juste faite dans cette même session d'édition.
  const commentBlockIds = inject('commentBlockIds', ref([]))

  const activeComment = computed(() =>
      pageComments.value.find(c => c.blockId === sidebarBlock.value?.id && !c.resolved) ||
      pageComments.value.find(c => c.blockId === sidebarBlock.value?.id) || null
  )

  // On observe l'ID du bloc, PAS l'objet `sidebarBlock` : ce computed change
  // d'identité à CHAQUE mutation de props du bloc courant (une frappe dans
  // n'importe quel champ de la sidebar, un changement de hauteur…). Sur l'objet,
  // le watcher repartait donc à zéro sans arrêt, rechargeait /api/comments à
  // chaque frappe, et surtout écrasait `commentDraft` avec la réponse — la note
  // développeur en cours de saisie disparaissait toute seule dès que le fetch
  // arrivait après le début de la frappe. Symptôme observé : bouton « Créer la
  // demande » resté désactivé alors que le texte était bien visible à l'écran.
  watch(() => sidebarBlock.value?.id ?? null, async (blockId) => {
      commentDraft.value = ''
      if (!blockId) return
      await loadPageComments()
      // La réponse peut arriver après un changement de bloc, ou après que
      // l'utilisateur a commencé à écrire : dans les deux cas, ne rien écraser.
      if (sidebarBlock.value?.id !== blockId) return
      if (commentDraft.value) return
      commentDraft.value = activeComment.value?.message || ''
  })

  async function loadPageComments() {
      try {
          const token = await getFirebaseToken()
          const res = await fetch('/api/comments', { headers: { Authorization: `Bearer ${token}` } })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const data = await res.json()
          pageComments.value = (data.comments || []).filter(c => c.pageSlug === props.pageSlug)
          commentBlockIds.value = pageComments.value.filter(c => !c.resolved).map(c => c.blockId)
      } catch (e) {
          console.error('[admin] load comments failed:', e)
      }
  }

  async function saveComment() {
      const block = sidebarBlock.value
      if (!block || !commentDraft.value.trim()) return
      savingComment.value = true
      try {
          const token = await getFirebaseToken()
          if (activeComment.value) {
              const res = await fetch(`/api/comments/${activeComment.value.id}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ resolved: activeComment.value.resolved, message: commentDraft.value.trim() }),
              })
              if (!res.ok) throw new Error(`HTTP ${res.status}`)
          } else {
              const res = await fetch('/api/comments', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({
                      pageSlug: props.pageSlug,
                      blockId: block.id,
                      blockType: block.type,
                      blockLabel: getBlockLabel(block.type),
                      message: commentDraft.value.trim(),
                  }),
              })
              if (!res.ok) throw new Error(`HTTP ${res.status}`)
          }
          await loadPageComments()
          showToast('Note enregistrée', 'toast-success')
      } catch (e) {
          showToast('Erreur : ' + (e.message || e), 'toast-error')
      } finally {
          savingComment.value = false
      }
  }

  async function toggleCommentResolved(resolved) {
      if (!activeComment.value) return
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/comments/${activeComment.value.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ resolved }),
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          await loadPageComments()
      } catch (e) {
          showToast('Erreur : ' + (e.message || e), 'toast-error')
      }
  }

  async function deleteActiveComment() {
      if (!activeComment.value || !(await confirmer('Supprimer cette demande ?'))) return
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/comments/${activeComment.value.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          commentDraft.value = ''
          await loadPageComments()
      } catch (e) {
          showToast('Erreur : ' + (e.message || e), 'toast-error')
      }
  }

  // Liste centralisée des demandes (modale "💬 Demandes"), toutes pages confondues
  const showComments = ref(false)
  const allComments = ref([])
  const commentsLoading = ref(false)

  const unresolvedCommentCount = computed(() => allComments.value.filter(c => !c.resolved).length)
  const sortedComments = computed(() =>
      [...allComments.value].sort((a, b) => {
          if (a.resolved !== b.resolved) return a.resolved ? 1 : -1
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      })
  )

  watch(showComments, (show) => { if (show) loadAllComments() })

  async function loadAllComments() {
      commentsLoading.value = true
      try {
          const token = await getFirebaseToken()
          const res = await fetch('/api/comments', { headers: { Authorization: `Bearer ${token}` } })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const data = await res.json()
          allComments.value = data.comments || []
      } catch (e) {
          console.error('[admin] load comments failed:', e)
          allComments.value = []
      } finally {
          commentsLoading.value = false
      }
  }

  async function toggleGlobalCommentResolved(c) {
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/comments/${c.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ resolved: !c.resolved }),
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          await loadAllComments()
          if (c.pageSlug === props.pageSlug) await loadPageComments()
      } catch (e) {
          showToast('Erreur : ' + (e.message || e), 'toast-error')
      }
  }

  async function deleteGlobalComment(id) {
      if (!(await confirmer('Supprimer cette demande ?'))) return
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/comments/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          allComments.value = allComments.value.filter(x => x.id !== id)
          await loadPageComments()
      } catch (e) {
          showToast('Erreur : ' + (e.message || e), 'toast-error')
      }
  }

  function goToComment(c) {
      showComments.value = false
      navigateToPage(c.pageSlug, c.blockId)
  }

  // Charge le compte de demandes non résolues dès l'auth admin confirmée,
  // pour que le badge sur "💬 Demandes" soit visible sans ouvrir la modale.
  watch(isAdminUser, (val) => { if (val) loadAllComments() }, { immediate: true })

  return {
    pageComments, commentDraft, savingComment, commentBlockIds, activeComment, loadPageComments, saveComment, toggleCommentResolved, deleteActiveComment, showComments, allComments, commentsLoading, unresolvedCommentCount, sortedComments, loadAllComments, toggleGlobalCommentResolved, deleteGlobalComment, goToComment,
  };
}
