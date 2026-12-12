<template>
    <section
        class="block-hero block-main-hero"
        :data-block-id="blockId"
        :class="visibilityClasses"
        :style="{
            minHeight: height ? height + 'px' : undefined,
            height: height ? height + 'px' : 'auto',
        }"
    >
        <picture class="hero-bg-picture">
            <source v-if="imageWebp" :srcset="imageWebp" type="image/webp" />
            <img :src="image" alt="" class="hero-bg" data-field-key="image" />
        </picture>
        <div
            v-if="overlay"
            class="hero-overlay"
            :style="{ background: overlayColor }"
        />

        <!-- Entrée en CSS pur (animation jouée dès le premier affichage) : elle ne
             dépend plus de l'hydratation. Avant, le logo restait à opacity 0
             jusqu'à onMounted, soit plusieurs secondes après l'arrivée de
             l'image sur une première visite (JS pas encore en cache), et pour
             toujours si l'hydratation échouait. -->
        <div class="hero-content">
            <template v-if="overlayText">
                <h1 class="hero-title" data-field-key="overlayText" :style="{ color: textColor, ...fieldFontStyle(fieldFonts, 'overlayText', fieldFontSizes) }">
                    {{ overlayText }}
                </h1>
            </template>
            <template v-else-if="!imgError">
                <img
                    :src="nameImage"
                    alt="Cieux Ouverts"
                    class="hero-name"
                    data-field-key="nameImage"
                    fetchpriority="high"
                    @error="onImgError"
                />

            </template>
            <template v-else>
                <h1 class="hero-title" :style="{ color: textColor }">
                    Église Cieux Ouverts
                </h1>
            </template>
        </div>
    </section>
</template>

<script setup>
import { ref, computed } from "vue";
import { fieldFontStyle } from "~/utils/fonts.js";
import { versionWebp } from "~/utils/imagesWebp.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
    blockId: { type: String, default: "" },
    visibility: { type: Object, default: () => ({}) },
    fieldFonts: { type: Object, default: () => ({}) },
    fieldFontSizes: { type: Object, default: () => ({}) },
    image: { type: String, default: "/foule-croix.png" },
    nameImage: { type: String, default: "" },
    logoImage: { type: String, default: "" },
    height: { type: [Number, String], default: 700 },
    overlay: { type: Boolean, default: false },
    overlayColor: { type: String, default: "rgba(0,0,0,0.3)" },
    overlayText: { type: String, default: "" },
    textColor: { type: String, default: "#064886" },
    showButton: { type: Boolean, default: false },
    isTriggered: { type: Boolean, default: false },
});

const { visibility = {} } = props;

// Même raison que le préchargement du logo du menu (nuxt.config.ts) : l'image
// titre passerait sinon derrière tous les bundles JS à la première visite.
useHead(() => ({
    link: !props.overlayText && props.nameImage
        ? [{ rel: "preload", as: "image", href: props.nameImage, fetchpriority: "high", tagPriority: "critical" }]
        : [],
}));

// Version WebP de l'image de fond quand elle existe (utils/imagesWebp.js).
const imageWebp = computed(() => versionWebp(props.image));

const imgError = ref(false);
function onImgError() {
    imgError.value = true;
}

const visibilityClasses = computed(() => ({
    "hide-mobile": visibility.mobile === false,
    "hide-tablet": visibility.tablet === false,
    "hide-desktop": visibility.desktop === false,
}));
</script>

<style scoped>
.block-main-hero {
    container-type: inline-size;
    position: relative;
    width: 100%;
    margin-left: 0;
    height: 72vh;
    min-height: 420px;
    display: flex;
    align-items: center;
    justify-content: center;
    /* `clip` et non `hidden` : `hidden` crée un conteneur de défilement et la
       timeline du logo (`--logo-hero`, plus bas) s'y calerait au lieu de la
       page — l'en-tête n'apparaîtrait jamais. */
    overflow: clip;
    margin-top: -70px;
    /* Teinte moyenne de la photo par défaut (/foule-croix.png, ciel et nuages
       pâles) : tant que l'image de 900 Ko n'est pas arrivée, la bannière est
       déjà à sa place et de la bonne couleur. Sans elle, la zone restait blanche
       puis la photo se dessinait de haut en bas par-dessus, ce qui se voyait
       comme un à-coup du bandeau sur une connexion lente. */
    background-color: #e2e5e6;
}

.hero-bg {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    z-index: 0;
}

.hero-content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 40px;
    animation: hero-entree 1.2s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
@keyframes hero-entree {
    from {
        opacity: 0;
        transform: translateY(80px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}
@media (prefers-reduced-motion: reduce) {
    .hero-content {
        animation: none;
    }
}

/* If admin mode, show content immediately for editing */
.admin-mode .block-main-hero .hero-content {
    animation: none;
}

.hero-overlay {
    position: absolute;
    inset: 0;
    z-index: 0;
}
.hero-title {
    font-family: var(--font-heading);
    font-size: 3.2rem;
    margin: 0;
    text-align: center;
}

.hero-name {
    width: 100%;
    max-width: 575px;
    height: auto;
    object-fit: contain;
}

/* Le logo (ou le titre) du hero pilote l'apparition du logo de l'en-tête
   (SiteHeader.vue, `.suit-hero`) : tant qu'il est à l'écran, l'en-tête n'a pas
   le sien, ce qui évitait le doublon des deux logos côte à côte. Marge haute =
   hauteur de l'en-tête, pour que le fondu se fasse quand le logo glisse
   dessous. `timeline-scope: --logo-hero` est posé sur :root (main.css). */
.hero-name,
.hero-title {
    view-timeline-name: --logo-hero;
    view-timeline-axis: block;
    view-timeline-inset: 60px 0;
}

.hero-logo {
    width: 100%;
    max-width: 150px;
    height: auto;
    object-fit: contain;
}

@container (max-width: 768px) {
    .block-main-hero {
        margin-top: -56px;
        min-height: 360px;
    }
    .hero-name {
        max-width: 80vw;
    }
    .hero-logo {
        max-width: 100px;
    }
}

@container (max-width: 600px) {
    .block-main-hero {
        height: 60vh;
        min-height: 300px;
    }
    .hero-name {
        max-width: 85vw;
    }
    .hero-logo {
        max-width: 80px;
    }
    .hero-content {
        gap: 24px;
    }
}
</style>
