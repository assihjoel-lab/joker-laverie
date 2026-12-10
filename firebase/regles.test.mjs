// Tests des règles Firestore, sur l'émulateur local (jamais sur la vraie base).
// Lancer depuis ce dossier :  npm install  puis  npm test   (Java 21 requis pour l'émulateur)
import { readFileSync } from "node:fs";
import { before, after, beforeEach, describe, it } from "node:test";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import {
  addDoc, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, runTransaction, serverTimestamp,
} from "firebase/firestore";

const JETON = "k7Qm2vX9pLr4Tz8wNc3H"; // 20 caractères
const JETON2 = "Zp4Lr8Tq2Wx6Nc9Hk3Mv7Bd"; // un autre client

// Données présentes avant chaque test (écrites sans règles).
async function remplir(env) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const ecrire = (chemin, data) => setDoc(doc(db, chemin), data);
    await ecrire("roles/gerant1", { role: "gerant" });
    await ecrire("roles/comptoir1", { role: "comptoir" });
    await ecrire("employes/emp_sara", { id: "emp_sara", nom: "Sara", pin: "1234" });
    await ecrire("config/pin", { value: "1234" });
    await ecrire("config/adminPw", { value: "secret" });
    await ecrire("config/paiements", { value: { flooz: "+22879621085", tmoney: "+22893643596" } });
    await ecrire("config/tarifs", { value: [{ id: 1, label: "Lavage", prix: 800, type: "kg" }] });
    await ecrire("config/rewards", { value: [] });
    await ecrire("config/statut", { value: { ouvert: true, message: "" } });
    await ecrire("config/objectif", { value: 50000 });
    await ecrire("config/compteurTickets", { n: 5 });
    await ecrire("commandes/JK-001", { id: "JK-001", client: "Akossiwa", tel: "+228 90000001", total: 3500, statut: "Récupéré", note: "", paiementConfirme: true });
    await ecrire("commandes/RAM-1111", { id: "RAM-1111", client: "Yawa", statut: "En cours", total: 2000, points: 20, paiementConfirme: false, livraisonStatut: "pending" });
    await ecrire("clients/cli_AKO", { id: "cli_AKO", nom: "Akossiwa", tel: "+228 90000001", points: 140, totalDepense: 3500, codeClient: "CLI-AKO0001", historique: [{ id: "JK-001" }] });
    await ecrire("livreurs/L1", { id: "L1", nom: "Yao", tel: "+228 90000010", courses: 3 });
    await ecrire("depenses/dep_1", { id: "dep_1", libelle: "Savon", montant: 1500 });
    await ecrire("clotures/clo_2026-12-03", { id: "clo_2026-12-03", dateISO: "2026-12-03", encaisse: 10000 });
    await ecrire("journal/j_1", { id: "j_1", type: "paiement", detail: "test" });
    await ecrire("friperie/f1", { id: "f1", nom: "Chemise", prix: 1500 });
    await ecrire("promos/p1", { id: "p1", label: "Promo", pct: 10 });
    await ecrire("produits/p1", { id: "p1", nom: "Lessive", stock: 4 });
    await ecrire("cloturesMensuelles/m1", { id: "m1" });
    await ecrire("commandes/JK-002", { id: "JK-002", client: "Komi", total: 2000, statut: "Récupéré", paiementConfirme: true });
    await ecrire("suivi/" + JETON, { v: 1, prenom: "Akossiwa", points: 140, ids: ["JK-001"], commandes: [{ id: "JK-001", etape: "remis" }] });
    await ecrire("suivi/" + JETON2, { v: 1, prenom: "Komi", points: 20, ids: ["JK-002", "JK-003"], commandes: [] });
    await ecrire("avis/a1", { jeton: JETON, note: 4, commentaire: "" });
    await ecrire("demandes/d1", { nom: "Edem", statut: "nouvelle" });
  });
}

