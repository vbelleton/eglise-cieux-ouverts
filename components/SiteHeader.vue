<template>
    <header
        class="site-header"
        :class="{ scrolled: isScrolled, 'menu-open': menuOpen, 'menu-pending': menuPending, 'menu-defauts': ouvertAvantJs && menuPending, 'suit-hero': !adminMode, 'avec-hero': pageAvecHero, 'souris': sourisActive }"
        :style="headerStyle"
    >
        <div class="header-inner">
            <NuxtLink to="/" class="brand" aria-label="Accueil — Cieux Ouverts" @click="onLogoClick">
                <!-- Dimensions réelles du fichier : la place du logo est réservée avant son
                     arrivée, sinon tout le menu glissait de 110 px vers la droite. -->
                <img
                    v-if="logoChoisi === 'complet'"
                    src="/logo-text.png"
                    alt="Église Cieux Ouverts"
                    class="logo logo-complet"
                    width="565"
                    height="89"
                    fetchpriority="high"
                />
                <img v-else src="/logo-nav.png" alt="Cieux Ouverts" class="logo" width="240" height="113" fetchpriority="high" />
            </NuxtLink>

            <nav class="nav-desktop" aria-label="Navigation principale">
                <template v-for="item in navItems" :key="item.id">
                    <!-- Render NuxtLink on SSR (isMounted=false) or when not in admin mode.
               When admin mode is active on the client, render plain anchors that
               prevent navigation and open the menu editor. This mirrors the
               mobile behaviour and keeps SSR output stable. -->
                    <NuxtLink
                        v-if="!isMounted || !adminMode"
                        :to="item.to"
                        :data-label="item.label"
                        active-class="active"
                        v-on="intentionNavigation(item.to)"
                        :class="{
                            'nav-admin-link': isMounted && adminMode,
                            dimmed: isMounted && adminMode && !item.visible,
                        }"
                        @click="!adminMode && closeMenu()"
                        >{{ item.label }}</NuxtLink
                    >
                    <a
                        v-else
                        href="#"
                        class="nav-admin-link"
                        :data-label="item.label"
                        :class="{ dimmed: !item.visible }"
                        @click.prevent="onNavClick($event, item)"
                        >{{ item.label }}</a
                    >

                    <template v-if="item.children?.length">
                        <template v-if="!isMounted || !adminMode">
                            <NuxtLink
                                v-for="sub in item.children"
                                :key="sub.id"
                                :to="sub.to"
                                :data-label="sub.label"
                                class="sub-link"
                                v-on="intentionNavigation(sub.to)"
                                @click="closeMenu"
                                >{{ sub.label }}</NuxtLink
                            >
                        </template>
                        <template v-else>
                            <a
                                v-for="sub in item.children"
                                :key="sub.id"
                                href="#"
                                class="sub-link nav-admin-link"
                                :data-label="sub.label"
                                @click.prevent="onNavClick($event, sub)"
                                >{{ sub.label }}</a
                            >
                        </template>
                    </template>
                </template>
                <NuxtLink v-if="espaceMembre" to="/membre" class="nav-membre-link" active-class="active">
                    {{ membreLinkLabel }}
                </NuxtLink>
                <div class="nav-desktop-socials">
                    <SocialLinks :links="socialLinks" />
                </div>
            </nav>

            <!-- Téléphone uniquement : réseaux sociaux dans la barre, à gauche du ☰ -->
            <div class="header-mobile-socials">
                <SocialLinks :links="socialLinks" :size="22" />
            </div>

            <button
                ref="burgerEl"
                @click="toggleMenu"
                @pointerdown="sourisActive = true"
                class="burger"
                :aria-label="menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'"
                aria-controls="mobile-navigation"
                :aria-expanded="menuOpen ? 'true' : 'false'"
            >
                <span></span><span></span><span></span>
            </button>
            <!-- Sans JavaScript (no-js.css) : le bouton ci-dessus ne fait rien. Ces
                 liens ouvrent / ferment le menu par :target, en CSS seul. -->
            <a href="#mobile-navigation" class="burger-sans-js burger-ouvrir nojs-only" aria-label="Ouvrir le menu">
                <span></span><span></span><span></span>
            </a>
            <a href="#" class="burger-sans-js burger-fermer nojs-only" aria-label="Fermer le menu">
                <span></span><span></span><span></span>
            </a>
        </div>

        <nav id="mobile-navigation" ref="mobileNavEl" class="nav-mobile" aria-label="Navigation mobile" :style="menuBgStyle" @pointerdown="sourisActive = true">
            <div class="nav-links">
                <template v-for="item in navItems" :key="item.id">
                    <NuxtLink
                        v-if="!isMounted || (!adminMode && item.visible !== false)"
                        :to="item.to"
                        v-on="intentionNavigation(item.to)"
                        @click="closeMenu"
                        >{{ item.label }}</NuxtLink
                    >
                    <a
                        v-if="isMounted && adminMode"
                        href="#"
                        class="nav-admin-link"
                        :class="{ dimmed: !item.visible }"
                        @click.prevent="onNavClick($event, item)"
                        >{{ item.label }}</a
                    >
                    <template v-for="sub in item.children || []" :key="sub.id">
                        <NuxtLink
                            v-if="!adminMode && sub.visible !== false"
                            :to="sub.to"
                            class="sub-link"
                            v-on="intentionNavigation(sub.to)"
                            @click="closeMenu"
                            >— {{ sub.label }}</NuxtLink
                        >
                        <a
                            v-if="adminMode"
                            href="#"
                            class="nav-admin-link sub-link"
                            @click.prevent="onNavClick($event, sub)"
                            >— {{ sub.label }}</a
                        >
                    </template>
                </template>
                <NuxtLink v-if="espaceMembre" to="/membre" class="nav-membre-link" @click="closeMenu">{{ membreLinkLabel }}</NuxtLink>
            </div>
            <div class="nav-mobile-socials">
                <SocialLinks :links="socialLinks" :size="26" />
            </div>
        </nav>
    </header>
    <div class="header-spacer"></div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted, inject } from "vue";
