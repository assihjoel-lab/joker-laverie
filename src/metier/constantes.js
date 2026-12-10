// Données fixes de la boutique. Les valeurs modifiables par le gérant
// (tarifs, numéros Flooz / T-Money, récompenses…) restent dans Firestore (collection "config").

// En démo, les liens clients pointent vers la démo (mêmes données, même navigateur).
const DEMO = process.env.REACT_APP_DEMO === "1" && typeof window !== "undefined";

export const BOUTIQUE = {
  nom: "JOKER LAVERIE & SERVICE",
  adresse: "Agoè-Cacavéli, 2ème von après Bâtir, Lomé",
  ville: "Lomé, Togo",
  telWhatsApp: "22879621085",
  // Adresse de l'appli boutique ; l'appli client est à origine + "/c".
  origine: DEMO ? window.location.origin : "https://joker-laverie.vercel.app",
  appClient: (DEMO ? window.location.origin : "https://joker-laverie.vercel.app") + "/c",
};

export const FLOOZ_DEFAUT = "+22879621085";
export const TMONEY_DEFAUT = "+22893643596";
export const FRAIS_LIVRAISON_DEFAUT = 500;

export const TARIFS_INIT = [
  { id: 1, label: "Lavage standard", prix: 600, type: "kg" },
  { id: 2, label: "Lavage délicat", prix: 800, type: "kg" },
  { id: 3, label: "Repassage", prix: 700, type: "kg" },
  { id: 4, label: "Pressing veste", prix: 1500, type: "unite" },
  { id: 5, label: "Pliage", prix: 300, type: "kg" },
];

export const MODES_PAIEMENT = [
  { id: "cash", label: "Espèces", icone: "💵" },
  { id: "flooz", label: "Flooz", icone: "🟢" },
  { id: "tmoney", label: "T-Money", icone: "🔴" },
];

export function labelMode(id) {
  return MODES_PAIEMENT.find((m) => m.id === id)?.label || "—";
}

export const SOURCES_CLIENT = [
  { id: "bouche", label: "Bouche à oreille", icone: "🗣️" },
  { id: "passage", label: "En passant devant", icone: "🚶" },
  { id: "reseaux", label: "Réseaux sociaux", icone: "📱" },
  { id: "whatsapp", label: "WhatsApp", icone: "💬" },
  { id: "parrainage", label: "Parrainage", icone: "🎁" },
  { id: "flyer", label: "Flyer / Affiche", icone: "📋" },
  { id: "autre", label: "Autre", icone: "❓" },
];

export const NIVEAUX = [
  { label: "Bronze", min: 0, max: 99, remise: 0 },
  { label: "Silver", min: 100, max: 299, remise: 5 },
  { label: "Gold", min: 300, max: 599, remise: 10 },
  { label: "Platinum", min: 600, max: Infinity, remise: 15 },
];

// Heures d'ouverture supposées (à confirmer par le gérant) : une heure promise
// en dehors de ces heures est reportée au matin suivant, à l'heure "matin".
export const HORAIRES = { ouverture: 7, fermeture: 20, matin: 8 };

// Délais proposés au dépôt (mêmes choix que l'ancien écran).
export const DELAIS = [
  { id: "1h", label: "1 heure", heures: 1 },
  { id: "2h", label: "2 heures", heures: 2 },
  { id: "4h", label: "4 heures", heures: 4 },
  { id: "8h", label: "8 heures", heures: 8 },
  { id: "demain", label: "Demain matin", heures: 24 },
  { id: "2j", label: "Dans 2 jours", heures: 48 },
];

// Livraison : "depot" = un livreur va chercher le linge chez le client,
// "recuperation" = on rapporte le linge propre, "les-deux" = aller-retour.
export const LIVRAISONS = [
  { id: null, label: "Non, le client vient" },
  { id: "depot", label: "On va chercher le linge" },
  { id: "recuperation", label: "On rapporte le linge propre" },
  { id: "les-deux", label: "Aller et retour" },
];

export function labelLivraison(id) {
  return LIVRAISONS.find((l) => l.id === id)?.label || "Non";
}

// État des articles noté au dépôt.
export const REMARQUES = [
  { id: "tache", label: "Tache" },
  { id: "dechirure", label: "Déchirure / trou" },
  { id: "bouton", label: "Bouton manquant" },
  { id: "deteint", label: "Couleur qui déteint" },
  { id: "delicat", label: "Délicat" },
  { id: "use", label: "Tissu usé" },
];

export function labelRemarque(id) {
  return REMARQUES.find((r) => r.id === id)?.label || id;
}

export const CATEGORIES_DEPENSE = ["Fournitures", "Eau/Électricité", "Transport", "Salaire", "Loyer", "Autre"];