function bases(env) {
  return {
    publique: env.unauthenticatedContext().firestore(),
    inconnu: env.authenticatedContext("inconnu1").firestore(), // compte créé par n'importe qui, sans rôle
    comptoir: env.authenticatedContext("comptoir1").firestore(),
    gerant: env.authenticatedContext("gerant1").firestore(),
  };
}

const ramassage = (id, extra = {}) => ({
  id, client: "Kofi", tel: "+228 90000099", adresse: "Baguida", referredBy: null,
  panier: [{ tarifId: 1, label: "Lavage", prix: 800, type: "kg", poids: 3, qte: 1 }],
  poids: 3, tarifId: 1, tarif: 800, total: 2400, points: 24, statut: "En cours", date: "4 déc.",
  paiement: "especes", livraison: "depot", livraisonStatut: "pending", livreurNom: null, livreurTel: null,
  paiementConfirme: false, codeClient: "CLI-KOF0099", fraisLiv: 500, poidsStatut: "estimated", ...extra,
});

// Un groupe de tests pour un fichier de règles, sur sa propre base d'essai vide.
// Les groupes tournent l'un après l'autre : « b » est celui du groupe en cours.
let b;
function suite(titre, fichier, contenu) {
  describe(titre, () => {
    let env;
    before(async () => {
      env = await initializeTestEnvironment({
        projectId: "demo-joker-" + fichier.replace(/[^a-z0-9]/gi, "-").toLowerCase(),
        firestore: { rules: readFileSync(new URL("./" + fichier, import.meta.url), "utf8") },
      });
    });
    after(() => env.cleanup());
    beforeEach(async () => {
      await env.clearFirestore();
      await remplir(env);
      b = bases(env);
    });
    contenu();
  });
}