import { prechargerPage } from "~/utils/pageApiCache.js";
import { versionWebp } from "~/utils/imagesWebp.js";

// Le contenu de la page visée part dès que l'intention se dessine (survol,
// focus clavier, doigt posé) : au clic, il est en général déjà arrivé et la
// page change sans attendre l'API. Voir utils/pageApiCache.js.
function intentionNavigation(to) {
    const precharger = () => prechargerPage(to);
    return { mouseenter: precharger, focus: precharger, touchstart: precharger };
}

// Une fois la page affichée, le navigateur lit en différé le contenu de toutes
// les pages du menu : le tout premier clic vers chacune est alors instantané
// (le survol ne suffit pas au toucher ni quand le clic suit de près). Jamais
// en admin, qui lit toujours la version à jour.
let preloadTimer = null;
function prechargeMenu() {
    if (adminMode.value) return;
    const lancer = () => {
        // Photo de fond du menu téléphone : demandée d'avance, sinon elle
        // n'arrive qu'au premier toucher du ☰ et le panneau s'affiche sans elle.
        if (window.matchMedia?.("(max-width: 768px)").matches) {
            const fond = menuBgStyle.value.backgroundImage.match(/url\("(.+)"\)/)?.[1];
            if (fond) new Image().src = fond;
        }
        for (const item of navItems.value) {
            prechargerPage(item.to);
            for (const sub of item.children || []) prechargerPage(sub.to);
        }
    };
    preloadTimer = window.setTimeout(lancer, 1500);
}

const menuOpen = ref(false);
const isScrolled = ref(false);
const route = useRoute();
const mobileMq = ref(null);

// Lien espace membre : prénom si connecté, libellé générique sinon
const { isLoggedIn: memberLoggedIn, firstName: memberFirstName } = useMemberAuth();
const membreLinkLabel = computed(() =>
    memberLoggedIn.value && memberFirstName.value ? `👤 ${memberFirstName.value}` : "Espace membre",
);

const burgerEl = ref(null);
// Vrai après un toucher ou un clic dans l'en-tête, faux dès qu'une touche est
// pressée. Le menu donne le focus à son premier lien à l'ouverture : sur
// iPhone, ce focus programmé affichait le contour rouge (:focus-visible) alors
// que l'utilisateur n'avait pas touché au clavier. Ce contour ne sert qu'à la
// navigation au clavier ; il est donc masqué pour les touchers seulement.
const sourisActive = ref(false);
const mobileNavEl = ref(null);

// Éléments atteignables au clavier tant que le menu mobile est ouvert : le
// bouton de fermeture + le contenu du menu. Le reste de la page est derrière.
function focusablesDuMenu() {
    const liste = [burgerEl.value, ...(mobileNavEl.value?.querySelectorAll("a[href], button:not([disabled])") || [])];
    return liste.filter(Boolean);
}

function handleEscape(e) {
    // Un clavier reprend la main : le contour de focus redevient visible.
    sourisActive.value = false;
    if (!menuOpen.value) return;
    if (e.key === "Escape") {
        closeMenu();
        // Le focus était dans le menu qui disparaît : on le rend au bouton.
        burgerEl.value?.focus();
        return;
    }
    if (e.key === "Tab") {
        // Piège de focus : Tab / Maj+Tab bouclent dans le menu.
        const el = focusablesDuMenu();
        if (!el.length) return;
        const premier = el[0];
        const dernier = el[el.length - 1];
        const actif = document.activeElement;
        if (e.shiftKey && actif === premier) {
            e.preventDefault();
            dernier.focus();
        } else if (!e.shiftKey && actif === dernier) {
            e.preventDefault();
            premier.focus();
        } else if (!el.includes(actif)) {
            e.preventDefault();
            premier.focus();
        }
    }
}

