// Demandes envoyées par l'appli client (collection "demandes") : ramassage du linge
// à domicile, ou livraison d'une commande prête. Le client ne crée jamais de commande :
// c'est la boutique qui la crée, après avoir appelé le client (voir SECURITE.md, étape 2).
import { estAuKilo, montantLigne, lignesDe, trouverClient } from "./calculs";
import { FRAIS_LIVRAISON_DEFAUT } from "./constantes";
import { commandeModifiee } from "./gestion";
import { msDe } from "./suivi";
import { chiffres } from "./format";

// Longueurs maximales : les mêmes que dans les règles de la base (firebase/*.rules).
export const LIMITES = { nom: 80, tel: 30, adresse: 300, code: 20, source: 30, panier: 20, totalEstime: 500000 };

export const TYPES_DEMANDE = { ramassage: "Ramassage", livraison: "Livraison" };

const texte = (v, max) => String(v ?? "").trim().slice(0, max);

export function numeroDemande(prefixe = "RAM", alea = Math.random) {
  return `${prefixe}-${1000 + Math.floor(alea() * 9000)}`;
}

// Panier envoyé par le client : libellés et prix repris des tarifs du moment.
// Le « Service Xpress » (ou Express) est un supplément au kilo, pas un service à lui seul.
export function estExpress(t) {
  return /\b(x|ex)press\b/i.test(String(t?.label || ""));
}
const auKilo = (t) => (t?.type || "kg") === "kg";

// Classement des prix pour les clients : le lavage au kilo d'abord, le supplément express
// à part, et tout le reste (pressing, articles à la pièce) dans un groupe à ouvrir.
export function rangerTarifs(tarifs) {
  const liste = tarifs || [];
  const express = liste.find((t) => auKilo(t) && estExpress(t)) || null;
  const autres = liste.filter((t) => t !== express);
  return { lavage: autres.filter(auKilo), express, pressing: autres.filter((t) => !auKilo(t)) };
}

// Panier d'une demande à partir des quantités choisies : avec l'option express, une ligne
// « Xpress » du même poids que le lavage au kilo (jamais seule).
export function panierDemande(quantites, tarifs, avecExpress) {
  const { express } = rangerTarifs(tarifs);
  const choix = Object.entries(quantites || {})
    .filter(([id, v]) => parseFloat(v) > 0 && !(express && String(id) === String(express.id)))
    .map(([tarifId, v]) => ({ tarifId, poids: v, qte: v }));
  const kilos = choix.reduce((s, l) => {
    const t = (tarifs || []).find((x) => String(x.id) === String(l.tarifId));
    return s + (t && auKilo(t) ? parseFloat(String(l.poids).replace(",", ".")) || 0 : 0);
  }, 0);
  if (avecExpress && express && kilos > 0) choix.push({ tarifId: express.id, poids: String(kilos), qte: String(kilos) });
  return choix;
}

export function panierPropre(panier, tarifs) {
  const lignes = (panier || [])
    .slice(0, LIMITES.panier)
    .map((l) => {
      const t = (tarifs || []).find((x) => String(x.id) === String(l.tarifId));
      if (!t) return null;
      const kg = (t.type || "kg") === "kg";
      const poids = Math.round((parseFloat(String(l.poids ?? "").replace(",", ".")) || 0) * 10) / 10;
      return {
        tarifId: t.id,
        label: texte(t.label, 60),
        prix: Math.round(Number(t.prix) || 0),
        type: kg ? "kg" : "unite",
        poids: kg ? Math.min(100, Math.max(0, poids)) : 0,
        qte: kg ? 1 : Math.min(100, Math.max(1, parseInt(l.qte, 10) || 1)),
        express: estExpress(t),
      };
    })
    .filter(Boolean);
  // Le supplément express ne compte que s'il y a du lavage au kilo, et jamais pour plus de kilos.
  const kilos = Math.round(lignes.filter((l) => l.type === "kg" && !l.express).reduce((s, l) => s + l.poids, 0) * 10) / 10;
  return lignes
    .filter((l) => !(l.express && l.type === "kg" && kilos <= 0))
    .map(({ express, ...l }) => (express && l.type === "kg" ? { ...l, poids: Math.min(l.poids, kilos) } : l));
}

export function totalEstime(panier, frais = FRAIS_LIVRAISON_DEFAUT) {
  return Math.min(LIMITES.totalEstime, (panier || []).reduce((s, l) => s + montantLigne(l), 0) + frais);
}