// ── Ancienne appli client (joker-client) : étape 1 et transition ──
function ancienneAppliClient() {
  describe("public, ancienne appli client", () => {
    it("lit tarifs, cadeaux, statut, friperie, promos", async () => {
      await assertSucceeds(getDoc(doc(b.publique, "config/tarifs")));
      await assertSucceeds(getDoc(doc(b.publique, "config/rewards")));
      await assertSucceeds(getDoc(doc(b.publique, "config/statut")));
      await assertSucceeds(getDocs(collection(b.publique, "friperie")));
      await assertSucceeds(getDocs(collection(b.publique, "promos")));
    });
    it("lit encore commandes et clients (pour joker-client)", async () => {
      await assertSucceeds(getDocs(collection(b.publique, "commandes")));
      await assertSucceeds(getDocs(collection(b.publique, "clients")));
    });
    it("ne lit plus les PIN, le mot de passe admin, les numéros de paiement", async () => {
      await assertFails(getDocs(collection(b.publique, "employes")));
      await assertFails(getDoc(doc(b.publique, "config/pin")));
      await assertFails(getDoc(doc(b.publique, "config/adminPw")));
      await assertFails(getDoc(doc(b.publique, "config/paiements")));
    });
    it("ne lit pas l'argent, le journal, les livreurs, le stock", async () => {
      for (const col of ["depenses", "clotures", "journal", "livreurs", "produits", "cloturesMensuelles"]) {
        await assertFails(getDocs(collection(b.publique, col)));
      }
    });
    it("ne peut changer ni les numéros Flooz / T-Money, ni les tarifs", async () => {
      await assertFails(setDoc(doc(b.publique, "config/paiements"), { value: { flooz: "+22800000000" } }));
      await assertFails(setDoc(doc(b.publique, "config/tarifs"), { value: [] }));
      await assertFails(setDoc(doc(b.publique, "config/compteurTickets"), { n: 99 }));
    });
    it("ne peut rien supprimer ni modifier une commande", async () => {
      await assertFails(deleteDoc(doc(b.publique, "commandes/JK-001")));
      await assertFails(updateDoc(doc(b.publique, "commandes/JK-001"), { total: 0 }));
      await assertFails(updateDoc(doc(b.publique, "commandes/JK-001"), { paiementConfirme: false }));
      await assertFails(deleteDoc(doc(b.publique, "clients/cli_AKO")));
    });
    it("envoie une demande de ramassage valide", async () => {
      await assertSucceeds(setDoc(doc(b.publique, "commandes/RAM-1234"), ramassage("RAM-1234"), { merge: true }));
    });
    it("refuse une demande déjà payée, avancée ou avec trop de points", async () => {
      await assertFails(setDoc(doc(b.publique, "commandes/RAM-2001"), ramassage("RAM-2001", { paiementConfirme: true })));
      await assertFails(setDoc(doc(b.publique, "commandes/RAM-2002"), ramassage("RAM-2002", { statut: "Prêt" })));
      await assertFails(setDoc(doc(b.publique, "commandes/RAM-2003"), ramassage("RAM-2003", { points: 5000 })));
      await assertFails(setDoc(doc(b.publique, "commandes/RAM-2004"), ramassage("RAM-2004", { paiements: [{ montant: 2400 }] })));
    });
    it("refuse d'écraser une commande existante ou de créer une commande de boutique", async () => {
      await assertFails(setDoc(doc(b.publique, "commandes/RAM-1111"), ramassage("RAM-1111"), { merge: true }));
      await assertFails(setDoc(doc(b.publique, "commandes/JK-999"), ramassage("JK-999")));
    });
    it("laisse un avis (note 1 à 5) et rien d'autre", async () => {
      await assertSucceeds(setDoc(doc(b.publique, "commandes/JK-001"), { note: 5, commentaire: "Très bien" }, { merge: true }));
      await assertFails(setDoc(doc(b.publique, "commandes/JK-001"), { note: 9 }, { merge: true }));
      await assertFails(setDoc(doc(b.publique, "commandes/JK-001"), { note: 4, total: 0 }, { merge: true }));
    });
    it("crée sa fiche client à la première demande, sans se donner de points", async () => {
      const fiche = { id: "cli_RAM-1234", nom: "Kofi", tel: "+228 90000099", adresse: "Baguida", notes: "Demande ramassage", points: 24, totalDepense: 2400, historique: [{ id: "RAM-1234" }], codeClient: "CLI-KOF0099", referredBy: null, referralRewarded: false, source: "" };
      await assertSucceeds(setDoc(doc(b.publique, "clients/cli_RAM-1234"), fiche, { merge: true }));
      await assertFails(setDoc(doc(b.publique, "clients/cli_RAM-5678"), { ...fiche, id: "cli_RAM-5678", points: 99999 }));
      await assertFails(setDoc(doc(b.publique, "clients/cli_PIRATE"), { ...fiche, id: "cli_PIRATE" }));
    });
    it("ajoute une ligne à l'historique d'un client existant, mais ne touche pas ses points", async () => {
      await assertSucceeds(setDoc(doc(b.publique, "clients/cli_AKO"), { historique: [{ id: "RAM-1234" }, { id: "JK-001" }], totalDepense: 5900 }, { merge: true }));
      await assertFails(setDoc(doc(b.publique, "clients/cli_AKO"), { points: 9999 }, { merge: true }));
      await assertFails(setDoc(doc(b.publique, "clients/cli_AKO"), { tel: "+228 99999999" }, { merge: true }));
      await assertFails(setDoc(doc(b.publique, "clients/cli_AKO"), { codeClient: "CLI-XXX0000", historique: [{ id: "a" }, { id: "b" }] }, { merge: true }));
    });
  });

}