function handleDesktopMediaChange(e) {
    if (e.matches) closeMenu();
}

const isAdminRoute = computed(() => route.path.startsWith("/admin"));
const adminMode = inject("isAdmin", ref(false));
const isMounted = ref(false);
const headerStyle = computed(() => ({
    // keep SSR output stable: only apply admin offset after client mount
    top: isMounted.value && adminMode.value ? "48px" : "0px",
}));
const { hasEvenements, erreur: evenementsErreur, loading: evenementsEnCours } = useChurchEvents();
// espaceMembre : réglage ⚙️ Config, faux par défaut (lien masqué).
const { socialLinks, espaceMembre, hideEventsPageIfEmpty, logoEnTete, loadSiteSettings } = useSiteSettings();
// `erreur` inclus volontairement : si le Worker événements ne répond pas, la
// liste est vide sans que cela veuille dire « aucun événement ». Sans ça, une
// panne de l'amont retirait le lien Événements de la navigation de TOUTES les
// pages. En cas de doute on garde le lien : la page saura expliquer.
// Le lien n'est masqué que si l'admin l'a demandé (⚙️ Config « Masquer la
// page Événements si aucun événement ») — même règle que pages/event-list.vue.
// Sans ce réglage, la page reste utile sans événement (Parcours Alpha,
// formulaire d'inscription) : la masquer d'office coupait l'accès aux
// inscriptions, et le lien manquait au rendu serveur (événements chargés au client).
// `evenementsEnCours` : le serveur rend le lien (les événements ne sont lus
// qu'au navigateur). Le retirer pendant leur chargement puis le remettre
// faisait sursauter tout le menu ordinateur à chaque page. On ne le retire
// qu'une fois l'agenda réellement lu et vide.
const showBilletterie = computed(
    () =>
        adminMode.value ||
        isAdminRoute.value ||
        !hideEventsPageIfEmpty.value ||
        evenementsEnCours.value ||
        hasEvenements.value ||
        evenementsErreur.value,
);

// Menu editor integration — intercept clicks in admin mode
const {
    menuItems: _m,
    menuEditorOpen,
    openMenuEditor,
    getVisibleItems,
    getMenuItems,
    menuBgImage,
    menuLoaded,
} = useMenuEditor();
// Le menu enregistré n'était lu qu'après le chargement de la page : le rendu
// serveur (et donc le premier affichage, sur mobile surtout) montrait les
// libellés d'origine (« Événements ») au lieu des libellés renommés. On le lit
// aussi côté serveur ; une fois le menu chargé côté client (ou modifié dans
// l'éditeur), c'est lui qui fait foi.
// Un seul nouvel essai côté serveur : sur un isolat froid, la première lecture
// de Firestore échoue parfois, et c'est alors le menu d'origine qui s'affichait.
const { data: menuServeur } = useAsyncData("menu-navigation", () =>
    $fetch("/api/menu", { retry: 1, retryDelay: 200 }).catch(() => null),
);
// Logo de l'en-tête : la réponse de /api/menu (déjà demandée ci-dessus, donc
// aucun appel de plus) donne le choix dès le rendu serveur — sans cela le logo
// s'affichait d'abord en symbole puis basculait. Le choix fait dans l'admin
// (useSiteSettings) prend le relais une fois connu.
const logoChoisi = computed(() => logoEnTete.value ?? menuServeur.value?.logoEnTete ?? "symbole");
// Logo du menu demandé avant la centaine de modulepreload JS : sinon, à la
// première visite (rien en cache), il n'arrivait qu'après eux, plusieurs
// secondes après le reste de la page — le menu s'affichait vide, logo absent,
// puis le logo « sautait » à sa place. C'est le fichier réellement affiché
// (réglage ⚙️ Config) qui est préchargé : avec le logo complet, précharger
// seulement le symbole laissait le vrai logo arriver en retard.
useHead({
    link: computed(() => [
        {
            rel: "preload",
            as: "image",
            href: logoChoisi.value === "complet" ? "/logo-text.png" : "/logo-nav.png",
            fetchpriority: "high",
            tagPriority: "critical",
        },
    ]),
});
const itemsServeur = computed(() => {
    const items = menuServeur.value?.menuItems;
    return Array.isArray(items) && items.length
        ? items.filter((i) => i.to !== "/accueil")
        : null;
});
// Ni menu lu côté serveur, ni menu chargé côté client : seuls les libellés
// d'origine sont disponibles. Les afficher le temps que le vrai menu arrive
// montrait d'abord les anciens noms (« Messages ») puis les noms renommés. On
// garde la place mais on masque les liens jusqu'à ce que le vrai menu soit là.
const menuPending = computed(
    () => !adminMode.value && !menuLoaded.value && !itemsServeur.value,
);
// ☰ ouvert avant l'hydratation alors que le menu enregistré manquait : les
// libellés d'origine étaient déjà à l'écran (no-js.css). Les masquer à
// l'hydratation, le temps que /api/menu réponde, laissait le panneau vide sous
// la barre (« j'ai vu la barre en haut mais pas le reste », 13/12/2026) : on
// les garde jusqu'à l'arrivée du vrai menu.
const ouvertAvantJs = ref(false);
// Menu ouvert avant que le vrai menu soit chargé : les liens sont encore
// masqués (visibility: hidden), donc le focus donné à l'ouverture n'a pas pris.
// On le donne dès qu'ils apparaissent (test CI « menu mobile au clavier »,
// intermittent : l'ouverture arrivait avant le chargement du menu).
watch(menuPending, async (attente) => {
    if (attente || !menuOpen.value) return;
    await nextTick();
    const actif = document.activeElement;
    if (!mobileNavEl.value?.contains(actif)) mobileNavEl.value?.querySelector("a[href]")?.focus();
});
// La page Événements est masquée de la nav publique quand aucun événement
// n'est à venir — évite un lien mort vers une page vide. Toujours visible
// en mode admin pour permettre la gestion du contenu.
const navItems = computed(() => {
    const items =
        !menuLoaded.value && itemsServeur.value
            ? adminMode.value
                ? itemsServeur.value
                : itemsServeur.value.filter((i) => i.visible)
            : adminMode.value
              ? getMenuItems()
              : getVisibleItems();
    if (showBilletterie.value) return items;
    return items.filter((item) => item.to !== "/event-list");
});
const menuBgStyle = computed(() => {
    const img = menuBgImage.value || "/foule-croix.png";
    // WebP lu par tous les navigateurs actuels (Safari 14 et plus).
    return { backgroundImage: `url("${versionWebp(img) || img}")` };
});

