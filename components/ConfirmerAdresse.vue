<template>
  <div v-if="visible" class="confirmer-adresse" role="status">
    <p>
      <strong>Confirme ton adresse e-mail.</strong>
      Tant que {{ user.email }} n'est pas confirmée, les membres et la gestion des événements seront bloqués.
    </p>
    <p v-if="message" class="confirmer-adresse-message">{{ message }}</p>
    <div class="confirmer-adresse-actions">
      <button type="button" :disabled="occupe" @click="envoyer">Recevoir le lien</button>
      <button type="button" :disabled="occupe" @click="verifier">C'est fait</button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { sendEmailVerification } from 'firebase/auth'

// Le Worker eglise-app reconnaît les membres par leur adresse e-mail et refuse
// celles qui ne sont pas confirmées : sans ce rappel, un compte créé par mot
// de passe verrait ses écrans membres/événements échouer sans explication.
const { $auth } = useNuxtApp()
const user = ref(null)
const confirmee = ref(false)
const occupe = ref(false)
const message = ref('')
// `=== false` : les utilisateurs simulés des tests n'ont pas ce champ.
const visible = computed(() => !confirmee.value && user.value?.emailVerified === false)

let unsubscribe = null
onMounted(() => {
  unsubscribe = $auth?.onAuthStateChanged?.((u) => {
    user.value = u
    confirmee.value = false
    message.value = ''
  })
})
onUnmounted(() => unsubscribe?.())

async function envoyer() {
  occupe.value = true
  try {
    await sendEmailVerification($auth.currentUser)
    message.value = 'Lien envoyé. Regarde aussi dans les indésirables.'
  } catch (e) {
    message.value = e?.code === 'auth/too-many-requests'
      ? 'Un lien a déjà été envoyé. Réessaie dans quelques minutes.'
      : "Le lien n'a pas pu être envoyé. Réessaie plus tard."
  } finally {
    occupe.value = false
  }
}

async function verifier() {
  occupe.value = true
  try {
    await $auth.currentUser.reload()
    if (!$auth.currentUser.emailVerified) {
      message.value = "L'adresse n'est pas encore confirmée. Clique d'abord sur le lien reçu."
      return
    }
    // Le jeton en cache porte encore l'ancien état : en demander un nouveau.
    await $auth.currentUser.getIdToken(true)
    confirmee.value = true
  } catch {
    message.value = 'Vérification impossible. Réessaie plus tard.'
  } finally {
    occupe.value = false
  }
}
</script>

<style scoped>
.confirmer-adresse {
  position: fixed;
  left: 16px;
  bottom: 16px;
  z-index: 10000;
  max-width: min(380px, calc(100vw - 32px));
  padding: 16px;
  border-radius: 12px;
  background: #fff;
  color: #222;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
  font-size: 14px;
  line-height: 1.45;
}
.confirmer-adresse p { margin: 0 0 10px; overflow-wrap: anywhere; }
.confirmer-adresse-message { color: #064886; }
.confirmer-adresse-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.confirmer-adresse button {
  padding: 8px 14px;
  border: 1px solid #064886;
  border-radius: 8px;
  background: #064886;
  color: #fff;
  cursor: pointer;
}
.confirmer-adresse button + button { background: #fff; color: #064886; }
.confirmer-adresse button:disabled { opacity: 0.6; cursor: default; }
</style>
