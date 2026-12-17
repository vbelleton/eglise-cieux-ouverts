/**
 * Page Builder — Définition des types de blocs
 * Chaque bloc a : type, label, icône, props par défaut, schema de propriétés éditables
 */

// Slugs occupés par une route statique dédiée (pages/*.vue) : jamais
// atteignables via le catch-all pages/[slug].vue. Source de vérité unique,
// importée à la fois côté client (useMenuEditor, pour filtrer/masquer ces
// entrées de la liste des pages custom) et côté serveur
// (server/api/pages/index.post.ts, pour interdire leur création — sans ça
// un admin pouvait créer une page "Contact" ou "Photos" en Firestore qui
// n'était jamais rendue nulle part, l'URL restant capturée par le fichier
// statique).
export const HARDCODED_SLUGS = ["accueil", "contact", "messages", "event-list", "agenda", "photos", "membre", "dons"];

export const ANIMATIONS = [
  { id: "none", label: "Aucune", css: "" },
  { id: "fadeIn", label: "Apparition", css: "anim-fadeIn" },
  { id: "slideUp", label: "Glisse haut", css: "anim-slideUp" },
  { id: "slideLeft", label: "Glisse gauche", css: "anim-slideLeft" },
  { id: "portal", label: "Portail 3D", css: "anim-portal" },
  { id: "zoom", label: "Zoom entrant", css: "anim-zoom" },
  { id: "bounce", label: "Rebond", css: "anim-bounce" },
  { id: "flip", label: "Flip horizontal", css: "anim-flip" },
  { id: "wave", label: "Vague", css: "anim-wave" },
];

// Blocs dotés de leur PROPRE animation, écrite dans le composant (titre qui
// se déploie lettre par lettre pour Bienvenue, colonnes de Contact, etc.).
// Elle est neutralisée par défaut, sans quoi elle se cumulerait à l'animation
// choisie et la masquerait — bien plus spectaculaire, c'est elle qu'on voyait
// quel que soit le choix. Ces blocs reçoivent donc une option supplémentaire
// pour la rétablir explicitement.
export const BLOCS_AVEC_ANIMATION_PROPRE = ["bienvenue", "contact", "vision"];

/** Valeur du choix « garder l'animation d'origine du bloc ». */
export const ANIMATION_ORIGINE = { id: "origine", label: "D'origine" };