function onNavClick(e, item) {
    if (adminMode.value) {
        // Prevent the router-link navigation and any other handlers from firing.
        // Use stopImmediatePropagation to ensure NuxtLink/router don't navigate.
        e.preventDefault();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        if (e.stopPropagation) e.stopPropagation();
        // open the editor for this menu item
        openMenuEditor(item.id);
    } else {
        closeMenu();
    }
}

// Le ☰ touché avant l'hydratation a été pris en charge par le script de tête
// (nuxt.config.ts) : on retire ce relais et on reprend l'état qu'il a laissé.
function reprendreMenuAvantHydratation() {
    const relais = window.__menuAvantHydratation;
    if (!relais) return;
    document.removeEventListener("click", relais, true);
    window.__menuAvantHydratation = null;
    const entete = document.querySelector(".site-header");
    entete?.classList.remove("menu-avant-js");
    // L'état laissé par le relais est la classe elle-même (pas un drapeau à
    // part, qui pouvait se désynchroniser au moment de l'hydratation).
    const ouvert = !!entete?.classList.contains("menu-open");
    document.body.style.overflow = "";
    if (ouvert && !adminMode.value) {
        ouvertAvantJs.value = true;
        menuOpen.value = true;
        lockBodyScroll(true);
    } else if (!menuOpen.value) {
        // L'hydratation ne corrige pas les classes : sans ce nettoyage, un
        // `menu-open` posé par le relais resterait sur l'en-tête.
        entete?.classList.remove("menu-open");
        entete?.querySelector("button.burger")?.setAttribute("aria-expanded", "false");
    }
}

function toggleMenu() {
    if (adminMode.value) {
        if (window !== window.top) {
            try { window.parent.postMessage({ type: 'open-menu-editor' }, '*') } catch (e) { console.warn(e) }
            return
        }
        openMenuEditor();
    } else {
        menuOpen.value = !menuOpen.value;
        lockBodyScroll(menuOpen.value);
        if (menuOpen.value) {
            // Le focus passe dans le menu (1er lien) ; Échap / burger le rend.
            nextTick(() => mobileNavEl.value?.querySelector("a[href]")?.focus());
        }
    }
}

// Déjà sur l'accueil, NuxtLink vers la même route ne fait rien : on remonte en
// haut de page à la place (ce qui rejoue aussi l'animation « Bienvenue », pilotée
// par le défilement). Ailleurs, la navigation normale reprend la main.
// Le menu mobile fige le body et restaure la position à sa fermeture : on attend
// cette fermeture avant de remonter, sinon elle annulerait le défilement.
async function onLogoClick(e) {
    if (route.path !== "/") {
        closeMenu();
        return;
    }
    e.preventDefault();
    await closeMenu();
    const reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduit ? "auto" : "smooth" });
}