// ── Équipe (comptoir et gérant) et comptes sans rôle : pareil à chaque étape ──
function equipe() {
  describe("compte sans rôle (créé par un inconnu)", () => {
    it("n'a pas plus de droits que le public", async () => {
      await assertFails(getDocs(collection(b.inconnu, "employes")));
      await assertFails(getDoc(doc(b.inconnu, "config/adminPw")));
      await assertFails(setDoc(doc(b.inconnu, "commandes/JK-500"), { id: "JK-500", total: 1 }));
      await assertFails(setDoc(doc(b.inconnu, "roles/inconnu1"), { role: "gerant" }));
      await assertSucceeds(getDoc(doc(b.inconnu, "config/tarifs")));
    });
  });

  describe("comptoir (téléphone de la boutique)", () => {
    it("lit ce qu'il faut pour travailler", async () => {
      await assertSucceeds(getDocs(collection(b.comptoir, "employes")));
      await assertSucceeds(getDoc(doc(b.comptoir, "config/paiements")));
      await assertSucceeds(getDoc(doc(b.comptoir, "roles/comptoir1")));
      for (const col of ["commandes", "clients", "livreurs", "depenses", "clotures"]) {
        await assertSucceeds(getDocs(collection(b.comptoir, col)));
      }
    });
    it("crée et fait avancer les commandes, sans pouvoir les supprimer", async () => {
      await assertSucceeds(setDoc(doc(b.comptoir, "commandes/JK-010"), { id: "JK-010", total: 4000, statut: "En cours" }));
      await assertSucceeds(setDoc(doc(b.comptoir, "commandes/JK-001"), { statut: "Prêt", etape: "pret" }, { merge: true }));
      await assertFails(deleteDoc(doc(b.comptoir, "commandes/JK-001")));
    });
    it("met à jour les fiches clients (points, cadeaux)", async () => {
      await assertSucceeds(setDoc(doc(b.comptoir, "clients/cli_AKO"), { points: 110 }, { merge: true }));
      await assertFails(deleteDoc(doc(b.comptoir, "clients/cli_AKO")));
    });
    it("compte les courses d'un livreur, sans changer son numéro", async () => {
      await assertSucceeds(setDoc(doc(b.comptoir, "livreurs/L1"), { courses: 4 }, { merge: true }));
      await assertFails(setDoc(doc(b.comptoir, "livreurs/L1"), { tel: "+228 00000000" }, { merge: true }));
    });
    it("ajoute une dépense sans pouvoir l'effacer", async () => {
      await assertSucceeds(setDoc(doc(b.comptoir, "depenses/dep_2"), { id: "dep_2", libelle: "Javel", montant: 2000 }));
      await assertFails(deleteDoc(doc(b.comptoir, "depenses/dep_1")));
      await assertFails(setDoc(doc(b.comptoir, "depenses/dep_1"), { montant: 0 }, { merge: true }));
    });
    it("clôture la journée une seule fois", async () => {
      const clo = { id: "clo_2026-12-04", dateISO: "2026-12-04", encaisse: 13020, montantCompte: 12800 };
      await assertSucceeds(setDoc(doc(b.comptoir, "clotures/clo_2026-12-04"), clo, { merge: true }));
      await assertFails(setDoc(doc(b.comptoir, "clotures/clo_2026-12-04"), { montantCompte: 13020 }, { merge: true }));
      await assertFails(setDoc(doc(b.comptoir, "clotures/clo_2026-12-05"), { ...clo, id: "clo_2026-12-05" }));
    });
    it("écrit au journal sans pouvoir le lire ni le modifier", async () => {
      await assertSucceeds(setDoc(doc(b.comptoir, "journal/j_2"), { id: "j_2", type: "statut", detail: "x" }));
      await assertFails(getDocs(collection(b.comptoir, "journal")));
      await assertFails(setDoc(doc(b.comptoir, "journal/j_1"), { detail: "effacé" }, { merge: true }));
    });
    it("fait avancer le compteur de tickets, jamais en arrière", async () => {
      await assertSucceeds(runTransaction(b.comptoir, async (tx) => {
        const ref = doc(b.comptoir, "config/compteurTickets");
        const snap = await tx.get(ref);
        tx.set(ref, { n: snap.data().n + 1 });
      }));
      await assertFails(setDoc(doc(b.comptoir, "config/compteurTickets"), { n: 1 }));
    });
    it("ne voit ni ne change les réglages du gérant", async () => {
      await assertFails(getDoc(doc(b.comptoir, "config/pin")));
      await assertFails(getDoc(doc(b.comptoir, "config/adminPw")));
      await assertFails(setDoc(doc(b.comptoir, "config/tarifs"), { value: [] }));
      await assertFails(setDoc(doc(b.comptoir, "config/paiements"), { value: {} }));
      await assertFails(setDoc(doc(b.comptoir, "employes/emp_sara"), { pin: "0000" }, { merge: true }));
      await assertFails(getDocs(collection(b.comptoir, "produits")));
      await assertFails(setDoc(doc(b.comptoir, "roles/comptoir1"), { role: "gerant" }));
    });
  });

  describe("gérant", () => {
    it("a tous les droits, sauf écrire les rôles", async () => {
      await assertSucceeds(getDoc(doc(b.gerant, "config/adminPw")));
      await assertSucceeds(setDoc(doc(b.gerant, "config/paiements"), { value: { flooz: "+22879621085", tmoney: "+22893643596" } }));
      await assertSucceeds(setDoc(doc(b.gerant, "employes/emp_sara"), { pin: "4321" }, { merge: true }));
      await assertSucceeds(deleteDoc(doc(b.gerant, "commandes/JK-001")));
      await assertSucceeds(setDoc(doc(b.gerant, "clotures/clo_2026-12-03"), { montantCompte: 9800 }, { merge: true }));
      await assertSucceeds(getDocs(collection(b.gerant, "journal")));
      await assertSucceeds(setDoc(doc(b.gerant, "produits/p2"), { id: "p2", nom: "Javel" }));
      await assertSucceeds(setDoc(doc(b.gerant, "config/compteurTickets"), { n: 1 }));
      await assertFails(setDoc(doc(b.gerant, "roles/inconnu1"), { role: "comptoir" }));
    });
  });
}

