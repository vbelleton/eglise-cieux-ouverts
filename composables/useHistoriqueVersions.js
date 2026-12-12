// Historique des versions d'une page (🕘 Historique) : liste, aperçu,
// restauration, suppression, filtre par bloc. Extrait de
// components/AdminToolbar.vue (même comportement) ; la modale reste dans la
// barre d'outils. Supprimé au passage : getBlockTypesLabel, jamais appelée.
import { ref, computed, watch } from "vue";
import { BLOCK_TYPES } from "~/utils/blockTypes.js";

export function useHistoriqueVersions({ props, localBlocks, saveStatus, getFirebaseToken, showToast, confirmer }) {
  const showVersionHistory = ref(false);
  const versions = ref([]);
  const versionsLoading = ref(false);
  const restoring = ref(null);
  const expandedVersion = ref(null);
  const deletingVersion = ref(null);
  const previewingVersion = ref(null);
  const previewOriginalBlocks = ref(null);
  const filterByBlock = ref(null);

  function toggleVersionExpand(id) {
      expandedVersion.value = expandedVersion.value === id ? null : id
  }

  async function deleteVersion(versionId) {
      if (!(await confirmer('Supprimer cette version ?'))) return
      deletingVersion.value = versionId
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/pages/${props.pageSlug}/versions/${versionId}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          versions.value = versions.value.filter(v => v.id !== versionId)
          if (expandedVersion.value === versionId) expandedVersion.value = null
      } catch (e) {
          console.error('[admin] deleteVersion failed:', e)
          showToast("Erreur : " + (e.message || e), 'toast-error')
      } finally {
          deletingVersion.value = null
      }
  }

  watch(showVersionHistory, (show) => {
      if (show) loadVersions()
  })

  async function loadVersions() {
      versionsLoading.value = true
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/pages/${props.pageSlug}/versions`, {
              headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) {
              const body = await res.json().catch(() => null)
              throw new Error(body?.message || `HTTP ${res.status}`)
          }
          const data = await res.json()
          versions.value = data.versions || []
      } catch (e) {
          console.error('[admin] load versions failed:', e)
          versions.value = []
          // Distingue "0 version" (état normal) d'une erreur de chargement —
          // sans ça l'admin voit juste "Aucune version" et pense que la
          // fonctionnalité n'existe pas alors qu'il y a une vraie erreur.
          showToast('Impossible de charger l\'historique : ' + (e.message || e), 'toast-error')
      } finally {
          versionsLoading.value = false
      }
  }

  async function restoreVersion(versionId) {
      restoring.value = versionId
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/pages/${props.pageSlug}/versions/${versionId}`, {
              method: 'PUT',
              headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              throw new Error(err.message || `HTTP ${res.status}`)
          }
          const data = await res.json()
          if (data.blocks) {
              localBlocks.value = data.blocks
          }
          showVersionHistory.value = false
          saveStatus.value = "Version restaurée"
          setTimeout(() => { saveStatus.value = "" }, 3000)
      } catch (e) {
          console.error('[admin] restore failed:', e)
          showToast("Erreur lors de la restauration : " + (e.message || e), 'toast-error')
      } finally {
          restoring.value = null
      }
  }

  async function previewVersion(versionId) {
      try {
          const token = await getFirebaseToken()
          const res = await fetch(`/api/pages/${props.pageSlug}/versions/${versionId}`, {
              headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              throw new Error(err.message || `HTTP ${res.status}`)
          }
          const data = await res.json()
          if (data.blocks) {
              previewOriginalBlocks.value = JSON.parse(JSON.stringify(localBlocks.value))
              localBlocks.value = data.blocks
              previewingVersion.value = versionId
          }
      } catch (e) {
          console.error('[admin] preview failed:', e)
          showToast("Erreur lors du preview : " + (e.message || e), 'toast-error')
      }
  }

  function cancelPreview() {
      if (previewOriginalBlocks.value) {
          localBlocks.value = previewOriginalBlocks.value
      }
      previewingVersion.value = null
      previewOriginalBlocks.value = null
  }

  function formatDate(dateStr) {
      if (!dateStr) return "Date inconnue"
      try {
          return new Date(dateStr).toLocaleString('fr-FR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
      } catch {
          return dateStr
      }
  }

  // Filtre par bloc pour les versions
  const blockOptions = computed(() => {
      const blocks = localBlocks.value || []
      return blocks.map(b => ({
          id: b.id,
          label: `${BLOCK_TYPES[b.type]?.label || b.type}${b.id ? ` #${b.id}` : ''}`,
      }))
  })

  const filteredVersions = computed(() => {
      if (!filterByBlock.value) return versions.value
      const selectedBlockId = filterByBlock.value
      return versions.value.filter(v => {
          if (!v.changes?.details) return false
          const allItems = [
              ...(v.changes.details.added || []),
              ...(v.changes.details.removed || []),
              ...(v.changes.details.modified || []),
          ]
          return allItems.some(item => item.id === selectedBlockId)
      })
  })

  return {
    showVersionHistory, versions, versionsLoading, restoring, expandedVersion, deletingVersion, previewingVersion, filterByBlock, toggleVersionExpand, deleteVersion, restoreVersion, previewVersion, cancelPreview, formatDate, blockOptions, filteredVersions,
  };
}