async function closeMenu() {
    if (menuOpen.value) {
        menuOpen.value = false;
        await nextTick();
        lockBodyScroll(false);
    }
}

const scrollY = ref(0);
function lockBodyScroll(lock) {
    if (lock) {
        scrollY.value = window.scrollY;
        document.body.style.overflow = "hidden";
        document.body.style.position = "fixed";
        document.body.style.top = `-${scrollY.value}px`;
        document.body.style.width = "100%";
        document.body.style.touchAction = "none";
    } else {
        document.body.style.overflow = "";
        document.body.style.position = "";
        document.body.style.top = "";
        document.body.style.width = "";
        document.body.style.touchAction = "";
        window.scrollTo(0, scrollY.value);
    }
}

function onScroll() {
    isScrolled.value = window.scrollY > 20;
}

watch(
    () => route.fullPath,
    () => {
        closeMenu();
    },
);

// La page affichée a-t-elle un hero à grand logo ? L'accueil, d'office (sans
// attendre le client : pas de saut à l'hydratation), puis le DOM après chaque
// navigation.
const pageAvecHero = ref(route.path === "/");
function detecterHero() {
    pageAvecHero.value = !!document.querySelector(".hero-name, .hero-title");
}
// Pendant la transition de page l'ancienne et la nouvelle page se relaient dans
// le DOM : on suit ce qui change dans <main>. Le rappel d'un MutationObserver
// passe avant l'affichage de l'image suivante : pas d'image avec un état périmé.
let observateurHero = null;
function surveillerHero() {
    const main = document.getElementById("contenu");
    if (!main || typeof MutationObserver === "undefined") return;
    observateurHero = new MutationObserver(detecterHero);
    observateurHero.observe(main, { childList: true, subtree: true });
}

// Nom du logo complet : jamais de saut en changeant de page. La part visible
// (`--nom-visible`, CSS plus bas) dépend de la page (hero ou non) et du
// défilement du hero ; les deux changent d'un coup pendant une navigation (la
// page remonte en haut alors que le hero est encore là, puis le hero disparaît).
// On FIGE donc la valeur affichée dès le début de la navigation, puis on la
// fait glisser en 0,6 s vers celle de la nouvelle page : fondu à l'apparition
// (bord doux), repli net. Mesuré image par image : avant, le nom déjà visible
// (accueil défilé) disparaissait d'un coup puis se redéployait.
const logoComplet = () => document.querySelector(".site-header .logo-complet");
const mouvementReduit = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const visible = (el) => parseFloat(getComputedStyle(el).getPropertyValue("--nom-visible"));
let maintienNom = null;
let glissementNom = null;
function figerNom() {
    const el = logoComplet();
    if (!el || mouvementReduit() || typeof el.animate !== "function") return;
    const v = visible(el);
    if (!Number.isFinite(v)) return;
    maintienNom?.cancel();
    glissementNom?.cancel();
    glissementNom = null;
    maintienNom = el.animate([{ "--nom-visible": `${v}%` }, { "--nom-visible": `${v}%` }], { duration: 1e9 });
}
function libererNom() {
    const el = logoComplet();
    if (!el || (!maintienNom && !glissementNom)) return;
    const depart = visible(el);
    maintienNom?.cancel();
    glissementNom?.cancel();
    maintienNom = glissementNom = null;
    const arrivee = visible(el);
    if (!Number.isFinite(depart) || !Number.isFinite(arrivee) || Math.abs(arrivee - depart) < 0.5) return;
    const bande = arrivee > depart ? "12%" : "0%";
    glissementNom = el.animate(
        [
            { "--nom-visible": `${depart}%`, "--nom-bande": bande },
            { "--nom-visible": `${arrivee}%`, "--nom-bande": bande },
        ],
        { duration: 600, easing: "ease" },
    );
    glissementNom.onfinish = () => { glissementNom = null; };
}
// Changement hero / pas de hero : la classe vient d'être posée (flush "post"),
// le nom glisse depuis la valeur figée vers la nouvelle.
watch(pageAvecHero, () => {
    if (!maintienNom && !glissementNom) figerNom();
    libererNom();
}, { flush: "post" });
const nuxtApp = useNuxtApp();
let minuteurNom = 0;
const retirerHooksNom = [
    nuxtApp.hook("page:start", () => { if (!adminMode.value) figerNom(); }),
    // Navigation sans changement hero / pas de hero : on relâche une fois la
    // nouvelle page en place (fin de sortie de l'ancienne), avec un filet.
    nuxtApp.hook("page:finish", () => {
        clearTimeout(minuteurNom);
        minuteurNom = setTimeout(() => { if (maintienNom) libererNom(); }, 1200);
    }),
    nuxtApp.hook("page:transition:finish", () => {
        nextTick(() => requestAnimationFrame(() => { if (maintienNom) libererNom(); }));
    }),
];