// ── Nouvelle appli client (/c) : transition et étape 2 ──
const demandeRamassage = (extra = {}) => ({
  type: "ramassage", numero: "RAM-4821", nom: "Kofi", tel: "+228 90000099", adresse: "Baguida",
  panier: [{ tarifId: 1, label: "Lavage", prix: 800, type: "kg", poids: 3, qte: 1 }], totalEstime: 2900,
  codeParrain: "", codeClient: "", source: "reseaux", statut: "nouvelle", creeLe: serverTimestamp(), ...extra,
});
const demandeLivraison = (extra = {}) => ({
  type: "livraison", numero: "LIV-1000", commandeId: "JK-001", livraison: "recuperation", nom: "Akossiwa",
  tel: "+228 90000001", adresse: "Agoè", panier: [], codeClient: "CLI-AKO0001", statut: "nouvelle",
  creeLe: serverTimestamp(), ...extra,
});
const avis = (extra = {}) => ({ jeton: JETON, note: 5, commentaire: "Top", creeLe: serverTimestamp(), ...extra });
const sans = (o, cle) => {
  const c = { ...o };
  delete c[cle];
  return c;
};

function appliClient() {
  describe("appli client (/c)", () => {
    it("lit sa fiche de suivi avec son lien, sans pouvoir lister ni écrire les fiches", async () => {
      await assertSucceeds(getDoc(doc(b.publique, "suivi/" + JETON)));
      await assertSucceeds(getDoc(doc(b.publique, "suivi/" + "A".repeat(24)))); // lien changé : fiche absente, pas d'erreur
      await assertFails(getDoc(doc(b.publique, "suivi/JK-001")));
      await assertFails(getDocs(collection(b.publique, "suivi")));
      await assertFails(setDoc(doc(b.publique, "suivi/" + JETON), { points: 9999 }, { merge: true }));
      await assertFails(deleteDoc(doc(b.publique, "suivi/" + JETON)));
    });
    it("envoie une demande de ramassage ou de livraison", async () => {
      await assertSucceeds(addDoc(collection(b.publique, "demandes"), demandeRamassage()));
      await assertSucceeds(addDoc(collection(b.publique, "demandes"), demandeLivraison()));
      await assertSucceeds(addDoc(collection(b.publique, "demandes"), demandeLivraison({ livraison: "les-deux" })));
      await assertSucceeds(addDoc(collection(b.publique, "demandes"), sans(demandeRamassage(), "source")));
    });
    it("refuse une demande trafiquée", async () => {
      const refus = [
        demandeRamassage({ statut: "traitee" }),
        demandeRamassage({ total: 0 }),
        demandeRamassage({ paiementConfirme: true }),
        demandeRamassage({ creeLe: new Date(2020, 0, 1) }),
        demandeRamassage({ type: "commande" }),
        demandeRamassage({ numero: "JK-001" }),
        demandeRamassage({ nom: "" }),
        demandeRamassage({ tel: "123" }),
        demandeRamassage({ adresse: "x".repeat(301) }),
        demandeRamassage({ panier: Array.from({ length: 21 }, () => ({ tarifId: 1 })) }),
        demandeRamassage({ totalEstime: 9999999 }),
        demandeRamassage({ codeParrain: "x".repeat(21) }),
        demandeLivraison({ livraison: "depot" }),
        sans(demandeRamassage(), "creeLe"),
        sans(demandeRamassage(), "numero"),
      ];
      for (const d of refus) await assertFails(addDoc(collection(b.publique, "demandes"), d));
    });
    it("ne relit, ne modifie ni n'efface les demandes", async () => {
      await assertFails(getDocs(collection(b.publique, "demandes")));
      await assertFails(getDoc(doc(b.publique, "demandes/d1")));
      await assertFails(updateDoc(doc(b.publique, "demandes/d1"), { statut: "traitee" }));
      await assertFails(deleteDoc(doc(b.publique, "demandes/d1")));
    });
    it("laisse un seul avis, seulement sur un ticket de son lien", async () => {
      await assertSucceeds(setDoc(doc(b.publique, "avis/JK-001"), avis()));
      await assertFails(setDoc(doc(b.publique, "avis/JK-001"), avis({ note: 1 }))); // déjà donné
      await assertFails(setDoc(doc(b.publique, "avis/JK-002"), avis())); // ticket d'un autre client
      await assertSucceeds(setDoc(doc(b.publique, "avis/JK-002"), avis({ jeton: JETON2 })));
      await assertFails(setDoc(doc(b.publique, "avis/JK-003"), avis({ jeton: "B".repeat(24) }))); // lien inconnu
      await assertFails(getDocs(collection(b.publique, "avis")));
      await assertFails(getDoc(doc(b.publique, "avis/JK-001")));
    });
    it("refuse un avis trafiqué", async () => {
      await assertFails(setDoc(doc(b.publique, "avis/JK-003"), avis({ jeton: JETON2, note: 6 })));
      await assertFails(setDoc(doc(b.publique, "avis/JK-003"), avis({ jeton: JETON2, note: 4.5 })));
      await assertFails(setDoc(doc(b.publique, "avis/JK-003"), avis({ jeton: JETON2, commentaire: "x".repeat(501) })));
      await assertFails(setDoc(doc(b.publique, "avis/JK-003"), avis({ jeton: JETON2, points: 100 })));
      await assertFails(setDoc(doc(b.publique, "avis/JK-003"), avis({ jeton: JETON2, creeLe: new Date(2020, 0, 1) })));
    });
    it("un compte sans rôle n'a pas plus de droits", async () => {
      await assertFails(getDocs(collection(b.inconnu, "demandes")));
      await assertFails(getDocs(collection(b.inconnu, "suivi")));
      await assertFails(getDocs(collection(b.inconnu, "avis")));
    });
    it("le comptoir traite les demandes, écrit les fiches de suivi, lit les avis", async () => {
      await assertSucceeds(getDocs(collection(b.comptoir, "demandes")));
      await assertSucceeds(setDoc(doc(b.comptoir, "demandes/d1"), { id: "d1", statut: "traitee", traiteePar: "Sara", traiteeLe: 1, commandeId: "JK-010" }, { merge: true }));
      await assertFails(deleteDoc(doc(b.comptoir, "demandes/d1")));
      await assertSucceeds(setDoc(doc(b.comptoir, "suivi/" + JETON), { v: 1, prenom: "Akossiwa", points: 160, ids: ["JK-001"], commandes: [] }));
      await assertSucceeds(deleteDoc(doc(b.comptoir, "suivi/" + JETON2)));
      await assertSucceeds(getDocs(collection(b.comptoir, "avis")));
      await assertSucceeds(setDoc(doc(b.comptoir, "clients/cli_AKO"), { jeton: JETON, suiviHash: "abc" }, { merge: true }));
      await assertSucceeds(setDoc(doc(b.comptoir, "commandes/JK-001"), { avisNote: 4, avisCommentaire: "Bien", avisLe: 1 }, { merge: true }));
      await assertFails(deleteDoc(doc(b.comptoir, "avis/a1")));
    });
    it("le gérant peut effacer une demande ou un avis", async () => {
      await assertSucceeds(deleteDoc(doc(b.gerant, "demandes/d1")));
      await assertSucceeds(deleteDoc(doc(b.gerant, "avis/a1")));
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
suite("Étape 1 (en place depuis le 5 décembre 2026)", "firestore.rules", () => {
  ancienneAppliClient();
  equipe();
  it("refuse tout de la nouvelle appli client (il faut d'abord la transition)", async () => {
    await assertFails(getDoc(doc(b.publique, "suivi/" + JETON)));
    await assertFails(addDoc(collection(b.publique, "demandes"), demandeRamassage()));
    await assertFails(setDoc(doc(b.publique, "avis/JK-001"), avis()));
    await assertFails(setDoc(doc(b.comptoir, "suivi/" + JETON), { points: 1 }));
  });
});

suite("Transition (étape 1 + nouvelle appli client)", "firestore.transition.rules", () => {
  ancienneAppliClient();
  equipe();
  appliClient();
});

suite("Étape 2 (cible finale)", "firestore.etape2.rules", () => {
  equipe();
  appliClient();
  describe("ce qui est fermé", () => {
    it("le public ne lit plus ni commandes ni fiches clients", async () => {
      await assertFails(getDocs(collection(b.publique, "commandes")));
      await assertFails(getDoc(doc(b.publique, "commandes/JK-001")));
      await assertFails(getDocs(collection(b.publique, "clients")));
      await assertFails(getDoc(doc(b.publique, "clients/cli_AKO")));
      await assertFails(getDoc(doc(b.inconnu, "clients/cli_AKO")));
    });
    it("l'ancienne appli client ne peut plus rien écrire", async () => {
      await assertFails(setDoc(doc(b.publique, "commandes/RAM-1234"), ramassage("RAM-1234")));
      await assertFails(setDoc(doc(b.publique, "commandes/JK-001"), { note: 5, commentaire: "Top" }, { merge: true }));
      await assertFails(setDoc(doc(b.publique, "clients/cli_RAM-1234"), { id: "cli_RAM-1234", nom: "Kofi", points: 0 }));
      await assertFails(setDoc(doc(b.publique, "clients/cli_AKO"), { historique: [{ id: "RAM-1234" }, { id: "JK-001" }] }, { merge: true }));
    });
    it("la vitrine et les infos publiques restent lisibles", async () => {
      await assertSucceeds(getDocs(collection(b.publique, "friperie")));
      await assertSucceeds(getDocs(collection(b.publique, "promos")));
      await assertSucceeds(getDoc(doc(b.publique, "config/tarifs")));
      await assertSucceeds(getDoc(doc(b.publique, "config/rewards")));
      await assertSucceeds(getDoc(doc(b.publique, "config/statut")));
      await assertFails(getDoc(doc(b.publique, "config/paiements")));
    });
  });
});