// Demande de ramassage prête à envoyer (sans "creeLe", ajouté à l'envoi avec l'heure du serveur).
export function demandeRamassage({ nom, tel, adresse, panier, codeParrain, codeClient, source, numero }, tarifs) {
  const p = panierPropre(panier, tarifs);
  return {
    type: "ramassage",
    numero: numero || numeroDemande("RAM"),
    nom: texte(nom, LIMITES.nom),
    tel: texte(tel, LIMITES.tel),
    adresse: texte(adresse, LIMITES.adresse),
    panier: p,
    totalEstime: totalEstime(p),
    codeParrain: texte(codeParrain, LIMITES.code).toUpperCase(),
    codeClient: texte(codeClient, LIMITES.code),
    source: texte(source, LIMITES.source),
    statut: "nouvelle",
  };
}

// Demande de livraison d'une commande (linge prêt, ou aller-retour).
export function demandeLivraison({ commandeId, livraison, nom, tel, adresse, codeClient, numero }) {
  return {
    type: "livraison",
    numero: numero || numeroDemande("LIV"),
    commandeId: texte(commandeId, LIMITES.code),
    livraison: livraison === "les-deux" ? "les-deux" : "recuperation",
    nom: texte(nom, LIMITES.nom),
    tel: texte(tel, LIMITES.tel),
    adresse: texte(adresse, LIMITES.adresse),
    panier: [],
    codeClient: texte(codeClient, LIMITES.code),
    statut: "nouvelle",
  };
}

// Ce qui manque avant de pouvoir envoyer la demande (null si tout est bon).
export function manqueDemande(d) {
  if (d.nom.length < 2) return "Indiquez votre nom.";
  if (chiffres(d.tel).length < 8) return "Indiquez votre numéro de téléphone (8 chiffres).";
  if (d.adresse.length < 3) return "Indiquez votre adresse ou envoyez votre position.";
  if (d.type === "ramassage" && d.panier.length === 0) return "Choisissez au moins un service.";
  return null;
}

// ── Côté boutique ──

// Demandes pas encore traitées, la plus ancienne d'abord.
export function demandesOuvertes(demandes) {
  return (demandes || []).filter((d) => (d.statut || "nouvelle") === "nouvelle").sort((a, b) => msDe(a.creeLe) - msDe(b.creeLe));
}

// Lien Google Maps si l'adresse est une position GPS envoyée par le client.
export function lienCarte(adresse) {
  const m = String(adresse || "").match(/https:\/\/maps\.google\.com\/\?q=[-0-9.,]+/);
  return m ? m[0] : null;
}

// Dépôt pré-rempli à partir d'une demande de ramassage.
export function depuisDemande(d, { clients, tarifs }) {
  const existant =
    trouverClient(clients, { nom: "", tel: d.tel }) || (d.codeClient ? (clients || []).find((c) => c.codeClient === d.codeClient) : null) || null;
  const lignes = (d.panier || [])
    .map((l) => {
      const t = (tarifs || []).find((x) => String(x.id) === String(l.tarifId));
      if (!t) return null;
      const kg = (t.type || "kg") === "kg";
      return {
        tarifId: t.id,
        label: t.label,
        prix: t.prix,
        type: t.type || "kg",
        poids: kg && l.poids ? String(l.poids) : "",
        qte: String(kg ? 1 : l.qte || 1),
        remarques: [],
        note: "",
      };
    })
    .filter(Boolean);
  return {
    existant,
    nom: existant ? existant.nom : d.nom || "",
    tel: existant && existant.tel && existant.tel !== "—" ? existant.tel : d.tel || "",
    codeParrain: existant ? "" : d.codeParrain || "",
    source: d.source || "",
    lignes,
    livraison: "depot",
    adresse: d.adresse || "",
    fraisLiv: String(FRAIS_LIVRAISON_DEFAUT),
  };
}

// Commande après une demande de livraison acceptée : livraison, adresse et frais ajoutés.
export function commandeAvecLivraison(c, d, par) {
  const frais = c.livraison ? Number(c.livraisonFrais ?? c.fraisLiv ?? FRAIS_LIVRAISON_DEFAUT) || 0 : FRAIS_LIVRAISON_DEFAUT;
  const { commande } = commandeModifiee(
    c,
    {
      lignes: lignesDe(c).map((l) => ({ ...l, poids: estAuKilo(l) ? l.poids : 0 })),
      remisePct: c.remise || 0,
      livraison: d.livraison || "recuperation",
      adresse: d.adresse || c.adresse || "",
      frais,
    },
    par
  );
  return { ...commande, tel: c.tel || d.tel || "", livraisonStatut: "pending" };
}

// Ce qu'on enregistre sur la demande quand la boutique la traite.
export function demandeFermee(d, statut, { par, commandeId, raison, ts = Date.now() } = {}) {
  const maj = { id: d.id, statut, traiteePar: par || "", traiteeLe: ts };
  if (commandeId) maj.commandeId = String(commandeId);
  if (raison) maj.raison = String(raison).slice(0, 200);
  return maj;
}