onMounted(() => {
    isMounted.value = true;
    reprendreMenuAvantHydratation();
    detecterHero();
    surveillerHero();
    window.addEventListener("scroll", onScroll);
    document.addEventListener("keydown", handleEscape);
    mobileMq.value = window.matchMedia("(min-width: 769px)");
    mobileMq.value.addEventListener("change", handleDesktopMediaChange);
    loadSiteSettings();
    prechargeMenu();
});

onUnmounted(() => {
    observateurHero?.disconnect();
    retirerHooksNom.forEach((retirer) => retirer());
    clearTimeout(minuteurNom);
    maintienNom?.cancel();
    glissementNom?.cancel();
    window.clearTimeout(preloadTimer);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("keydown", handleEscape);
    mobileMq.value?.removeEventListener("change", handleDesktopMediaChange);
    document.body.style.overflow = "";
});
</script>

<style scoped>
.site-header.souris .burger:focus-visible,
.site-header.souris .nav-mobile a:focus-visible {
    outline: none;
}
.site-header.menu-pending .nav-desktop,
.site-header.menu-pending .nav-mobile {
    visibility: hidden;
}
.site-header.menu-defauts.menu-pending .nav-mobile {
    visibility: visible;
}
/* Sans JavaScript : voir assets/css/no-js.css (un `:global(html.no-js) .x`
   ici compilerait en `html.no-js` seul). */

.site-header {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 1000;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border-light);
    transition: box-shadow 0.3s ease;
}

.site-header.scrolled {
    box-shadow: 0 2px 20px rgba(6, 72, 134, 0.16);
}

.header-inner {
    max-width: 1400px;
    margin: 0 auto;
    padding: 10px 24px;
    display: flex;
    align-items: center;
    gap: 24px;
    position: relative;
}

.brand {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    flex-shrink: 0;
}

.logo {
    height: 44px;
    width: auto;
    object-fit: contain;
    display: block;
}

/* Logo avec le nom (réglage ⚙️ Config) : 6,3 fois plus large que haut, à 52 px
   il mangeait toute la place du menu, dont les libellés passaient sur deux
   lignes. Plus bas sur ordinateur, encore un peu plus sur écran moyen. */
.logo-complet {
    height: 36px;
}

/* Sur une page dont le hero porte un grand logo (l'accueil), l'en-tête ne
   montre d'abord que le symbole : le nom n'apparaît qu'une fois le logo du
   hero parti sous l'en-tête, en se déployant à droite du symbole. Jamais deux
   fois le même logo complet à l'écran, et le symbole ne disparaît pas. La
   place du nom est réservée d'avance (le menu ne bouge pas). Le logo du hero
   donne la timeline `--logo-hero` (BlockHero.vue) ; sur une page sans hero,
   elle est inactive et le logo complet reste visible, comme sur un navigateur
   sans timelines (Firefox). Hors admin et menu mobile ouvert (logo en blanc).
   72,6 % = part de logo-text.png à droite du symbole (colonnes 155 à 565). */
/* Le nom est masqué à droite par un dégradé (`mask-image`) dont le bord visible
   est `--nom-visible` : 100 % = logo entier, 27,4 % = symbole seul. Le bord
   vaut 100 % - `--nom-defile` × `--nom-actif` : `--nom-defile` est animé par la
   timeline du hero (72,6 % au repos, 0 % une fois le hero passé) et
   `--nom-actif` vaut 1 sur une page à hero, 0 ailleurs. Au changement de page,
   le passage de l'un à l'autre est animé en JavaScript (figerNom/libererNom).
   `--nom-bande` règle la largeur du bord doux : 12 % quand le nom apparaît sur
   une page sans hero, 0 % sur l'accueil, où le nom doit rester entièrement
   masqué au repos (un bord doux y laisserait voir son début). Propriétés
   enregistrées (@property) pour pouvoir les animer. */
