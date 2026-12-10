// Messages WhatsApp envoyés aux clients et aux livreurs.
import { BOUTIQUE, labelMode, labelLivraison } from "./constantes";
import { fmt, telInternational, quand } from "./format";
import { lignesDe, montantLigne, estAuKilo } from "./calculs";
import { resteAPayer } from "./paiements";

export function ouvrirWhatsApp(tel, message) {
  const n = telInternational(tel);
  if (!n) return false;
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(message)}`, "_blank");
  return true;
}

function detailArticles(c) {
  return lignesDe(c)
    .map((l) => {
      const q = estAuKilo(l) ? `${l.poids || "?"} kg` : `${l.qte} pièce(s)`;
      return `• ${l.label} : ${q} = ${fmt(montantLigne(l))} F`;
    })
    .join("\n");
}

function lignePaiement(c) {
  const reste = resteAPayer(c);
  if (reste === 0) return "✅ Payé";
  if (reste < (c.total || 0)) return `💳 Acompte reçu, reste à payer : *${fmt(reste)} F*`;
  return `💳 À payer au retrait : *${fmt(reste)} F*`;
}

export function messageDepot(c) {
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    ``,
    `✅ Bonjour ${c.client}, nous avons bien reçu votre linge.`,
    ``,
    `🎫 Ticket : *${c.id}*`,
    c.nbPieces ? `👕 ${c.nbPieces} pièce(s)` : null,
    detailArticles(c),
    ``,
    `💰 *Total : ${fmt(c.total)} FCFA*`,
    lignePaiement(c),
    c.heureRetrait ? `⏱️ Prêt ${quand(c.heureRetrait)}` : null,
    c.livraison ? `🛵 Livraison : ${labelLivraison(c.livraison)}` : null,
    ``,
    `Gardez ce numéro de ticket. Nous vous écrivons dès que c'est prêt. 🙏`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

// Après une correction de la commande par le gérant.
export function messageModification(c) {
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    ``,
    `Bonjour ${c.client}, votre commande (ticket *${c.id}*) a été mise à jour.`,
    ``,
    detailArticles(c),
    c.livraison ? `🛵 Livraison : ${labelLivraison(c.livraison)}` : null,
    ``,
    `💰 *Nouveau total : ${fmt(c.total)} FCFA*`,
    lignePaiement(c),
    ``,
    `Merci de votre confiance. 🙏`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export function messagePret(c) {
  const reste = resteAPayer(c);
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    ``,
    `🎉 Bonjour ${c.client}, votre linge est prêt !`,
    ``,
    `🎫 Ticket : *${c.id}*`,
    reste > 0 ? `💰 Reste à payer : *${fmt(reste)} F* (espèces, Flooz ou T-Money)` : `✅ Déjà payé`,
    ``,
    c.livraison === "recuperation" || c.livraison === "les-deux"
      ? `🛵 Nous vous l'apportons bientôt.`
      : `📍 Passez le récupérer : ${BOUTIQUE.adresse}`,
    `Merci ! 🙏`,
  ].join("\n");
}

export function messageRelance(c) {
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    ``,
    `Bonjour ${c.client} 👋`,
    `Votre linge (ticket *${c.id}*) est prêt et vous attend depuis quelques jours.`,
    resteAPayer(c) > 0 ? `💰 Reste à payer : *${fmt(resteAPayer(c))} F*` : null,
    ``,
    `📍 ${BOUTIQUE.adresse}`,
    `Passez quand vous voulez, nous le gardons au propre. Merci ! 🙏`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export function messageMerci(c, pointsClient) {
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    ``,
    `Merci ${c.client} ! Votre linge (ticket *${c.id}*) vous a été remis. 🙏`,
    c.points ? `🏅 +${c.points} points fidélité${pointsClient !== undefined ? ` (total : ${pointsClient} points)` : ""}` : null,
    ``,
    `À très bientôt chez JOKER !`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

// Reçu renvoyé par le gérant depuis Factures.
export function messageFacture(c) {
  const frais = c.livraison ? c.livraisonFrais || c.fraisLiv || 0 : 0;
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    `📍 ${BOUTIQUE.adresse}`,
    ``,
    `🧾 *Reçu — ticket ${c.id}*`,
    `📅 ${c.date}`,
    `👤 ${c.client}`,
    c.codeClient ? `🔑 Code client : ${c.codeClient}` : null,
    ``,
    detailArticles(c),
    frais ? `🛵 Livraison : +${fmt(frais)} F` : null,
    c.remise ? `🎁 Remise : ${c.remise} % (incluse)` : null,
    ``,
    `💰 *Total : ${fmt(c.total)} FCFA*`,
    lignePaiement(c),
    c.points ? `🏅 Points gagnés : +${c.points}` : null,
    ``,
    `Merci de votre confiance ! 🙏`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

// Petit mot pour un client qui n'est pas revenu depuis longtemps.
export function messageRetour(nom, points) {
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    ``,
    `Bonjour ${nom}, ça fait un moment ! 😊`,
    `Nous serions heureux de laver à nouveau votre linge.`,
    points > 0 ? `🏅 Vous avez ${points} points de fidélité qui vous attendent.` : null,
    ``,
    `📍 ${BOUTIQUE.adresse}`,
    `À très bientôt chez JOKER ! 🙏`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export function messageLivreur(c) {
  return [
    `🛵 *JOKER — Nouvelle course*`,
    ``,
    `🎫 ${c.id}`,
    `👤 ${c.client}`,
    `📞 ${c.tel || "—"}`,
    `📍 ${c.adresse || "Adresse à confirmer avec le client"}`,
    `🔁 ${labelLivraison(c.livraison)}`,
    resteAPayer(c) > 0 ? `💰 À encaisser : ${fmt(resteAPayer(c))} F` : `✅ Déjà payé`,
  ].join("\n");
}

export function messageInstructionsPaiement(c, mode, numero, montant) {
  return [
    `🃏 *${BOUTIQUE.nom}*`,
    ``,
    `Pour régler votre ticket *${c.id}* par ${labelMode(mode)} :`,
    `💰 Montant : *${fmt(montant)} F*`,
    `📲 Numéro : *${numero}*`,
    ``,
    `Merci d'envoyer la capture de confirmation ici. 🙏`,
  ].join("\n");
}