const DEFAULT_MESSAGES_BODY = `<p>Les messages partages a l'eglise ne sont pas faits pour s'arreter au dimanche.</p><p>📺 Replonge dans la parole sur notre chaine YouTube :</p><ul><li>(Re)decouvre les messages qui t'ont touche.</li><li>Laisse Dieu te parler a nouveau, ou d'une maniere nouvelle.</li><li>Partage-les avec tes proches pour semer l'esperance autour de toi.</li></ul><p>Que ce soit pour approfondir, reentendre une parole qui t'a marque(e), ou rester connecte(e) dans la semaine, ces moments sont la pour toi.</p><p><strong>Abonne-toi des maintenant pour ne rien manquer et garde la flamme allumee.</strong></p>`;
const DEFAULT_MESSAGES_GRADIENT = `radial-gradient(circle at 94.35% 89.61%, #054886 0%, 20%, rgba(5, 72, 134, 0) 40%), radial-gradient(circle at 9.07% 95.57%, rgba(238, 108, 113, 0.99) 0%, 25%, rgba(238, 108, 113, 0) 50%), radial-gradient(circle at 4.04% 13.51%, #054886 0%, 42%, rgba(5, 72, 134, 0) 70%), radial-gradient(circle at 93.32% 10.65%, #EF4B54 0%, 42%, rgba(239, 75, 84, 0) 70%), radial-gradient(circle at 48.90% 49.52%, #FFFFFF 0%, 100%, rgba(255, 255, 255, 0) 100%)`;
// Le bloc Contact a deux mises en page : dès qu'une URL de carte est
// renseignée, il passe en « page Contact » (formulaire + carte), qui n'affiche
// ni l'image, ni les questions d'introduction, ni les réseaux sociaux. Ces
// réglages sont alors masqués dans l'éditeur plutôt que d'y rester sans effet.
const avecCarte = (props) => Boolean(props?.mapEmbedUrl);
// Questions d'intro du contact : seulement en mise en page sans carte, et si
// l'interrupteur « Questions intro » n'est pas coupé (absent = affiché).
const sansQuestions = (props) => avecCarte(props) || props?.showQuestions === false;
// ─── TYPES DE BLOCS ────────────────────────────────────────────────────────────
export const BLOCK_TYPES = {
  hero: {
    label: "Hero (bannière)",
    icon: "🖼️",
    category: "hero",
    animations: "none",
    defaults: {
      image: "/foule-croix.png",
      height: 700,
      overlay: false,
      overlayColor: "rgba(0,0,0,0.3)",
      overlayText: "",
      textColor: "#064886",
      showButton: false,
      nameImage: "/images/hero-name-image.png",
    },
    schema: [
      { key: "image", label: "Image", type: "image" },
      { key: "nameImage", label: "Image titre", type: "image" },
      {
        key: "height",
        label: "Hauteur (px)",
        type: "number",
        min: 200,
        max: 900,
      },
      { key: "overlay", label: "Overlay sombre", type: "boolean" },
      { key: "overlayColor", label: "Fond overlay", type: "color", hiddenWhen: (p) => !p?.overlay },
      { key: "overlayText", label: "Texte principal (remplace logo)", type: "text" },
      { key: "textColor", label: "Couleur texte", type: "color", hiddenWhen: (p) => !p?.overlayText },
    ],
  },

  bienvenue: {
    label: "Bienvenue (lettres)",
    icon: "✨",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "BIENVENUE",
      subtitle: "à votre église",
      backgroundColor: "#ffffff",
      textColor: "#064886",
      animation: "portal",
      fontSize: 5,
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre", type: "text" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
      {
        key: "fontSize",
        label: "Taille police (titre uniquement, em)",
        type: "number",
        min: 2,
        max: 10,
      },
    ],
  },

  activities: {
    label: "Grille d'activités",
    icon: "🗂️",
    category: "content",
    animations: "wrapper",
    defaults: {
      items: [
        {
          title: "Rencontre du dimanche",
          description:
            "Un temps hebdomadaire pour se retrouver, célébrer et échanger ensemble.\n\nDécrivez ici le déroulé type : accueil, temps de louange, message, temps de prière.",
          image: "/images/activites-celebration.jpg",
        },
        {
          title: "Groupe de partage",
          description:
            "Un petit groupe qui se réunit régulièrement pour discuter, prier et grandir ensemble.\n\nPrécisez ici le rythme, le lieu et le public visé.",
          image: "/images/activites-priere.jpg",
        },
        {
          title: "Repas convivial",
          description:
            "Un moment de partage autour d'un repas, ouvert à tous.\n\nIndiquez ici la fréquence et les modalités de participation.",
          image: "/images/activites-repas.jpg",
        },
      ],
      // "none" conserve l'apparence actuelle : ces blocs n'avaient aucune
      // animation avant l'ajout du sélecteur.
      animation: "none",
    },
    schema: [
      {
        key: "items",
        label: "Activités",
        type: "array",
        subFields: [
          { key: "title", label: "Titre", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
          { key: "image", label: "URL image", type: "text" },
        ],
      },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  textImage: {
    label: "Texte + Image",
    icon: "📝",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Titre de la section",
      subtitle: "",
      body: "Contenu de la section.",
      image: "/photos/salle.jpg",
      images: [],
      reverse: false,
      visualStyle: "default",
      ctaText: "",
      ctaLink: "",
      buttons: [],
      backgroundColor: "#ffffff",
      textColor: "#1a1a2e",
      animation: "slideLeft",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre", type: "text" },
      { key: "body", label: "Contenu", type: "richtext" },
      { key: "image", label: "Image principale", type: "image" },
      { key: "images", label: "Images supplémentaires (galerie)", type: "images" },
      { key: "reverse", label: "Image à gauche", type: "boolean" },
      {
        key: "visualStyle",
        label: "Style visuel",
        type: "select",
        options: ["default", "messagesLaptop"],
      },
      { key: "ctaText", label: "Texte bouton principal", type: "text" },
      { key: "ctaLink", label: "Lien bouton principal", type: "text" },
      {
        key: "buttons",
        label: "Boutons supplémentaires",
        type: "array",
        subFields: [
          { key: "text", label: "Texte", type: "text" },
          { key: "link", label: "Lien", type: "text" },
        ],
      },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
    templates: [
      { id: "blank", label: "Vierge", icon: "📝", props: {} },
      {
        id: "ministry-presentation",
        label: "Présentation d'un ministère",
        icon: "🙌",
        props: {
          title: "Nom du ministère",
          subtitle: "Une équipe à votre service",
          body: "Présentez ici la mission et les activités de ce ministère.",
          ctaText: "En savoir plus",
          ctaLink: "/contact",
        },
      },
      {
        id: "event-highlight",
        label: "Mise en avant d'un événement",
        icon: "📅",
        props: {
          title: "Nom de l'événement",
          subtitle: "Date à préciser",
          body: "Décrivez l'événement, le lieu et comment s'inscrire.",
          reverse: true,
          ctaText: "S'inscrire",
          ctaLink: "/contact",
        },
      },
    ],
  },

  rejoins: {
    label: "Rejoins-nous",
    icon: "🤝",
    category: "content",
    animations: "internal",
    defaults: {
      title: "Rejoins-nous",
      subtitle: "Chaque dimanche",
      location: "à Morlaix",
      horaires: [
        { heure: "9h30", label: "Accueil café" },
        { heure: "10h00", label: "Célébration" },
      ],
      horairesPosition: "dessous",
      backgroundGradient:
        "linear-gradient(to bottom, #064886 0%, #e58b8b 100%)",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre", type: "text" },
      { key: "location", label: "Lieu", type: "text" },
      { key: "horairesPosition", label: "Position des horaires", type: "select", options: ["dessous", "cote"] },
      { key: "backgroundGradient", label: "Fond (CSS)", type: "text" },
      {
        key: "horaires",
        label: "Horaires",
        type: "array",
        subFields: [
          { key: "heure", label: "Heure", type: "text" },
          { key: "label", label: "Libellé", type: "text" },
        ],
      },
    ],
  },

  aspirations: {
    label: "Nos aspirations",
    icon: "🌟",
    category: "content",
    animations: "internal",
    defaults: {
      title: "Nos aspirations",
      items: [
        "Accueillir chacun avec bienveillance",
        "Célébrer et vivre notre foi ensemble",
        "Accompagner et soutenir les uns les autres",
        "Partager et transmettre nos convictions",
      ],
      backgroundColor: "#064886",
      textColor: "#ffffff",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "items", label: "Aspirations", type: "array", itemType: "text" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
    ],
  },

  contact: {
    label: "Formulaire contact",
    icon: "✉️",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Tu veux nous contacter ?",
      addressTitle: "",
      addressLine: "",
      image: "",
      mapEmbedUrl: "",
      backgroundColor: "#064886",
      backgroundGradient: "#064886",
      textColor: "#ffffff",
      showQuestions: true,
      showSocials: true,
      labelPrenom: "Prénom",
      labelNom: "Nom de famille",
      labelVille: "Ville",
      labelEmail: "Email",
      labelMessage: "Ton message",
      showVille: true,
      showNewsletter: true,
      newsletterText: "Oui, je souhaite m'abonner à la newsletter.",
      submitText: "C'est parti !",
      successText: "Message envoyé, à bientôt !",
      requiredNote: "Les champs marqués d'un * sont obligatoires.",
      question1: "Tu as une question ?",
      question2: "Tu désires parler à un pasteur ?",
      question3: "Tu souhaites recevoir notre newsletter ?",
      sendingText: "Envoi...",
      errorRequiredText: "Merci de renseigner les champs obligatoires.",
      errorEmailText: "Merci de saisir une adresse email valide.",
      errorShortText: "Ton message est un peu trop court.",
      mapTitle: "Carte — Église Cieux Ouverts Morlaix",
      mapButtonText: "Afficher la carte",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "addressTitle", label: "Adresse titre", type: "text", hiddenWhen: (p) => !avecCarte(p) },
      { key: "addressLine", label: "Adresse ligne", type: "text", hiddenWhen: (p) => !avecCarte(p) },
      { key: "image", label: "Image gauche", type: "image", hiddenWhen: avecCarte },
      { key: "mapEmbedUrl", label: "URL carte", type: "text" },
      { key: "backgroundGradient", label: "Fond (CSS)", type: "text", hiddenWhen: avecCarte },
      { key: "textColor", label: "Texte couleur", type: "color", hiddenWhen: avecCarte },
      { key: "showQuestions", label: "Questions intro", type: "boolean", hiddenWhen: avecCarte },
      { key: "showSocials", label: "Réseaux sociaux", type: "boolean", hiddenWhen: avecCarte },
      { key: "question1", label: "Question d'intro 1", type: "text", hiddenWhen: sansQuestions },
      { key: "question2", label: "Question d'intro 2", type: "text", hiddenWhen: sansQuestions },
      { key: "question3", label: "Question d'intro 3", type: "text", hiddenWhen: sansQuestions },
      { key: "requiredNote", label: "Mention des champs obligatoires", type: "text" },
      { key: "labelPrenom", label: "Champ « prénom »", type: "text", group: "formulaire" },
      { key: "labelNom", label: "Champ « nom »", type: "text", group: "formulaire" },
      { key: "showVille", label: "Demander la ville", type: "boolean", group: "formulaire" },
      { key: "labelVille", label: "Champ « ville »", type: "text", group: "formulaire" },
      { key: "labelEmail", label: "Champ « e-mail »", type: "text", group: "formulaire" },
      { key: "labelMessage", label: "Champ « message »", type: "text", group: "formulaire" },
      { key: "showNewsletter", label: "Proposer la newsletter", type: "boolean", group: "formulaire" },
      { key: "newsletterText", label: "Texte de la case newsletter", type: "text", group: "formulaire" },
      { key: "submitText", label: "Texte du bouton d'envoi", type: "text", group: "formulaire" },
      { key: "successText", label: "Message après l'envoi", type: "text", group: "formulaire" },
      { key: "sendingText", label: "Bouton pendant l'envoi", type: "text", group: "textes" },
      { key: "errorRequiredText", label: "Erreur : champ obligatoire vide", type: "text", group: "textes" },
      { key: "errorEmailText", label: "Erreur : e-mail invalide", type: "text", group: "textes" },
      { key: "errorShortText", label: "Erreur : message trop court", type: "text", group: "textes" },
      { key: "mapTitle", label: "Titre de la carte (avant affichage)", type: "text", group: "textes", hiddenWhen: (p) => !avecCarte(p) },
      { key: "mapButtonText", label: "Bouton « afficher la carte »", type: "text", group: "textes", hiddenWhen: (p) => !avecCarte(p) },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  nousRejoindre: {
    label: "Nous rejoindre (Cercle)",
    icon: "⚪",
    category: "content",
    animations: "internal",
    defaults: {
      title: "Nous rejoindre",
      link: "/contact",
      backgroundGradient:
        "linear-gradient(to bottom, #d97777 0%, #064886 100%)",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "link", label: "Lien", type: "text" },
      { key: "backgroundGradient", label: "Fond (CSS)", type: "text" },
    ],
  },

  richText: {
    label: "Texte riche",
    icon: "📄",
    category: "content",
    animations: "wrapper",
    defaults: {
      content: "Écrivez votre texte ici...",
      backgroundColor: "#ffffff",
      backgroundGradient: "",
      textColor: "#1a1a2e",
      textAlign: "left",
      padding: 60,
      animation: "fadeIn",
    },
    schema: [
      { key: "content", label: "Contenu", type: "richtext" },
      { key: "backgroundColor", label: "Fond (couleur)", type: "color", hiddenWhen: (p) => Boolean(p?.backgroundGradient) },
      { key: "backgroundGradient", label: "Fond (dégradé)", type: "text" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      {
        key: "textAlign",
        label: "Alignement",
        type: "select",
        options: ["left", "center", "right"],
      },
      {
        key: "padding",
        label: "Espacement (px)",
        type: "number",
        min: 0,
        max: 200,
      },
      { key: "animation", label: "Animation", type: "animation" },
    ],
    templates: [
      { id: "blank", label: "Vierge", icon: "📄", props: {} },
      {
        id: "announcement",
        label: "Annonce",
        icon: "📢",
        props: {
          content:
            "<h2>Titre de l'annonce</h2><p>Détails de l'annonce à venir.</p>",
          backgroundColor: "#fff7e6",
          textColor: "#7a4a00",
          textAlign: "center",
        },
      },
      {
        id: "testimony",
        label: "Témoignage",
        icon: "💬",
        props: {
          content:
            "<p><em>« Un témoignage marquant à partager ici. »</em></p><p>— Nom du témoin</p>",
          backgroundColor: "#f8f9fa",
          textAlign: "left",
        },
      },
      {
        id: "article",
        label: "Article",
        icon: "📰",
        props: {
          content:
            "<h2>Titre de l'article</h2><p>Introduction...</p><p>Développement...</p>",
          textAlign: "left",
          padding: 80,
        },
      },
    ],
  },

  gallery: {
    label: "Galerie photos",
    icon: "🖼️",
    category: "media",
    animations: "wrapper",
    defaults: {
      title: "",
      textColor: "#064886",
      images: [],
      columns: 3,
      backgroundColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "images", label: "Images", type: "images" },
      { key: "columns", label: "Colonnes", type: "number", min: 1, max: 4 },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  spacer: {
    label: "Espace vide",
    icon: "↕️",
    category: "layout",
    animations: "none",
    defaults: {
      height: 60,
      backgroundColor: "transparent",
      text: "",
      image: "",
      contentAlign: "center",
      contentVerticalAlign: "middle",
    },
    schema: [
      {
        key: "height",
        label: "Hauteur (px)",
        type: "number",
        min: 10,
        max: 400,
      },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "text", label: "Texte (optionnel)", type: "textarea" },
      { key: "image", label: "Image (optionnelle)", type: "image" },
      {
        key: "contentAlign",
        label: "Alignement horizontal",
        type: "select",
        options: ["left", "center", "right"],
        hiddenWhen: (p) => !p?.text && !p?.image,
      },
      {
        key: "contentVerticalAlign",
        label: "Alignement vertical",
        type: "select",
        options: ["top", "middle", "bottom"],
        hiddenWhen: (p) => !p?.text && !p?.image,
      },
    ],
  },

  youtube: {
    label: "Vidéo YouTube",
    icon: "▶️",
    category: "media",
    animations: "wrapper",
    defaults: {
      videoId: "",
      title: "Message récent",
      backgroundColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      // `commun` : même valeur sur ordinateur, tablette et téléphone (voir
      // champsCommuns). Une vidéo différente selon l'écran n'a pas de sens, et
      // une surcharge mobile oubliée gardait l'ancienne vidéo sur téléphone.
      { key: "videoId", label: "ID ou URL YouTube", type: "text", commun: true, placeholder: "ID (ex: dQw4w9WgXcQ) ou lien complet youtube.com/watch?v=..." },
      { key: "title", label: "Titre de la vidéo (lu par les lecteurs d'écran)", type: "text", commun: true, noStyle: true },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  vision: {
    label: "Vision (citation)",
    icon: "🎯",
    category: "content",
    animations: "wrapper",
    defaults: {
      label: "Ce qui nous anime",
      quote:
        "Notre vision : voir des vies transformées et une communauté qui grandit ensemble.",
      ctaText: "",
      ctaLink: "",
      backgroundGradient: "#f8f9fa",
      textColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "label", label: "Label", type: "text" },
      { key: "quote", label: "Citation", type: "textarea" },
      { key: "ctaText", label: "Bouton texte (s'affiche avec un lien)", type: "text" },
      { key: "ctaLink", label: "Bouton lien (s'affiche avec un texte)", type: "text" },
      { key: "backgroundGradient", label: "Fond (CSS)", type: "text" },
      { key: "textColor", label: "Texte couleur", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  fullWidthImage: {
    label: "Image pleine largeur",
    icon: "🌆",
    category: "media",
    animations: "wrapper",
    defaults: {
      src: "",
      alt: "Image pleine largeur",
      height: 400,
      // "none" conserve l'apparence actuelle : ce bloc n'avait aucune
      // animation avant l'ajout du sélecteur.
      animation: "none",
    },
    schema: [
      { key: "src", label: "Image", type: "image" },
      { key: "alt", label: "Texte alternatif", type: "text" },
      {
        key: "height",
        label: "Hauteur (px)",
        type: "number",
        min: 100,
        max: 800,
      },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  equipe: {
    label: "Équipe (membres)",
    icon: "👥",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Notre équipe",
      subtitle: "",
      members: [
        { name: "Prénom Nom", role: "Pasteur", photo: "", description: "" },
      ],
      columns: 3,
      backgroundColor: "#ffffff",
      textColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre", type: "text" },
      {
        key: "members",
        label: "Membres",
        type: "array",
        subFields: [
          { key: "name", label: "Nom", type: "text" },
          { key: "role", label: "Rôle", type: "text" },
          { key: "photo", label: "URL photo", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
        ],
      },
      { key: "columns", label: "Colonnes", type: "number", min: 1, max: 4 },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  louange: {
    label: "Louange — postes ouverts",
    icon: "🎤",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Rejoins l'équipe louange",
      intro: "Nous cherchons des personnes pour servir dans la louange. Postule au poste qui te correspond !",
      positions: [
        {
          key: "chant",
          poste: "Chant",
          description: "Chanter lors des cultes du dimanche.",
          places: 2,
        },
      ],
      placesText: "{nombre} place{s} à pourvoir",
      applyText: "Je postule !",
      sendingText: "Envoi…",
      appliedText: "Candidature envoyée ✓",
      successText: "Candidature envoyée ! L'équipe te répondra bientôt.",
      errorText: "Impossible d'envoyer la candidature (déjà postulé ?).",
      backgroundColor: "#ffffff",
      textColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "intro", label: "Introduction", type: "textarea" },
      {
        key: "positions",
        label: "Postes",
        type: "array",
        subFields: [
          { key: "key", label: "Clé (identifiant unique)", type: "text" },
          { key: "poste", label: "Poste", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
          { key: "places", label: "Places", type: "number", min: 1, max: 20 },
        ],
      },
      { key: "placesText", label: "Places à pourvoir ({nombre} et {s} pour le pluriel sont remplacés)", type: "text", group: "textes" },
      { key: "applyText", label: "Bouton pour postuler", type: "text", group: "textes" },
      { key: "sendingText", label: "Bouton pendant l'envoi", type: "text", group: "textes" },
      { key: "appliedText", label: "Bouton après candidature", type: "text", group: "textes" },
      { key: "successText", label: "Message après candidature", type: "text", group: "textes" },
      { key: "errorText", label: "Message si l'envoi échoue", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  faq: {
    label: "FAQ (accordéon)",
    icon: "❓",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Questions fréquentes",
      subtitle: "",
      items: [
        {
          question: "Comment se déroule un culte / une célébration ?",
          answer:
            "Décrivez ici le déroulé type : accueil, temps de louange, message et temps de prière.",
        },
      ],
      openFirst: false,
      backgroundColor: "#ffffff",
      textColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre", type: "text" },
      {
        key: "items",
        label: "Questions",
        type: "array",
        subFields: [
          { key: "question", label: "Question", type: "text", sizable: true },
          { key: "answer", label: "Réponse", type: "textarea", sizable: true },
        ],
      },
      { key: "openFirst", label: "Première question ouverte", type: "boolean" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  iconGrid: {
    label: "Grille à icônes",
    icon: "🔷",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Nos missions",
      items: [
        {
          icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjEuNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMTIgMTEuMmMtMS4yLTEuNS0zLjMtMS42LTQuNC0uMy0xLjEgMS4zLS45IDMuMS40IDQuNEwxMiAxOWwzLjktMy43YzEuMy0xLjMgMS41LTMuMS40LTQuNC0xLjEtMS4zLTMuMi0xLjItNC4zLjN6Ii8+PHBhdGggZD0iTTMuNSAxNC41YzAgMi43IDEuNyA0LjcgMy42IDVNMjAuNSAxNC41YzAgMi43LTEuNyA0LjctMy42IDUiLz48L3N2Zz4=",
          title: "Accueillir et vivre l'unité",
          description: "",
        },
        {
          icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjEuOCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMTIgM3YxOE03LjUgOC41aDkiLz48L3N2Zz4=",
          title: "Célébrer et cultiver la présence de Dieu",
          description: "",
        },
        {
          icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjEuNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMTIgNi4zYy0xLTEuMi0yLjctMS4zLTMuNi0uMi0uOSAxLjEtLjcgMi41LjMgMy41TDEyIDEzbDMuMy0zLjRjMS0xIDEuMi0yLjQuMy0zLjUtLjktMS4xLTIuNi0xLTMuNi4yeiIvPjxwYXRoIGQ9Ik01IDE0LjVjMCAzLjMgMy4xIDYgNyA2czctMi43IDctNiIvPjwvc3ZnPg==",
          title: "Accompagner et restaurer les vies",
          description: "",
        },
        {
          icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjEuNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48Y2lyY2xlIGN4PSI3IiBjeT0iOCIgcj0iMi4zIi8+PHBhdGggZD0iTTIuNiAxOGMwLTIuOCAyLTQuOCA0LjQtNC44czQuNCAyIDQuNCA0LjgiLz48Y2lyY2xlIGN4PSIxNi41IiBjeT0iNyIgcj0iMiIvPjxwYXRoIGQ9Ik0yMSAxNS4yYzAtMi4xLTEuNy0zLjctMy45LTMuNy0uNSAwLTEgLjEtMS41LjMiLz48cGF0aCBkPSJNMTUuMyAxNS4yaDQuNGEyIDIgMCAwIDEgMiAydjEuMWwxLjMgMS41LTIuMS0uNGgtNS42YTIgMiAwIDAgMS0yLTJ2LS4yYTIgMiAwIDAgMSAyLTJ6Ii8+PC9zdmc+",
          title: "Témoigner et former des disciples",
          description: "",
        },
      ],
      columns: 2,
      backgroundColor: "#FFFFFF",
      cardBackgroundColor: "#F2F2F2",
      iconBackgroundColor: "#1A4C8B",
      titleColor: "#1A4C8B",
      textColor: "#4A4A4A",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      {
        key: "items",
        label: "Cartes",
        type: "array",
        subFields: [
          { key: "icon", label: "Icône (URL image)", type: "text" },
          { key: "title", label: "Titre", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
        ],
      },
      { key: "columns", label: "Colonnes", type: "number", min: 1, max: 4 },
      { key: "backgroundColor", label: "Fond section", type: "color" },
      { key: "cardBackgroundColor", label: "Fond des cartes", type: "color" },
      { key: "iconBackgroundColor", label: "Fond du rond d'icône", type: "color" },
      { key: "titleColor", label: "Couleur des titres", type: "color" },
      { key: "textColor", label: "Couleur du texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  stats: {
    label: "Chiffres clés",
    icon: "📊",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "En quelques chiffres",
      items: [
        { value: "10", label: "Années d'existence" },
        { value: "200", label: "Membres" },
        { value: "5", label: "Groupes actifs" },
      ],
      backgroundColor: "#064886",
      textColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      {
        key: "items",
        label: "Chiffres",
        type: "array",
        subFields: [
          { key: "value", label: "Valeur", type: "text" },
          { key: "label", label: "Libellé", type: "text" },
        ],
      },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  quote: {
    label: "Citation",
    icon: "💬",
    category: "content",
    animations: "wrapper",
    defaults: {
      quote: "Une citation inspirante à mettre en avant.",
      author: "",
      backgroundColor: "#f8f9fa",
      textColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "quote", label: "Citation", type: "textarea" },
      { key: "author", label: "Auteur / source", type: "text" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  bandeau: {
    label: "Bandeau défilant",
    icon: "📢",
    category: "layout",
    animations: "none",
    defaults: {
      text: "Découvrez nos prochains événements\nParcours Alpha : inscriptions ouvertes",
      link: "/event-list",
      separator: "✦",
      speed: 30,
      pauseOnHover: true,
      backgroundColor: "#064886",
      textColor: "#ffffff",
    },
    schema: [
      { key: "text", label: "Messages (un par ligne)", type: "textarea" },
      { key: "link", label: "Lien au clic (ex : /event-list)", type: "text" },
      { key: "separator", label: "Séparateur", type: "text", noStyle: true },
      { key: "speed", label: "Durée d'un tour (secondes)", type: "number", min: 5, max: 120 },
      { key: "pauseOnHover", label: "Pause au survol", type: "boolean" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
    ],
  },

  diaporama: {
    label: "Diaporama d'affiches",
    icon: "🎞️",
    category: "media",
    animations: "wrapper",
    defaults: {
      title: "",
      items: [
        { image: "/images/slides/soiree-cieux-ouverts-2026-11-27.jpg", alt: "Soirée Cieux Ouverts : louange, prières, adoration. Vendredi 27 novembre, 19 h 30.", link: "/agenda", fin: "2026-11-27" },
        { image: "/images/slides/noel-2026-12-13.jpg", alt: "Célébration de Noël, dimanche 13 décembre. Les enfants seront mis à l'honneur !", link: "/agenda", fin: "2026-12-13" },
        { image: "/images/slides/librairie-ephemere.jpg", alt: "Librairie éphémère, dès aujourd'hui et jusqu'à début janvier : livres chrétiens pour les enfants, pour les femmes, Bibles, romans et ouvrages pour tous.", link: "", fin: "2027-01-10" },
        { image: "/images/slides/ecole-du-disciple-janvier.jpg", alt: "École du disciple, nouvelle session en janvier. Le mardi de 19 h 30 à 21 h 30.", link: "/agenda", fin: "2027-01-31" },
        { image: "/images/slides/baptemes-2027-01-10.jpg", alt: "Baptêmes le dimanche 10 janvier 2027, suivis d'un buffet.", link: "/agenda", fin: "2027-01-10" },
      ],
      interval: 6,
      regionLabel: "À l'affiche",
      prevLabel: "Affiche précédente",
      nextLabel: "Affiche suivante",
      pauseLabel: "Mettre le diaporama en pause",
      playLabel: "Relancer le diaporama",
      slideLabel: "Affiche",
      agenda: true,
      agendaJours: 30,
      agendaHebdo: true,
      legendes: true,
      mosaique: true,
      legendeFond: "#06182b",
      legendeCouleur: "#ffffff",
      largeurMax: 900,
      raccord: true,
      raccordHaut: 88,
      raccordChev: 22,
      raccordEcart: 4,
      raccordHautMobile: 74,
      raccordChevMobile: 12,
      raccordEcartMobile: 3,
      backgroundColor: "#0b2440",
      textColor: "#ffffff",
      animation: "none",
    },
    schema: [
      { key: "title", label: "Titre au-dessus (facultatif)", type: "text" },
      {
        key: "items",
        label: "Affiches (format 16:9, comme à l'église)",
        type: "array",
        subFields: [
          { key: "image", label: "Image", type: "image" },
          { key: "legende", label: "Texte sous l'affiche (vide = début du texte ci-dessous)", type: "text" },
          { key: "alt", label: "Ce que dit l'affiche, avec la date et l'heure (lu aux malvoyants, et comparé à l'agenda)", type: "textarea" },
          { key: "link", label: "Lien au clic (ex : /agenda, vide = aucun)", type: "text" },
          { key: "debut", label: "Afficher à partir du (vide = tout de suite)", type: "date" },
          { key: "fin", label: "Afficher jusqu'au (inclus, vide = toujours)", type: "date" },
          { key: "brouillon", label: "Publication", type: "boolean", caseLabel: "Pas encore publiée (visible seulement dans l'admin)" },
        ],
      },
      { key: "interval", label: "Secondes par affiche", type: "number", min: 3, max: 60 },
      { key: "agenda", label: "Ajouter d'office les prochains événements de l'agenda qui ont une affiche (sauf réunions de chaque semaine)", type: "boolean" },
      { key: "agendaHebdo", label: "… y compris les réunions de chaque semaine qui ont leur image", type: "boolean", hiddenWhen: (p) => p?.agenda === false },
      { key: "agendaJours", label: "… combien de jours à l'avance", type: "number", min: 1, max: 90, hiddenWhen: (p) => p?.agenda === false },
      { key: "legendes", label: "Afficher un texte sous chaque affiche", type: "boolean" },
      { key: "mosaique", label: "Montrer toutes les affiches en miniatures (toucher une miniature y saute)", type: "boolean" },
      { key: "legendeFond", label: "Couleur du bandeau du texte", type: "color", hiddenWhen: (p) => p?.legendes === false },
      { key: "legendeCouleur", label: "Couleur du texte du bandeau", type: "color", hiddenWhen: (p) => p?.legendes === false },
      { key: "largeurMax", label: "Largeur maximale du diaporama (px, 480 à 1200)", type: "number", min: 480, max: 1200 },
      { key: "raccord", label: "Faire remonter l'affiche sur la bannière qui précède (le logo se pose juste au-dessus)", type: "boolean", group: "mise-en-page", commun: true },
      { key: "raccordHaut", label: "Hauteur de la bannière, ordinateur (% de l'écran) : plus haut = plus de ciel", type: "number", min: 30, max: 100, group: "mise-en-page", commun: true, hiddenWhen: (p) => p?.raccord === false },
      { key: "raccordChev", label: "Remontée de l'affiche sur la bannière, ordinateur (% de l'écran)", type: "number", min: 0, max: 60, group: "mise-en-page", commun: true, hiddenWhen: (p) => p?.raccord === false },
      { key: "raccordEcart", label: "Écart entre le logo et l'affiche, ordinateur (% de l'écran)", type: "number", min: 0, max: 30, group: "mise-en-page", commun: true, hiddenWhen: (p) => p?.raccord === false },
      { key: "raccordHautMobile", label: "Hauteur de la bannière, téléphone (% de l'écran)", type: "number", min: 30, max: 100, group: "mise-en-page", commun: true, hiddenWhen: (p) => p?.raccord === false },
      { key: "raccordChevMobile", label: "Remontée de l'affiche sur la bannière, téléphone (% de l'écran)", type: "number", min: 0, max: 60, group: "mise-en-page", commun: true, hiddenWhen: (p) => p?.raccord === false },
      { key: "raccordEcartMobile", label: "Écart entre le logo et l'affiche, téléphone (% de l'écran)", type: "number", min: 0, max: 30, group: "mise-en-page", commun: true, hiddenWhen: (p) => p?.raccord === false },
      { key: "regionLabel", label: "Nom du diaporama (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "prevLabel", label: "Flèche « précédent » (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "nextLabel", label: "Flèche « suivant » (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "pauseLabel", label: "Bouton pause (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "playLabel", label: "Bouton lecture (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "slideLabel", label: "Nom d'une affiche (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur des commandes", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  inscriptionAlpha: {
    label: "Inscription Parcours Alpha",
    icon: "📝",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "S'inscrire au Parcours Alpha",
      intro: "Gratuit, sans engagement, sans aucune pression. Laisse-nous tes coordonnées : nous te recontactons avec les informations pratiques avant la première soirée.",
      parcours: "Prochain Parcours Alpha",
      capacity: 0,
      fullText: "Désolé, ce parcours est complet. Contacte-nous pour être prévenu du prochain.",
      showAddress: true,
      labelPrenom: "Prénom",
      labelNom: "Nom",
      labelEmail: "E-mail",
      labelTelephone: "Téléphone",
      labelAdresse: "Adresse postale (facultatif)",
      labelCodePostal: "Code postal (facultatif)",
      labelVille: "Ville (facultatif)",
      showAllergies: true,
      labelAllergies: "Allergies ou régime alimentaire (facultatif)",
      showMessage: true,
      labelMessage: "Un mot pour nous (facultatif)",
      consentText: "J'accepte que mes coordonnées soient utilisées pour organiser le parcours. Elles sont conservées jusqu'à la fin du parcours, puis supprimées sous trois mois.",
      submitText: "Je m'inscris",
      successText: "Merci, ton inscription est bien enregistrée. Nous te recontactons très vite.",
      placesText: "Plus que {restant} place{s} sur {total}",
      fullBadgeText: "Complet",
      sendingText: "Envoi…",
      errorRequiredText: "Merci de renseigner les champs obligatoires.",
      errorEmailText: "Merci de saisir une adresse e-mail valide.",
      errorPhoneText: "Merci de saisir un numéro de téléphone valide.",
      errorConsentText: "Merci de cocher la case d'accord pour l'utilisation de tes coordonnées.",
      backgroundColor: "#ffffff",
      textColor: "#1a1a2e",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "intro", label: "Introduction", type: "textarea" },
      { key: "parcours", label: "Nom du parcours (ex : Parcours d'automne, le mardi soir)", type: "text", noStyle: true },
      { key: "capacity", label: "Nombre de places (0 = illimité)", type: "number", min: 0, max: 500 },
      { key: "fullText", label: "Message quand c'est complet", type: "textarea", noStyle: true },
      { key: "showAddress", label: "Demander l'adresse postale", type: "boolean", group: "formulaire" },
      { key: "labelPrenom", label: "Champ « prénom »", type: "text", group: "formulaire" },
      { key: "labelNom", label: "Champ « nom »", type: "text", group: "formulaire" },
      { key: "labelEmail", label: "Champ « e-mail »", type: "text", group: "formulaire" },
      { key: "labelTelephone", label: "Champ « téléphone »", type: "text", group: "formulaire" },
      { key: "labelAdresse", label: "Champ « adresse »", type: "text", group: "formulaire" },
      { key: "labelCodePostal", label: "Champ « code postal »", type: "text", group: "formulaire" },
      { key: "labelVille", label: "Champ « ville »", type: "text", group: "formulaire" },
      { key: "showAllergies", label: "Demander les allergies alimentaires", type: "boolean", group: "formulaire" },
      { key: "labelAllergies", label: "Champ « allergies »", type: "text", group: "formulaire" },
      { key: "showMessage", label: "Proposer un champ message", type: "boolean", group: "formulaire" },
      { key: "labelMessage", label: "Champ « message »", type: "text", group: "formulaire" },
      { key: "consentText", label: "Texte de consentement", type: "textarea", group: "formulaire" },
      { key: "submitText", label: "Texte du bouton", type: "text", group: "formulaire" },
      { key: "successText", label: "Message de confirmation", type: "textarea", group: "formulaire" },
      { key: "placesText", label: "Places restantes ({restant}, {total} et {s} pour le pluriel sont remplacés)", type: "text", group: "textes", hiddenWhen: (p) => !Number(p?.capacity) },
      { key: "fullBadgeText", label: "Étiquette quand c'est complet", type: "text", group: "textes", hiddenWhen: (p) => !Number(p?.capacity) },
      { key: "sendingText", label: "Bouton pendant l'envoi", type: "text", group: "textes" },
      { key: "errorRequiredText", label: "Erreur : champ obligatoire vide", type: "text", group: "textes" },
      { key: "errorEmailText", label: "Erreur : e-mail invalide", type: "text", group: "textes" },
      { key: "errorPhoneText", label: "Erreur : téléphone invalide", type: "text", group: "textes" },
      { key: "errorConsentText", label: "Erreur : case d'accord non cochée", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  evenements: {
    label: "Prochains événements",
    icon: "📅",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Prochains événements",
      subtitle: "",
      filter: "tous",
      maxItems: 6,
      emptyText: "Aucun événement à venir pour le moment. Revenez bientôt !",
      showAgendaLink: true,
      agendaLinkText: "Voir tout l'agenda",
      bookText: "🎟️ Réserver",
      moreText: "En savoir plus",
      regularText: "Rendez-vous régulier",
      errorText: "Les événements n'ont pas pu être chargés. Réessayez dans un instant.",
      backgroundColor: "#ffffff",
      textColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre", type: "text" },
      {
        key: "filter",
        label: "Événements affichés (tous / ponctuels / reguliers)",
        type: "select",
        options: ["tous", "ponctuels", "reguliers"],
      },
      { key: "maxItems", label: "Nombre maximum", type: "number", min: 1, max: 12 },
      { key: "emptyText", label: "Texte si aucun événement", type: "text" },
      { key: "showAgendaLink", label: "Lien vers l'agenda", type: "boolean" },
      { key: "agendaLinkText", label: "Texte du lien vers l'agenda", type: "text", group: "textes", hiddenWhen: (p) => p?.showAgendaLink === false },
      { key: "bookText", label: "Bouton billetterie", type: "text", group: "textes" },
      { key: "moreText", label: "Bouton « en savoir plus »", type: "text", group: "textes" },
      { key: "regularText", label: "Étiquette des rendez-vous réguliers", type: "text", group: "textes" },
      { key: "errorText", label: "Message si le chargement échoue", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  sectionTitle: {
    label: "Titre de section",
    icon: "🔖",
    category: "layout",
    animations: "wrapper",
    defaults: {
      title: "Titre de la section",
      subtitle: "",
      align: "center",
      showDivider: true,
      dividerColor: "",
      backgroundColor: "#ffffff",
      textColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre (facultatif)", type: "text" },
      { key: "align", label: "Alignement", type: "select", options: ["center", "left", "right"] },
      { key: "showDivider", label: "Trait décoratif sous le titre", type: "boolean" },
      { key: "dividerColor", label: "Couleur du trait (vide = couleur du texte)", type: "color" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  callToAction: {
    label: "Appel à l'action (boutons)",
    icon: "👉",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Envie d'en savoir plus ?",
      text: "",
      primaryLabel: "Nous contacter",
      primaryLink: "/contact",
      secondaryLabel: "",
      secondaryLink: "",
      backgroundColor: "#064886",
      textColor: "#ffffff",
      buttonColor: "#d97777",
      buttonTextColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Phrase d'appel", type: "text" },
      { key: "text", label: "Texte complémentaire (facultatif)", type: "textarea" },
      { key: "primaryLabel", label: "Premier bouton : texte", type: "text", group: "textes" },
      { key: "primaryLink", label: "Premier bouton : lien (ex. /contact ou https://…)", type: "text", group: "textes" },
      { key: "secondaryLabel", label: "Second bouton : texte (vide = pas de second bouton)", type: "text", group: "textes" },
      { key: "secondaryLink", label: "Second bouton : lien", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "buttonColor", label: "Couleur du bouton", type: "color" },
      { key: "buttonTextColor", label: "Couleur du texte du bouton", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  infosPratiques: {
    label: "Horaires et infos pratiques",
    icon: "🕙",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Infos pratiques",
      subtitle: "",
      items: [
        { icon: "⛪", label: "Culte", text: "Chaque dimanche à 10h" },
        { icon: "📍", label: "Adresse", text: "2 rue Jean Monnet\n29600 Morlaix" },
      ],
      buttonLabel: "",
      buttonLink: "",
      backgroundColor: "#f4f8fc",
      textColor: "#064886",
      cardColor: "#ffffff",
      buttonColor: "#064886",
      buttonTextColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre (facultatif)", type: "text" },
      {
        key: "items",
        label: "Informations (culte, adresse, accès, parking…)",
        type: "array",
        subFields: [
          { key: "icon", label: "Icône (un emoji, ex. 🅿️)", type: "text" },
          { key: "label", label: "Intitulé", type: "text" },
          { key: "text", label: "Détail", type: "textarea" },
        ],
      },
      { key: "buttonLabel", label: "Bouton : texte (vide = pas de bouton)", type: "text", group: "textes" },
      { key: "buttonLink", label: "Bouton : lien (ex. lien Google Maps)", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "cardColor", label: "Couleur des cartes", type: "color" },
      { key: "buttonColor", label: "Couleur du bouton", type: "color" },
      { key: "buttonTextColor", label: "Couleur du texte du bouton", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  temoignages: {
    label: "Témoignages (carrousel)",
    icon: "🗣️",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Ils témoignent",
      items: [
        { quote: "Écris ici le témoignage d'une personne de l'église.", name: "Prénom", role: "", photo: "" },
      ],
      prevLabel: "Témoignage précédent",
      nextLabel: "Témoignage suivant",
      slideLabel: "Témoignage",
      backgroundColor: "#f4f8fc",
      textColor: "#064886",
      cardColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      {
        key: "items",
        label: "Témoignages",
        type: "array",
        subFields: [
          { key: "quote", label: "Témoignage", type: "textarea" },
          { key: "name", label: "Prénom (ou prénom et nom)", type: "text" },
          { key: "role", label: "Précision (ex. « membre depuis 2019 »)", type: "text" },
          { key: "photo", label: "Photo", type: "image" },
        ],
      },
      { key: "prevLabel", label: "Flèche « précédent » (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "nextLabel", label: "Flèche « suivant » (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "slideLabel", label: "Nom d'un témoignage (lecteurs d'écran)", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "cardColor", label: "Couleur des cartes", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  colonnes: {
    label: "Colonnes de texte",
    icon: "▥",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "",
      subtitle: "",
      columns: 2,
      items: [
        { image: "", title: "Première colonne", text: "Écris ici le texte de la première colonne.", linkLabel: "", link: "" },
        { image: "", title: "Deuxième colonne", text: "Écris ici le texte de la deuxième colonne.", linkLabel: "", link: "" },
      ],
      backgroundColor: "#ffffff",
      textColor: "#064886",
      buttonColor: "#064886",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre (facultatif)", type: "text" },
      { key: "subtitle", label: "Sous-titre (facultatif)", type: "text" },
      { key: "columns", label: "Nombre de colonnes (1 à 3)", type: "number", min: 1, max: 3 },
      {
        key: "items",
        label: "Colonnes",
        type: "array",
        subFields: [
          { key: "image", label: "Image (facultatif)", type: "image" },
          { key: "title", label: "Titre", type: "text" },
          { key: "text", label: "Texte", type: "textarea" },
          { key: "linkLabel", label: "Bouton : texte (vide = pas de bouton)", type: "text" },
          { key: "link", label: "Bouton : lien", type: "text" },
        ],
      },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "buttonColor", label: "Couleur des boutons", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  compteARebours: {
    label: "Compte à rebours",
    icon: "⏳",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Plus que quelques jours…",
      subtitle: "",
      targetDate: "2026-12-25 10:00",
      showSeconds: true,
      doneText: "C'est maintenant !",
      daysLabel: "Jours",
      hoursLabel: "Heures",
      minutesLabel: "Minutes",
      secondsLabel: "Secondes",
      buttonLabel: "",
      buttonLink: "",
      backgroundColor: "#064886",
      textColor: "#ffffff",
      cardColor: "rgba(255, 255, 255, 0.14)",
      buttonColor: "#d97777",
      buttonTextColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre (facultatif)", type: "text" },
      { key: "targetDate", label: "Date et heure visées (AAAA-MM-JJ HH:MM, heure de l'appareil du visiteur)", type: "text", noStyle: true, placeholder: "2026-12-25 10:00" },
      { key: "showSeconds", label: "Afficher les secondes", type: "boolean" },
      { key: "doneText", label: "Message quand la date est passée", type: "text" },
      { key: "daysLabel", label: "Mot « jours »", type: "text", group: "textes" },
      { key: "hoursLabel", label: "Mot « heures »", type: "text", group: "textes" },
      { key: "minutesLabel", label: "Mot « minutes »", type: "text", group: "textes" },
      { key: "secondsLabel", label: "Mot « secondes »", type: "text", group: "textes", hiddenWhen: (p) => p?.showSeconds === false },
      { key: "buttonLabel", label: "Bouton : texte (vide = pas de bouton)", type: "text", group: "textes" },
      { key: "buttonLink", label: "Bouton : lien", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "cardColor", label: "Couleur des cases", type: "text" },
      { key: "buttonColor", label: "Couleur du bouton", type: "color" },
      { key: "buttonTextColor", label: "Couleur du texte du bouton", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  don: {
    label: "Soutenir l'église (don)",
    icon: "💙",
    category: "content",
    animations: "wrapper",
    defaults: {
      icon: "💙",
      title: "Soutenir l'église",
      text: "Votre générosité permet à l'église de vivre et d'accueillir chacun. Merci !",
      note: "",
      buttonLabel: "Faire un don",
      buttonLink: "/dons",
      backgroundColor: "#fdf2f2",
      textColor: "#064886",
      buttonColor: "#d97777",
      buttonTextColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "icon", label: "Icône (un emoji, vide = aucune)", type: "text", noStyle: true },
      { key: "title", label: "Titre", type: "text" },
      { key: "text", label: "Texte", type: "textarea" },
      { key: "note", label: "Petite mention sous le bouton (facultatif)", type: "text" },
      { key: "buttonLabel", label: "Bouton : texte", type: "text", group: "textes" },
      { key: "buttonLink", label: "Bouton : lien vers la page de don", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "buttonColor", label: "Couleur du bouton", type: "color" },
      { key: "buttonTextColor", label: "Couleur du texte du bouton", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  virement: {
    label: "Coordonnées bancaires (virement)",
    icon: "🏦",
    category: "content",
    animations: "wrapper",
    defaults: {
      title: "Faire un don par virement",
      intro: "Vous pouvez soutenir l'église par un virement ponctuel ou permanent depuis votre banque, avec les coordonnées ci-dessous.",
      holderLabel: "Titulaire du compte",
      holder: "EGLISE CIEUX OUVERTS",
      ibanLabel: "IBAN",
      iban: "FR73 3000 2058 3500 0007 0681 D82",
      bicLabel: "BIC",
      bic: "CRLYFRPPXXX",
      bankLabel: "Banque",
      bank: "LCL – Le Crédit Lyonnais, Morlaix",
      note: "Merci de tout cœur pour votre générosité !",
      copyLabel: "Copier",
      copiedLabel: "Copié !",
      backgroundColor: "#f4f8fc",
      textColor: "#064886",
      cardColor: "#ffffff",
      buttonColor: "#064886",
      buttonTextColor: "#ffffff",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "intro", label: "Texte d'introduction", type: "textarea" },
      { key: "holder", label: "Titulaire du compte", type: "text", noStyle: true },
      { key: "iban", label: "IBAN", type: "text", noStyle: true },
      { key: "bic", label: "BIC", type: "text", noStyle: true },
      { key: "bank", label: "Banque (vide = ligne masquée)", type: "text", noStyle: true },
      { key: "note", label: "Mention sous les coordonnées (facultatif)", type: "textarea" },
      { key: "holderLabel", label: "Libellé : titulaire", type: "text", group: "textes" },
      { key: "ibanLabel", label: "Libellé : IBAN", type: "text", group: "textes" },
      { key: "bicLabel", label: "Libellé : BIC", type: "text", group: "textes" },
      { key: "bankLabel", label: "Libellé : banque", type: "text", group: "textes" },
      { key: "copyLabel", label: "Bouton : copier (vide = pas de bouton)", type: "text", group: "textes" },
      { key: "copiedLabel", label: "Message après copie", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "cardColor", label: "Couleur de la carte", type: "color" },
      { key: "buttonColor", label: "Couleur des boutons", type: "color" },
      { key: "buttonTextColor", label: "Couleur du texte des boutons", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  audio: {
    label: "Audio / prédications",
    icon: "🎧",
    category: "media",
    animations: "wrapper",
    defaults: {
      title: "Écouter les messages",
      subtitle: "",
      items: [
        { title: "Titre du message", speaker: "", date: "", description: "", audioUrl: "" },
      ],
      emptyText: "L'enregistrement sera bientôt disponible.",
      downloadText: "Télécharger",
      backgroundColor: "#ffffff",
      textColor: "#064886",
      cardColor: "#f4f8fc",
      animation: "fadeIn",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "subtitle", label: "Sous-titre (facultatif)", type: "text" },
      {
        key: "items",
        label: "Enregistrements",
        type: "array",
        subFields: [
          { key: "title", label: "Titre du message", type: "text" },
          { key: "speaker", label: "Intervenant", type: "text" },
          { key: "date", label: "Date (ex. 12 octobre)", type: "text" },
          { key: "description", label: "Description (facultatif)", type: "textarea" },
          { key: "audioUrl", label: "Lien du fichier audio (mp3…, https://…)", type: "text", placeholder: "https://…/message.mp3" },
        ],
      },
      { key: "emptyText", label: "Texte quand il n'y a pas encore d'audio", type: "text", group: "textes" },
      { key: "downloadText", label: "Lien de téléchargement (vide = pas de lien)", type: "text", group: "textes" },
      { key: "backgroundColor", label: "Fond", type: "color" },
      { key: "textColor", label: "Couleur texte", type: "color" },
      { key: "cardColor", label: "Couleur des cartes", type: "color" },
      { key: "animation", label: "Animation", type: "animation" },
    ],
  },

  footer: {
    label: "Footer",
    icon: "📋",
    category: "layout",
    animations: "internal",
    defaults: {
      title: "Il y a une place pour toi !",
      email: "contact@cieuxouverts.bzh",
      schedule: "Rdv chaque dimanche | 10H",
      address: "2 rue Jean Monnet | 29600 Morlaix, Bretagne",
      bgColorStart: "#064886",
      bgColorMid: "#064886",
      bgColorEnd: "#5a9fcf",
      bgColorMobileStart: "#d46269",
      bgColorMobileEnd: "#be4f56",
      fontSize: 19,
      titleFontSize: 24,
      textColor: "#ffffff",
      titleBoldStart: 10,
      titleBoldEnd: 14,
      animation: "none",
    },
    schema: [
      { key: "title", label: "Titre", type: "text" },
      { key: "email", label: "Email", type: "text" },
      { key: "schedule", label: "Horaire", type: "text" },
      { key: "address", label: "Adresse", type: "text" },
      { key: "bgColorStart", label: "Fond dégradé (haut)", type: "color" },
      { key: "bgColorMid", label: "Fond dégradé (milieu)", type: "color" },
      { key: "bgColorEnd", label: "Fond dégradé (bas)", type: "color" },
      { key: "bgColorMobileStart", label: "Fond mobile (haut)", type: "color" },
      { key: "bgColorMobileEnd", label: "Fond mobile (bas)", type: "color" },
      { key: "fontSize", label: "Taille police infos", type: "number", min: 10, max: 48 },
      { key: "titleFontSize", label: "Taille police titre", type: "number", min: 14, max: 72 },
      { key: "textColor", label: "Couleur texte", type: "color" },
    ],
  },
};

// ─── Visibilité responsive ──────────────────────────────────────────────────
export const VISIBILITY_DEFAULTS = {
  desktop: true,
  tablet: true,
  mobile: true,
};

// ─── Créer un nouveau bloc avec ID unique ───────────────────────────────────
export function createBlock(type, props = {}) {
  if (!BLOCK_TYPES[type]) {
    console.warn(`createBlock: type inconnu "${type}"`);
    return null;
  }
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return {
    id,
    type,
    props: { ...BLOCK_TYPES[type].defaults, ...props },
    visibility: { ...VISIBILITY_DEFAULTS },
  };
}

// ─── Structure de page initiale (accueil) ─────────────────────────────────
export function getDefaultHomePage() {
  return [
    createBlock("hero"),
    createBlock("bandeau"),
    createBlock("diaporama"),
    createBlock("bienvenue"),
    createBlock("rejoins"),
    createBlock("aspirations"),
    createBlock("vision"),
    createBlock("activities"),
    createBlock("nousRejoindre"),
    createBlock("contact", {
      image: "/images/contact-smartphone.jpg",
      backgroundGradient: "#064886",
    }),
  ]
    .filter(Boolean)
    .map((block, i) => ({ ...block, id: `default-home-${i}` }));
}

export function getDefaultMessagesPage() {
  return [
    createBlock("textImage", {
      title: "Nos messages",
      subtitle: "Cieux Ouverts est aussi en ligne !",
      body: DEFAULT_MESSAGES_BODY,
      image: "/images/messages-laptop.png",
      visualStyle: "messagesLaptop",
      backgroundColor: "#ffffff",
      textColor: "#064886",
      ctaText: "Notre chaine YouTube",
      ctaLink: "https://www.youtube.com/@eglisecieuxouverts",
    }),
    createBlock("youtube", {
      videoId: "wZebQj0gR98",
      title: "Dernier message",
      backgroundColor: DEFAULT_MESSAGES_GRADIENT,
      animation: "fadeIn",
    }),
  ]
    .filter(Boolean)
    .map((block, i) => ({ ...block, id: `default-messages-${i}` }));
}

export function getDefaultPhotosPage() {
  return [
    createBlock("gallery", {
      title: "Galerie photos",
      textColor: "#064886",
      columns: 3,
      images: [
        "/photos/slide-salle.jpg",
        "/photos/slide-mains.jpg",
        "/photos/slide-promenade.jpg",
        "/photos/slide-pizza.jpg",
        "/photos/slide-buffet.jpg",
      ],
    }),
  ]
    .filter(Boolean)
    .map((block, i) => ({ ...block, id: `default-photos-${i}` }));
}

// Contenu historique de la page Événements tant que personne ne l'a éditée :
// un seul bloc, sauvegardé tel quel en Firestore avec son id par défaut.
// Il affirmait « Aucun événement pour le moment » même quand l'agenda en
// contenait — voir upgradeLegacyBilletterie().
const LEGACY_BILLETTERIE_MARKER = "Aucun événement pour le moment.";

export const PARCOURS_ALPHA_PROPS = {
  title: "Parcours Alpha",
  subtitle: "Le sens de la vie, l’avenir, la foi… Et si on en parlait ?",
  body: "<p><strong>Un parcours pour explorer librement les grandes questions de la vie.</strong> Le Parcours Alpha est une série de rencontres qui permet d'explorer librement, en petits groupes, les bases de la foi chrétienne. Que tu sois croyant, curieux ou sceptique, tu es bienvenu : chacun peut dire ce qu'il pense, ou ne rien dire du tout.</p><div style=\"background:#fff;border-left:4px solid #ef4b43;border-radius:8px;padding:14px 18px;margin:14px 0;display:flex;gap:14px;align-items:center;\"><img src=\"/images/alpha/calendrier.png\" alt=\"\" width=\"38\" height=\"38\" style=\"flex:0 0 38px;width:38px;height:auto;\"><p style=\"margin:0;\"><strong>Soirée de lancement</strong> : vendredi 15 janvier 2027 à 19h30<br><strong>Lieu</strong> : 2 rue Jean Monnet, 29600 Morlaix</p></div><p><strong>Gratuit, le vendredi soir, sans engagement.</strong></p>",
  image: "/images/parcours-alpha-diapo.jpg",
  reverse: false,
  ctaText: "Je m'inscris au Parcours Alpha",
  ctaLink: "#inscription-alpha",
  backgroundColor: "#f6f8fc",
  textColor: "#1a1a2e",
  animation: "slideLeft",
};

const carte = (icone, t, d) => `<div style="flex:1 1 240px;background:#fff;border-radius:14px;padding:22px;box-shadow:0 2px 10px rgba(6,72,134,.08);text-align:center;"><img src="/images/alpha/${icone}.png" alt="" width="80" height="80" style="display:block;margin:0 auto 12px;"><h3 style="margin:0 0 8px;color:#064886;">${t}</h3><p style="margin:0;line-height:1.6;">${d}</p></div>`;

export const PARCOURS_ALPHA_DEROULEMENT = {
  content: `<div style="max-width:900px;margin:0 auto;text-align:center;"><h2 style="color:#064886;margin:0 0 24px;">Comment se passe une rencontre</h2><div style="display:flex;flex-wrap:wrap;gap:18px;">${carte("repas", "Un repas convivial offert", "Pour faire connaissance, simplement, autour d'une table.")}${carte("topo", "Un topo", "Pour découvrir un thème : les bases de la foi chrétienne, à l'oral ou en vidéo.")}${carte("echanges", "Un temps d'échanges", "Pour partager librement, sans jugement, en petits groupes. Tu peux tout dire, ou rien du tout. Un animateur aide à guider la conversation.")}</div></div>`,
  backgroundColor: "#ffffff",
  textColor: "#1a1a2e",
  textAlign: "left",
  padding: 60,
  animation: "fadeIn",
};

export const PARCOURS_ALPHA_TROUVER = {
  content: `<div style="max-width:900px;margin:0 auto;text-align:center;"><h2 style="color:#064886;margin:0 0 18px;">Où nous trouver ?</h2><p style="line-height:2;margin:0 0 18px;">📍 <strong>Localisation</strong> : 2 rue Jean Monnet, 29600 Morlaix<br>📞 <strong>Téléphone</strong> : <a href="tel:+33620705496">06 20 70 54 96</a><br>🅿️ <strong>Parking</strong> : disponible sur place</p><iframe title="Carte : 2 rue Jean Monnet, Morlaix" src="https://www.google.com/maps?q=2+Rue+Jean+Monnet,+29600+Morlaix,+France&output=embed" width="100%" height="320" style="border:0;border-radius:12px;" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe><p style="margin:16px 0 0;"><a href="https://www.google.com/maps/dir/?api=1&destination=2+Rue+Jean+Monnet,+29600+Morlaix,+France" target="_blank" rel="noopener" style="display:inline-block;background:#064886;color:#fff;padding:10px 24px;border-radius:999px;text-decoration:none;font-weight:600;">Ouvrir l'itinéraire</a></p></div>`,
  backgroundColor: "#f6f8fc",
  textColor: "#1a1a2e",
  textAlign: "left",
  padding: 60,
  animation: "fadeIn",
};

export const PARCOURS_ALPHA_FAQ = {
  title: "Questions fréquentes",
  subtitle: "Pour en savoir plus sur le Parcours Alpha : parcoursalpha.fr",
  items: [
    { question: "À qui s'adresse le parcours ?", answer: "À tous, quelles que soient tes croyances ou tes expériences." },
    { question: "Combien ça coûte ?", answer: "Rien : c'est offert." },
    { question: "Suis-je obligé de revenir ?", answer: "Non. Il n'y a ni suivi ni pression : si tu ne souhaites pas revenir, ce n'est pas un problème." },
    { question: "Que se passe-t-il après mon inscription ?", answer: "Nous te contactons avec les informations pratiques avant la première rencontre. Plus d'infos sur parcoursalpha.fr." },
  ],
  openFirst: false,
  backgroundColor: "#f6f8fc",
  textColor: "#064886",
  animation: "fadeIn",
};

export function getDefaultBilletteriePage() {
  return [
    createBlock("richText", {
      content: `<div style="max-width:820px;margin:0 auto;text-align:center;"><h1 style="font-family:'Playfair Display',Georgia,serif;font-style:italic;color:#064886;">Billetterie Événements</h1><p>Découvrez nos prochains rendez-vous et réservez vos places.</p></div>`,
      backgroundColor: "#ffffff",
      textColor: "#1a1a2e",
      textAlign: "left",
      padding: 50,
      animation: "fadeIn",
    }),
    createBlock("evenements", { title: "", maxItems: 6 }),
    createBlock("textImage", PARCOURS_ALPHA_PROPS),
    createBlock("richText", PARCOURS_ALPHA_DEROULEMENT),
    createBlock("inscriptionAlpha"),
    createBlock("faq", PARCOURS_ALPHA_FAQ),
    createBlock("richText", PARCOURS_ALPHA_TROUVER),
  ]
    .filter(Boolean)
    .map((block, i) => ({ ...block, id: `default-billetterie-${i}` }));
}

/**
 * Page Événements jamais retouchée depuis l'admin (le bloc par défaut
 * d'origine, intact) → remplacée par la page par défaut actuelle (liste des
 * prochains événements + Parcours Alpha). Tout contenu réellement édité est
 * renvoyé tel quel : on ne touche jamais au travail de l'admin.
 */
export function upgradeLegacyBilletterie(blocks) {
  const seul = Array.isArray(blocks) && blocks.length === 1 ? blocks[0] : null;
  const intact =
    seul?.id === "default-billetterie-0" &&
    seul?.type === "richText" &&
    typeof seul?.props?.content === "string" &&
    seul.props.content.includes(LEGACY_BILLETTERIE_MARKER);
  return intact ? getDefaultBilletteriePage() : blocks;
}

export function getDefaultContactPage() {
  return [
    createBlock("contact", {
      title: "Nous contacter",
      addressTitle: "",
      addressLine: "",
      mapEmbedUrl: "",
      backgroundGradient: "#064886",
      showQuestions: false,
      showSocials: false,
    }),
  ]
    .filter(Boolean)
    .map((block, i) => ({ ...block, id: `default-contact-${i}` }));
}

// Page /dons : contenu de départ tant que personne ne l'a éditée dans l'admin.
export function getDefaultDonsPage() {
  return [
    createBlock("sectionTitle", {
      title: "Soutenir l'église",
      subtitle: "Vos dons permettent à l'Église Cieux Ouverts de vivre, d'accueillir et de servir à Morlaix.",
    }),
    createBlock("quote", {
      quote: "Que chacun donne comme il l'a résolu en son cœur, sans tristesse ni contrainte ; car Dieu aime celui qui donne avec joie.",
      author: "2 Corinthiens 9.7",
    }),
    createBlock("virement"),
    createBlock("callToAction", {
      title: "Une question sur les dons ?",
      primaryLabel: "Nous contacter",
      primaryLink: "/contact",
    }),
  ]
    .filter(Boolean)
    .map((block, i) => ({ ...block, id: `default-dons-${i}` }));
}

// ─── Pages d'erreur par défaut ─────────────────────────────────────────────
export function getDefaultErrorPage(code = 404) {
  const common = {
    backgroundColor: "#ffffff",
    textColor: "#1a1a2e",
    padding: 70,
    animation: "fadeIn",
  };

  const blocks = [];

  if (code === 404) {
    blocks.push(
      createBlock("richText", {
        content: `<div style="max-width:820px;margin:0 auto;text-align:center;"><h1 style=\"font-family:'Playfair Display',Georgia,serif;color:#064886;\">404 — Page introuvable</h1><p>La page que vous cherchez n'existe pas ou a été déplacée.</p></div>`,
        ...common,
      }),
    );
  } else if (code === 500) {
    blocks.push(
      createBlock("richText", {
        content: `<div style="max-width:820px;margin:0 auto;text-align:center;"><h1 style=\"font-family:'Playfair Display',Georgia,serif;color:#064886;\">500 — Erreur serveur</h1><p>Désolé, une erreur inattendue s'est produite.</p></div>`,
        ...common,
      }),
    );
  } else {
    blocks.push(
      createBlock("richText", {
        content: `<div style="max-width:820px;margin:0 auto;text-align:center;"><h1 style=\"font-family:'Playfair Display',Georgia,serif;color:#064886;\">${code} — Service indisponible</h1><p>Le site est momentanément indisponible. Revenez plus tard.</p></div>`,
        ...common,
      }),
    );
  }

  return blocks
    .filter(Boolean)
    .map((block, i) => ({ ...block, id: `default-error-${code}-${i}` }));
}

function normalizeMessagesBlocks(blocks) {
  return blocks.map((block, index) => {
    if (index === 0 && block.type === "textImage") {
      return {
        ...block,
        props: {
          ...BLOCK_TYPES.textImage.defaults,
          ...block.props,
          title: block.props?.title || "Nos messages",
          subtitle:
            block.props?.subtitle || "Cieux Ouverts est aussi en ligne !",
          body: block.props?.body || DEFAULT_MESSAGES_BODY,
          visualStyle: block.props?.visualStyle || "messagesLaptop",
          backgroundColor: block.props?.backgroundColor || "#ffffff",
          textColor: block.props?.textColor || "#064886",
          ctaText: block.props?.ctaText || "Notre chaine YouTube",
          ctaLink:
            block.props?.ctaLink ||
            "https://www.youtube.com/@eglisecieuxouverts",
        },
      };
    }

    if (
      index === 1 &&
      block.type === "richText" &&
      block.props?.content?.includes("youtube.com/embed")
    ) {
      return {
        ...block,
        props: {
          ...BLOCK_TYPES.richText.defaults,
          ...block.props,
          backgroundGradient:
            block.props?.backgroundGradient || DEFAULT_MESSAGES_GRADIENT,
          backgroundColor: block.props?.backgroundColor || "#ffffff",
          padding:
            block.props?.padding !== undefined ? block.props.padding : 20,
        },
      };
    }

    return block;
  });
}

function normalizeContactBlocks(blocks) {
  const contactBlock = blocks.find((block) => block.type === "contact");
  if (!contactBlock) return blocks;

  const normalizedContact = {
    ...contactBlock,
    props: {
      ...BLOCK_TYPES.contact.defaults,
      ...contactBlock.props,
      title: contactBlock.props?.title || "Nous contacter",
      addressTitle: contactBlock.props?.addressTitle || "",
      addressLine: contactBlock.props?.addressLine || "",
      mapEmbedUrl: contactBlock.props?.mapEmbedUrl || "",
      backgroundGradient: contactBlock.props?.backgroundGradient || "#064886",
      showQuestions: contactBlock.props?.showQuestions ?? false,
      showSocials: contactBlock.props?.showSocials ?? false,
      image: contactBlock.props?.mapEmbedUrl
        ? ""
        : contactBlock.props?.image || "",
    },
  };

  if (
    blocks.length === 3 &&
    blocks[0]?.type === "richText" &&
    blocks[2]?.type === "richText"
  ) {
    return [normalizedContact];
  }

  return blocks.map((block) =>
    block.id === contactBlock.id ? normalizedContact : block,
  );
}

export function normalizePageBlocks(slug, blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0)
    return getDefaultPageBySlug(slug);
  if (slug === "messages") return normalizeMessagesBlocks(blocks);
  if (slug === "contact") return normalizeContactBlocks(blocks);
  if (slug === "event-list") return upgradeLegacyBilletterie(blocks);
  return blocks;
}

export function getDefaultPageBySlug(slug) {
  if (slug === "accueil") return getDefaultHomePage();
  if (slug === "messages") return getDefaultMessagesPage();
  if (slug === "photos") return getDefaultPhotosPage();
  if (slug === "event-list") return getDefaultBilletteriePage();
  if (slug === "contact") return getDefaultContactPage();
  if (slug === "dons") return getDefaultDonsPage();
  return [];
}

/**
 * Champs d'un type de bloc marqués `commun: true` dans son schema : ils ont la
 * même valeur sur tous les formats. Une modification faite en mode Tablette ou
 * Mobile s'écrit sur la valeur de base (useAdmin.updateBlock), et une
 * surcharge par format déjà enregistrée pour ces champs est ignorée au rendu
 * (resolveResponsive) comme dans l'éditeur.
 */
export function champsCommuns(type) {
  return new Set(
    (BLOCK_TYPES[type]?.schema || []).filter((f) => f.commun).map((f) => f.key),
  );
}