@property --nom-defile {
    syntax: "<percentage>";
    inherits: false;
    initial-value: 72.6%;
}
@property --nom-actif {
    syntax: "<number>";
    inherits: false;
    initial-value: 0;
}
@property --nom-bande {
    syntax: "<percentage>";
    inherits: false;
    initial-value: 12%;
}
@property --nom-visible {
    syntax: "<percentage>";
    inherits: false;
    initial-value: 100%;
}
@supports (animation-timeline: view()) {
    .site-header.suit-hero:not(.menu-open) .logo-complet {
        --nom-visible: calc(100% - var(--nom-defile) * var(--nom-actif));
        --nom-bande: 12%;
        -webkit-mask-image: linear-gradient(to right, #000 var(--nom-visible), transparent calc(var(--nom-visible) + var(--nom-bande)));
        mask-image: linear-gradient(to right, #000 var(--nom-visible), transparent calc(var(--nom-visible) + var(--nom-bande)));
        animation: logo-nom-apparait linear both;
        animation-timeline: --logo-hero;
        animation-range: exit 0% exit 100%;
    }
    .site-header.suit-hero.avec-hero:not(.menu-open) .logo-complet {
        --nom-actif: 1;
        /* Au repos sur l'accueil, le nom doit être entièrement masqué : un bord
           doux laisserait voir son début. Pas de bord doux ici. */
        --nom-bande: 0%;
    }
}
@keyframes logo-nom-apparait {
    from {
        --nom-defile: 72.6%;
    }
    to {
        --nom-defile: 0%;
    }
}
@media (max-width: 1240px) {
    .logo-complet {
        height: 30px;
    }
}

.nav-desktop {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
}

.nav-desktop a,
.nav-admin-link {
    white-space: nowrap;
    padding: 8px 12px;
    font-weight: 500;
    color: #064886;
    text-decoration: none;
    transition: color 0.2s;
    font-size: 0.95em;
    font-family: Helvetica, Arial, sans-serif;
}

/* Le lien de la page courante passe en gras : sans réserve, il s'élargissait
   et tous les liens suivants glissaient à l'arrivée sur la page (16 px pour
   « Événement sur inscription »). Chaque lien prend d'office la largeur de son
   libellé en gras (copie invisible, hauteur nulle), et la bordure de la page
   courante est déjà là, transparente, pour ne rien décaler verticalement. */
.nav-desktop a[data-label] {
    display: inline-grid;
    justify-items: center;
    border-bottom: 2px solid transparent;
}
.nav-desktop a[data-label]::after {
    content: attr(data-label);
    font-weight: 600;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    pointer-events: none;
    user-select: none;
}

.nav-desktop a:hover,
.nav-admin-link:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
}

.nav-desktop a.active:not(.nav-membre-link),
.nav-admin-link.active {
    color: #c8323c;
    text-decoration: none;
    border-bottom: 2px solid #c8323c;
    font-weight: 600;
}
.nav-admin-link.dimmed {
    opacity: 0.5;
}

.nav-membre-link {
    margin-left: auto;
    padding: 6px 14px;
    border: 1px solid rgba(6, 72, 134, 0.35);
    border-radius: 999px;
    font-size: 0.85em;
    white-space: nowrap;
}

.nav-membre-link:hover,
.nav-membre-link.active {
    background: #064886;
    color: #fff;
}

.nav-mobile .nav-membre-link {
    margin-left: 0;
    align-self: flex-start;
    margin-top: 8px;
}

.nav-desktop-socials {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: 12px;
}

.nav-desktop-socials a {
    display: flex;
    align-items: center;
    padding: 6px;
    color: #064886;
    transition: color 0.2s;
}

.nav-desktop-socials a:hover {
    color: #c8323c;
}

.header-mobile-socials {
    display: none;
}

.burger {
    display: none;
    flex-direction: column;
    gap: 5px;
    background: none;
    border: none;
    cursor: pointer;
    padding: 14px 10px;
    position: absolute;
    right: 14px;
    top: 50%;
    transform: translateY(-50%);
}

.burger span {
    display: block;
    width: 24px;
    height: 2px;
    background: var(--text-dark);
    border-radius: 2px;
    transition:
        transform 0.3s,
        opacity 0.3s;
}

.site-header.menu-open .burger span:nth-child(1) {
    transform: translateY(7px) rotate(45deg);
}
.site-header.menu-open .burger span:nth-child(2) {
    opacity: 0;
}
.site-header.menu-open .burger span:nth-child(3) {
    transform: translateY(-7px) rotate(-45deg);
}

.nav-mobile {
    display: none;
    flex-direction: column;
    padding: 0 24px 16px;
    border-top: 1px solid var(--border-light);
    gap: 4px;
    position: relative;
    z-index: 10;
}

.nav-mobile::before {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(
        180deg,
        rgba(0, 0, 0, 0.35),
        rgba(0, 0, 0, 0.55)
    );
    z-index: -1;
}

.site-header.menu-open .nav-mobile {
    display: flex;
}

.nav-mobile a,
.nav-mobile .nav-admin-link {
    padding: 12px 16px;
    border-radius: 10px;
    font-weight: 500;
    color: #ffffff;
    text-decoration: none;
    transition: color 0.2s;
    font-family: Helvetica, Arial, sans-serif;
}

.nav-mobile a:hover,
.nav-mobile .nav-admin-link:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
}

