// Gestion des administrateurs (👥 Admins) : liste, ajout, rôle, retrait,
// création du premier administrateur, et rôle de l'utilisateur connecté
// (currentUserRole, utilisé aussi par le tableau des tâches). Extrait de
// components/AdminToolbar.vue (même comportement) ; la modale reste dans la
// barre d'outils.
import { ref, watch } from "vue";

export function useGestionAdmins({ user, isAdminUser, showAdminManager, getFirebaseToken, showToast }) {
  const adminList = ref([]); // [{ email, role }]
  const newAdminEmail = ref('');
  const newAdminRole = ref('editor');
  const addingAdmin = ref(false);
  const removingAdmin = ref(null);
  const changingRole = ref(null);
  const setupMode = ref(false);
  const currentUserRole = ref(null);

  watch(showAdminManager, (show) => {
      if (show) loadAdminList()
  })

  async function loadAdminList() {
      const token = await getFirebaseToken()
      if (!token) return
      try {
          const res = await fetch('/api/admin/users', {
              headers: { 'Authorization': `Bearer ${token}` }
          })
          if (res.ok) {
              const data = await res.json()
              adminList.value = data.users || []
              setupMode.value = false
              const mine = adminList.value.find(u => u.email === user.value?.email?.toLowerCase())
              currentUserRole.value = mine?.role || null
          } else if (res.status === 404) {
              setupMode.value = true
              adminList.value = []
          } else {
              adminList.value = []
              setupMode.value = true
          }
      } catch {
          adminList.value = []
          setupMode.value = true
      }
  }

  async function addAdmin() {
      if (!newAdminEmail.value.trim()) return
      addingAdmin.value = true
      try {
          const token = await getFirebaseToken()
          if (!token) throw new Error('Non authentifié')
          const res = await fetch('/api/admin/users', {
              method: 'POST',
              headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
              },
              body: JSON.stringify({ email: newAdminEmail.value.trim(), role: newAdminRole.value }),
          })
          if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              throw new Error(err.message || `HTTP ${res.status}`)
          }
          const data = await res.json()
          adminList.value = data.users || []
          newAdminEmail.value = ''
          newAdminRole.value = 'editor'
      } catch (e) {
          console.error('[admin] addAdmin failed:', e)
          showToast("Erreur : " + (e.message || e), 'toast-error')
      } finally {
          addingAdmin.value = false
      }
  }

  async function changeAdminRole(email, role) {
      changingRole.value = email
      try {
          const token = await getFirebaseToken()
          if (!token) throw new Error('Non authentifié')
          const res = await fetch('/api/admin/users', {
              method: 'PUT',
              headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
              },
              body: JSON.stringify({ email, role }),
          })
          if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              throw new Error(err.message || `HTTP ${res.status}`)
          }
          const data = await res.json()
          adminList.value = data.users || []
          showToast('Rôle mis à jour', 'toast-success')
      } catch (e) {
          console.error('[admin] changeAdminRole failed:', e)
          showToast("Erreur : " + (e.message || e), 'toast-error')
          await loadAdminList()
      } finally {
          changingRole.value = null
      }
  }

  async function removeAdmin(email) {
      removingAdmin.value = email
      try {
          const token = await getFirebaseToken()
          if (!token) throw new Error('Non authentifié')
          const res = await fetch('/api/admin/users', {
              method: 'DELETE',
              headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
              },
              body: JSON.stringify({ email }),
          })
          if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              throw new Error(err.message || `HTTP ${res.status}`)
          }
          const data = await res.json()
          adminList.value = data.users || []
      } catch (e) {
          console.error('[admin] removeAdmin failed:', e)
          showToast("Erreur : " + (e.message || e), 'toast-error')
      } finally {
          removingAdmin.value = null
      }
  }

  async function setupFirstAdmin() {
      try {
          const token = await getFirebaseToken()
          if (!token) throw new Error('Non authentifié')
          const res = await fetch('/api/admin/setup', {
              method: 'POST',
              headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
              },
          })
          if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              throw new Error(err.message || `HTTP ${res.status}`)
          }
          showAdminManager.value = false
          // Re-check admin status
          isAdminUser.value = true
          currentUserRole.value = 'admin'
          showToast("Vous êtes maintenant administrateur !", 'toast-success')
      } catch (e) {
          console.error('[admin] setupFirstAdmin failed:', e)
          showToast("Erreur : " + (e.message || e), 'toast-error')
      }
  }

  return {
    adminList, newAdminEmail, newAdminRole, addingAdmin, removingAdmin, changingRole, setupMode, currentUserRole, loadAdminList, addAdmin, changeAdminRole, removeAdmin, setupFirstAdmin,
  };
}
