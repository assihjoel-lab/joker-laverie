// Heures d'ouverture de la boutique (changées le 13 décembre 2026 à la demande du gérant).
// Un seul endroit pour tout : l'appli client (ouvert / fermé, « Nous trouver »),
// l'heure « prêt » donnée au Dépôt et le rappel « caisse pas clôturée » du gérant.

const SEMAINE_TYPE = { ouvre: 9, ferme: 19 };

// Par jour de la semaine (0 = dimanche … 6 = samedi) ; null = fermé toute la journée.
export const SEMAINE = [
  null, // dimanche : fermé
  SEMAINE_TYPE, // lundi
  SEMAINE_TYPE, // mardi
  SEMAINE_TYPE, // mercredi
  SEMAINE_TYPE, // jeudi
  SEMAINE_TYPE, // vendredi
  { ouvre: 8, ferme: 13 }, // samedi : demi-journée
];

// Ce que voient les clients dans « Nous trouver ».
export const HORAIRES_AFFICHES = [
  { jours: "Lundi – vendredi", heures: "9 h – 19 h" },
  { jours: "Samedi", heures: "8 h – 13 h" },
  { jours: "Dimanche", heures: "Fermé" },
];

const NOMS_JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const heureDe = (d) => d.getHours() + d.getMinutes() / 60;
const debutJour = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const horairesDu = (d) => SEMAINE[d.getDay()];

// Boutique ouverte à cet instant, d'après les horaires ?
export function ouvertA(d) {
  const h = horairesDu(d);
  return !!h && heureDe(d) >= h.ouvre && heureDe(d) < h.ferme;
}

// La journée de travail est finie (après la fermeture, ou jour fermé).
export function apresFermeture(d) {
  const h = horairesDu(d);
  return !h || heureDe(d) >= h.ferme;
}

// Prochaine ouverture à partir de d : le jour même si on est avant l'ouverture,
// sinon le prochain jour ouvert (le dimanche est sauté).
export function prochaineOuverture(d) {
  for (let i = 0; i < 8; i++) {
    const j = new Date(d);
    j.setDate(j.getDate() + i);
    const h = horairesDu(j);
    if (!h) continue;
    j.setHours(h.ouvre, 0, 0, 0);
    if (j.getTime() >= d.getTime()) return j;
  }
  return null; // impossible tant qu'un jour de la semaine est ouvert
}

// « aujourd'hui », « demain » ou le nom du jour (« lundi »).
function quelJour(d, maintenant) {
  const ecart = Math.round((debutJour(d) - debutJour(maintenant)) / 86400000);
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "demain";
  return NOMS_JOURS[d.getDay()];
}

// Ouvert maintenant ? statut = config/statut ({ ouvert, message }) réglé par le gérant.
export function etatBoutique(statut, maintenant = new Date()) {
  if (statut && statut.ouvert === false) {
    return { ouvert: false, texte: "Fermé pour le moment", detail: statut.message || "" };
  }
  if (ouvertA(maintenant)) {
    return { ouvert: true, texte: "Ouvert maintenant", detail: `Jusqu'à ${horairesDu(maintenant).ferme} h` };
  }
  const p = prochaineOuverture(maintenant);
  return { ouvert: false, texte: "Fermé", detail: `Ouvre ${quelJour(p, maintenant)} à ${p.getHours()} h` };
}
