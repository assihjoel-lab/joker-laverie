// Heures d'ouverture affichées aux clients (les mêmes que l'ancienne appli client).
export const HORAIRES_CLIENT = [
  { jours: "Lundi – samedi", heures: "7 h – 20 h", ouvre: 7, ferme: 20 },
  { jours: "Dimanche", heures: "8 h – 14 h", ouvre: 8, ferme: 14 },
];

const horairesDu = (d) => (d.getDay() === 0 ? HORAIRES_CLIENT[1] : HORAIRES_CLIENT[0]);

// Ouvert maintenant ? statut = config/statut ({ ouvert, message }) réglé par le gérant.
export function etatBoutique(statut, maintenant = new Date()) {
  if (statut && statut.ouvert === false) {
    return { ouvert: false, texte: "Fermé pour le moment", detail: statut.message || "" };
  }
  const h = maintenant.getHours() + maintenant.getMinutes() / 60;
  const auj = horairesDu(maintenant);
  if (h >= auj.ouvre && h < auj.ferme) {
    return { ouvert: true, texte: "Ouvert maintenant", detail: `Jusqu'à ${auj.ferme} h` };
  }
  if (h < auj.ouvre) {
    return { ouvert: false, texte: "Fermé", detail: `Ouvre aujourd'hui à ${auj.ouvre} h` };
  }
  const demain = new Date(maintenant);
  demain.setDate(demain.getDate() + 1);
  return { ouvert: false, texte: "Fermé", detail: `Ouvre demain à ${horairesDu(demain).ouvre} h` };
}