.nav-mobile a.active:not(.nav-membre-link),
.nav-mobile .nav-admin-link.active {
    color: #ffd9dc;
    text-decoration: none;
    border-bottom: 2px solid #ffd9dc;
    font-weight: 600;
}
.nav-mobile .nav-admin-link.dimmed {
    opacity: 0.5;
}
.nav-mobile a.sub-link,
.nav-mobile .nav-admin-link.sub-link {
    padding-left: 32px;
    font-size: 0.9em;
    color: rgba(255, 255, 255, 0.84);
}

.nav-desktop a:focus-visible,
.nav-mobile a:focus-visible,
.burger:focus-visible {
    outline: 2px solid #ef4b54;
    outline-offset: 2px;
}

.header-spacer {
    height: 70px;
}

@media (max-width: 768px) {
    .nav-desktop,
    .desktop-only {
        display: none;
    }
    .burger {
        display: flex;
    }
    .header-mobile-socials {
        display: flex;
        align-items: center;
        gap: 2px;
        position: absolute;
        right: 58px;
        top: 50%;
        transform: translateY(-50%);
    }
    .header-mobile-socials :deep(a) {
        display: flex;
        padding: 6px;
        color: #064886;
    }
    .site-header.menu-open .header-mobile-socials {
        display: none;
    }

    .site-header {
        backdrop-filter: none;
        background: rgba(255, 255, 255, 0.98);
    }
    .site-header.menu-open {
        background: #064886;
        border-bottom: none;
        box-shadow: none;
    }
    .site-header.menu-open .burger span {
        background: white;
    }
    .site-header.menu-open .logo {
        filter: brightness(0) invert(1);
    }
    /* Même hauteur que le panneau du menu (top: 52px) et que .header-spacer :
       avec 48 px, une bande de 4 px laissait voir la page entre la barre bleue
       et le panneau — un texte « qu'on devine » qui bougeait avec le défilement. */
    .header-inner {
        padding: 10px 16px;
        gap: 12px;
        min-height: 52px;
        box-sizing: border-box;
    }
    .logo {
        height: 28px;
    }
    .brand-name {
        font-size: 0.98em;
    }
    .nav-mobile {
        position: fixed;
        top: 52px;
        left: 0;
        right: 0;
        bottom: 0;
        /* Fond opaque sous la photo : tant qu'elle n'est pas arrivée (premier
           toucher, réseau mobile), le voile à 90 % laissait voir la page
           derrière le menu (grand logo de l'accueil, textes). */
        background-color: #06305c;
        background-size: cover;
        background-position: center center;
        background-repeat: no-repeat;
        padding: 0 16px;
        overflow-y: auto;
        border-top: none;
        box-shadow: none;
        align-items: center;
    }

    .nav-mobile::before {
        background: linear-gradient(
            180deg,
            rgba(6, 72, 134, 0.9),
            rgba(6, 40, 80, 0.94)
        );
    }

    .site-header.menu-open .nav-mobile {
        display: flex;
        flex-direction: column;
    }
    .nav-links {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 20px 0;
        margin: auto;
    }
    .nav-links a {
        padding: 8px 0;
        font-size: 1.15em;
        font-weight: 700;
        color: #ffffff;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
        text-decoration: none;
        text-align: left;
    }
    .nav-links a.sub-link,
    .nav-links .nav-admin-link.sub-link {
        padding-left: 20px;
    }
    .nav-mobile a:hover {
        text-decoration: underline;
        text-underline-offset: 5px;
    }
    .nav-mobile a.active {
        color: #ffd9dc;
        border-bottom: 2px solid #ffd9dc;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
    }
    .nav-mobile a.sub-link,
    .nav-mobile .nav-admin-link.sub-link {
        padding-left: 24px;
    }
    .nav-mobile-socials {
        padding: 20px 0 24px;
        display: flex;
        gap: 16px;
        justify-content: center;
        flex-shrink: 0;
        align-self: stretch;
    }
    .nav-mobile-socials :deep(a) {
        color: #064886;
        padding: 0;
        font-size: 0;
        text-shadow: none;
        background: rgba(255, 255, 255, 0.85);
        border-radius: 50%;
        width: 44px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .nav-mobile-socials :deep(a:hover) {
        background: rgba(255, 255, 255, 1);
        text-decoration: none;
    }
    .header-spacer {
        height: 52px;
    }
}
</style>

<style>
/* Global fallback: ensure site header is offset below admin toolbar when in admin mode */
#app-root.admin-mode .site-header {
    top: var(--admin-offset, 48px) !important;
}
/* Spacer = header height only — admin toolbar already pushes down in flow */
#app-root.admin-mode .header-spacer {
    height: 72px;
}
@media (max-width: 768px) {
    #app-root.admin-mode .header-spacer {
        height: 52px;
    }
}
/* In mobile admin mode, shift nav-mobile down to account for admin toolbar */
@media (max-width: 768px) {
    #app-root.admin-mode .nav-mobile {
        top: calc(52px + var(--admin-offset, 48px));
    }
}
</style>
