// Étapes du linge. Le champ historique "statut" (En cours / Prêt / Récupéré) est
// toujours tenu à jour, car l'appli client et l'ancien écran gérant le lisent.

export const ETAPES = [
  { id: "recu", label: "Reçu", icone: "📥", consigne: "Trier : blancs, couleurs, foncés, délicats." },
  { id: "lavage", label: "Lavage", icone: "💧", consigne: "Laver selon l'étiquette et les remarques." },
  { id: "sechage", label: "Séchage", icone: "🌀", consigne: "Sécher ; pas de sèche-linge pour les délicats." },
  { id: "repassage", label: "Repassage", icone: "♨️", consigne: "Repasser, plier, ranger dans le sac du ticket." },
  { id: "pret", label: "Prêt", icone: "✅", consigne: "Ranger à l'emplacement noté et prévenir le client." },
  { id: "remis", label: "Remis", icone: "🤝", consigne: "" },
];

export const ETAPES_ATELIER = ETAPES.filter((e) => e.id !== "remis");

export const STATUT_DE_ETAPE = {
  recu: "En cours",
  lavage: "En cours",
  sechage: "En cours",
  repassage: "En cours",
  pret: "Prêt",
  remis: "Récupéré",
};

export function infoEtape(id) {
  return ETAPES.find((e) => e.id === id) || ETAPES[0];
}

// Étape réelle d'une commande. Les anciennes commandes (sans "etape"), ou celles
// dont le statut a été changé depuis l'ancien écran, sont lues d'après "statut".
export function etapeDe(c) {
  const statut = c?.statut || "En cours";
  if (c?.etape && STATUT_DE_ETAPE[c.etape] === statut) return c.etape;
  if (statut === "Prêt") return "pret";
  if (statut === "Récupéré") return "remis";
  return "recu";
}

export function etapeSuivante(id) {
  const i = ETAPES.findIndex((e) => e.id === id);
  return i >= 0 && i < ETAPES.length - 1 ? ETAPES[i + 1].id : null;
}

export function estEnCours(c) {
  return STATUT_DE_ETAPE[etapeDe(c)] === "En cours";
}

// Renvoie la commande passée à l'étape demandée (avec l'historique et le statut).
export function allerA(c, etape, par, extra = {}, ts = Date.now()) {
  return {
    ...c,
    ...extra,
    etape,
    statut: STATUT_DE_ETAPE[etape],
    etapes: [...(c.etapes || []), { etape, ts, par: par || "" }],
  };
}

// Moment où la commande est arrivée à une étape (dernier passage), sinon null.
export function dateEtape(c, etape) {
  const h = (c.etapes || []).filter((e) => e.etape === etape);
  return h.length ? h[h.length - 1].ts : null;
}
