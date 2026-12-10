import {
  nouveauJeton,
  estJeton,
  lienSuivi,
  contenuSuivi,
  empreinte,
  suivisAMettreAJour,
  avisACopier,
  avecJeton,
  msDe,
  MAX_REMISES,
} from "./suivi";
import { noteClient, commentaireClient, appliquerCadeau } from "./commandes";
import { listeClients, avisClients } from "./clientele";
import {
  panierPropre,
  demandeRamassage,
  demandeLivraison,
  manqueDemande,
  demandesOuvertes,
  depuisDemande,
  commandeAvecLivraison,
  demandeFermee,
  lienCarte,
  rangerTarifs,
  panierDemande,
  estExpress,
} from "./demandes";
import { construireCommande } from "./commandes";
import { resteAPayer } from "./paiements";

const T = (a, m, j, h = 10) => new Date(a, m - 1, j, h).getTime();
const maintenant = new Date(2026, 11, 10, 18);
const JETON = "AbCdEfGhJkMnPqRsTuVwXyZ2";

const cmd = (id, jour, extra = {}) => ({
  id,
  client: "Yawa Mensah",
  tel: "90 00 00 04",
  adresse: "Agoè, derrière la pharmacie",
  note: "Tache de stylo sur le col",
  date: "x",
  createdAt: T(...jour),
  total: 3000,
  points: 30,
  statut: "En cours",
  etape: "lavage",
  paiements: [],
  panier: [{ tarifId: 1, label: "Lavage standard", prix: 600, type: "kg", poids: 5, qte: 1 }],
  ...extra,
});

const fiche = (extra = {}) => ({
  id: "cli_1",
  nom: "Yawa Mensah",
  tel: "90 00 00 04",
  adresse: "Agoè",
  codeClient: "CLI-YAW0004",
  points: 120,
  jeton: JETON,
  commandes: [],
  historique: [],
  ...extra,
});

describe("jeton et lien", () => {
  test("le jeton fait 24 caractères sûrs, et deux jetons sont différents", () => {
    const a = nouveauJeton();
    const b = nouveauJeton();
    expect(a).toHaveLength(24);
    expect(a).toMatch(/^[A-Za-z0-9]+$/);
    expect(a).not.toMatch(/[0O1lI]/);
    expect(a).not.toBe(b);
    expect(estJeton(a)).toBe(true);
    expect(estJeton("court")).toBe(false);
    expect(estJeton("CLI-YAW0004")).toBe(false);
  });

  test("lien personnel", () => {
    expect(lienSuivi(JETON, "https://joker-laverie.vercel.app")).toBe("https://joker-laverie.vercel.app/c/" + JETON);
  });

  test("une fiche garde son jeton, ou en reçoit un", () => {
    expect(avecJeton(fiche()).jeton).toBe(JETON);
    const sans = avecJeton(fiche({ jeton: undefined }), "Nouveau2345678901234567890");
    expect(sans.jeton).toBe("Nouveau2345678901234567890");
  });
});

describe("contenu de la fiche de suivi", () => {
  const commandes = [
    cmd("T-0010", [2026, 12, 10], { paiements: [{ montant: 1000, mode: "cash", ts: 1 }], heureRetrait: "2026-12-10T16:00:00.000Z", livraison: "recuperation", livraisonStatut: "pending" }),
    ...Array.from({ length: 12 }, (_, i) => cmd("T-00" + String(i).padStart(2, "0"), [2026, 11, 1 + i], { statut: "Récupéré", etape: "remis", paiementConfirme: true, remisLe: T(2026, 11, 2 + i) })),
  ];
  const entree = listeClients([fiche()], commandes, maintenant)[0];
  const contenu = contenuSuivi(entree, { paiement: { flooz: "+228 11", tmoney: "+228 22" }, maintenant });

  test("rien de privé : ni téléphone, ni adresse, ni note d'atelier, ni nom de famille", () => {
    const texte = JSON.stringify(contenu);
    expect(texte).not.toContain("90 00 00 04");
    expect(texte).not.toContain("Agoè");
    expect(texte).not.toContain("pharmacie");
    expect(texte).not.toContain("stylo");
    expect(texte).not.toContain("Mensah");
    expect(contenu.prenom).toBe("Yawa");
  });

  test("toutes les commandes en cours, puis les 10 dernières remises", () => {
    expect(contenu.commandes).toHaveLength(1 + MAX_REMISES);
    expect(contenu.commandes[0].id).toBe("T-0010");
    expect(contenu.ids).toEqual(contenu.commandes.map((c) => c.id));
    expect(contenu.commandes[1].id).toBe("T-0011");
  });

  test("étape, reste à payer, livraison, points, code de parrainage, numéros de paiement", () => {
    const c = contenu.commandes[0];
    expect(c.etape).toBe("lavage");
    expect(c.reste).toBe(2000);
    expect(c.articles).toBe("Lavage standard");
    expect(c.livraison).toEqual({ type: "recuperation", statut: "pending" });
    expect(c.heurePromise).toBe("2026-12-10T16:00:00.000Z");
    expect(contenu.commandes[1].reste).toBe(0);
    expect(contenu.points).toBe(120);
    expect(contenu.codeParrainage).toBe("CLI-YAW0004");
    expect(contenu.paiement).toEqual({ flooz: "+228 11", tmoney: "+228 22" });
  });

  test("aucune valeur undefined (Firestore les refuse)", () => {
    const parcourir = (v) => {
      if (v === undefined) throw new Error("undefined");
      if (v && typeof v === "object") Object.values(v).forEach(parcourir);
    };
    expect(() => parcourir(contenu)).not.toThrow();
  });

  test("l'empreinte ne change que si le contenu change", () => {
    const encore = contenuSuivi(listeClients([fiche()], commandes, maintenant)[0], { paiement: { flooz: "+228 11", tmoney: "+228 22" }, maintenant });
    expect(empreinte(encore)).toBe(empreinte(contenu));
    const autre = { ...contenu, points: 121 };
    expect(empreinte(autre)).not.toBe(empreinte(contenu));
  });
});

describe("fiches à mettre à jour", () => {
  const commandes = [cmd("T-0001", [2026, 12, 10], { codeClient: "CLI-YAW0004" })];

  test("seulement les clients avec un jeton, et seulement si le contenu a changé", () => {
    const sansJeton = fiche({ id: "cli_2", nom: "Kossi", tel: "91 11 11 11", codeClient: "CLI-KOS1111", jeton: undefined });
    const a = suivisAMettreAJour({ clients: [fiche(), sansJeton], commandes, maintenant });
    expect(a).toHaveLength(1);
    expect(a[0].jeton).toBe(JETON);
    expect(a[0].contenu.ids).toEqual(["T-0001"]);
    // Une fois l'empreinte enregistrée sur la fiche, plus rien à écrire.
    const apres = suivisAMettreAJour({ clients: [{ ...fiche(), suiviHash: a[0].hash }, sansJeton], commandes, maintenant });
    expect(apres).toHaveLength(0);
    // L'étape change : la fiche est à réécrire.
    const avance = suivisAMettreAJour({ clients: [{ ...fiche(), suiviHash: a[0].hash }], commandes: [{ ...commandes[0], etape: "pret", statut: "Prêt" }], maintenant });
    expect(avance).toHaveLength(1);
    expect(avance[0].contenu.commandes[0].etape).toBe("pret");
  });

  test("un avis reçu est marqué dans la fiche", () => {
    const remise = [{ ...commandes[0], etape: "remis", statut: "Récupéré" }];
    const s = suivisAMettreAJour({ clients: [fiche()], commandes: remise, avis: [{ id: "T-0001", note: 5 }], maintenant });
    expect(s[0].contenu.commandes[0].avisDonne).toBe(true);
  });
});

describe("avis du client", () => {
  test("recopié dans avisNote, sans toucher la note de l'atelier", () => {
    const c = cmd("T-0001", [2026, 12, 10], { etape: "remis", statut: "Récupéré" });
    const [maj] = avisACopier([c], [{ id: "T-0001", note: 4, commentaire: " Très bien ", creeLe: 1234 }]);
    expect(maj.avisNote).toBe(4);
    expect(maj.avisCommentaire).toBe("Très bien");
    expect(maj.avisLe).toBe(1234);
    expect(maj.note).toBe("Tache de stylo sur le col");
    expect(noteClient(maj)).toBe(4);
    expect(commentaireClient(maj)).toBe("Très bien");
    // Déjà recopié, commande inconnue ou note invalide : rien à faire.
    expect(avisACopier([maj], [{ id: "T-0001", note: 2 }])).toHaveLength(0);
    expect(avisACopier([c], [{ id: "T-9999", note: 5 }])).toHaveLength(0);
    expect(avisACopier([c], [{ id: "T-0001", note: 9 }])).toHaveLength(0);
  });

  test("Gestion → Avis lit les nouveaux et les anciens avis", () => {
    const nouveau = { ...cmd("T-0001", [2026, 12, 9]), avisNote: 2, avisCommentaire: "Trop long" };
    const ancien = { ...cmd("T-0002", [2026, 12, 8]), note: 5, commentaire: "Parfait" };
    const atelier = cmd("T-0003", [2026, 12, 7]);
    const avis = avisClients([nouveau, ancien, atelier], maintenant);
    expect(avis.map((a) => [a.id, a.note, a.commentaire])).toEqual([
      ["T-0001", 2, "Trop long"],
      ["T-0002", 5, "Parfait"],
    ]);
  });

  test("un cadeau donné garde la note de l'atelier et l'avis", () => {
    const c = { ...cmd("T-0001", [2026, 12, 9]), avisNote: 5 };
    const { cmdMaj } = appliquerCadeau({ points: 100 }, c, { pts: 50, label: "Lessive offerte" }, "10 déc.");
    expect(cmdMaj.avisNote).toBe(5);
    expect(cmdMaj.note).toContain("Tache de stylo");
  });

  test("horodatage Firestore ou nombre", () => {
    expect(msDe(42)).toBe(42);
    expect(msDe({ toMillis: () => 7 })).toBe(7);
    expect(msDe({ seconds: 2 })).toBe(2000);
    expect(msDe(null)).toBe(0);
  });
});

describe("demandes de l'appli client", () => {
  const tarifs = [
    { id: 1, label: "Lavage standard", prix: 600, type: "kg" },
    { id: 4, label: "Pressing veste", prix: 1500, type: "unite" },
  ];

  test("le panier reprend les prix de la boutique, pas ceux envoyés", () => {
    const p = panierPropre(
      [
        { tarifId: 1, poids: "3,5", prix: 1 },
        { tarifId: 4, qte: "2", label: "Faux" },
        { tarifId: 99, qte: 1 },
      ],
      tarifs
    );
    expect(p).toEqual([
      { tarifId: 1, label: "Lavage standard", prix: 600, type: "kg", poids: 3.5, qte: 1 },
      { tarifId: 4, label: "Pressing veste", prix: 1500, type: "unite", poids: 0, qte: 2 },
    ]);
  });

  test("demande de ramassage : champs attendus par les règles, total estimé avec les frais", () => {
    const d = demandeRamassage({ nom: " Ama ", tel: "90 11 22 33", adresse: "Adidogomé", panier: [{ tarifId: 1, poids: "2" }], codeParrain: "cli-yaw0004", source: "reseaux", numero: "RAM-1234" }, tarifs);
    expect(d).toEqual({
      type: "ramassage",
      numero: "RAM-1234",
      nom: "Ama",
      tel: "90 11 22 33",
      adresse: "Adidogomé",
      panier: [{ tarifId: 1, label: "Lavage standard", prix: 600, type: "kg", poids: 2, qte: 1 }],
      totalEstime: 1700,
      codeParrain: "CLI-YAW0004",
      codeClient: "",
      source: "reseaux",
      statut: "nouvelle",
    });
    expect(manqueDemande(d)).toBeNull();
    expect(manqueDemande({ ...d, tel: "12" })).toMatch(/téléphone/);
    expect(manqueDemande({ ...d, panier: [] })).toMatch(/service/);
  });

  test("demande de livraison", () => {
    const d = demandeLivraison({ commandeId: "T-0001", livraison: "les-deux", nom: "Yawa", tel: "90000004", adresse: "Agoè", numero: "LIV-1000" });
    expect(d.type).toBe("livraison");
    expect(d.livraison).toBe("les-deux");
    expect(d.panier).toEqual([]);
    expect(manqueDemande(d)).toBeNull();
  });

  test("ouvertes, la plus ancienne d'abord", () => {
    const l = demandesOuvertes([
      { id: "b", statut: "nouvelle", creeLe: 20 },
      { id: "a", statut: "nouvelle", creeLe: { seconds: 0.01 } },
      { id: "c", statut: "traitee", creeLe: 1 },
    ]);
    expect(l.map((d) => d.id)).toEqual(["a", "b"]);
  });

  test("position GPS", () => {
    expect(lienCarte("https://maps.google.com/?q=6.21,1.18 (±12m)")).toBe("https://maps.google.com/?q=6.21,1.18");
    expect(lienCarte("Agoè")).toBeNull();
  });

  test("dépôt pré-rempli : client retrouvé par son téléphone, articles et ramassage", () => {
    const clients = [fiche()];
    const d = demandeRamassage({ nom: "Yawa", tel: "+228 90000004", adresse: "Agoè", panier: [{ tarifId: 1, poids: "4" }, { tarifId: 4, qte: 3 }], codeParrain: "CLI-AAA0000" }, tarifs);
    const p = depuisDemande(d, { clients, tarifs });
    expect(p.existant.id).toBe("cli_1");
    expect(p.nom).toBe("Yawa Mensah");
    expect(p.codeParrain).toBe("");
    expect(p.livraison).toBe("depot");
    expect(p.adresse).toBe("Agoè");
    expect(p.lignes.map((l) => [l.label, l.poids, l.qte])).toEqual([
      ["Lavage standard", "4", "1"],
      ["Pressing veste", "", "3"],
    ]);
    const inconnu = depuisDemande({ ...d, tel: "93 33 33 33", nom: "Ama" }, { clients, tarifs });
    expect(inconnu.existant).toBeNull();
    expect(inconnu.nom).toBe("Ama");
    expect(inconnu.codeParrain).toBe("CLI-AAA0000");
  });

  test("la commande créée depuis la demande attend la pesée et le ramassage", () => {
    const p = depuisDemande(demandeRamassage({ nom: "Ama", tel: "93333333", adresse: "Agoè", panier: [{ tarifId: 1, poids: "4" }] }, tarifs), { clients: [], tarifs });
    const c = construireCommande({ id: "T-0100", client: { nom: p.nom, tel: p.tel, codeClient: "CLI-AMA3333" }, lignes: p.lignes, nbPieces: 10, delai: "demain", livraison: p.livraison, adresse: p.adresse, fraisLiv: p.fraisLiv, remisePct: 0, paiement: { type: "retrait" }, maintenant });
    expect(c.total).toBe(2900);
    expect(c.poidsStatut).toBe("estimated");
    expect(c.livraisonStatut).toBe("pending");
  });

  test("livraison acceptée : frais ajoutés au total, paiements gardés", () => {
    const c = cmd("T-0001", [2026, 12, 9], { etape: "pret", statut: "Prêt", paiements: [{ montant: 3000, mode: "cash", ts: 1 }], paiementConfirme: true });
    const maj = commandeAvecLivraison(c, { livraison: "recuperation", adresse: "Agoè, maison bleue" }, "Sara");
    expect(maj.livraison).toBe("recuperation");
    expect(maj.adresse).toBe("Agoè, maison bleue");
    expect(maj.livraisonStatut).toBe("pending");
    expect(maj.total).toBe(3500);
    expect(resteAPayer(maj)).toBe(500);
    expect(maj.note).toBe("Tache de stylo sur le col");
  });

  test("demande fermée : seuls les champs de suivi sont écrits", () => {
    expect(demandeFermee({ id: "d1", nom: "Ama", creeLe: 5 }, "traitee", { par: "Sara", commandeId: "T-0100", ts: 9 })).toEqual({ id: "d1", statut: "traitee", traiteePar: "Sara", traiteeLe: 9, commandeId: "T-0100" });
  });
});

describe("prix pour les clients : lavage, express, pressing", () => {
  const tarifs = [
    { id: 1, label: "Lavage standard, séchage", prix: 600, type: "kg" },
    { id: 2, label: "Lavage, Séchage et Repassage", prix: 800, type: "kg" },
    { id: 3, label: "Pressing veste complet", prix: 1500, type: "unite" },
    { id: 4, label: "Service Xpress", prix: 200, type: "kg" },
    { id: 5, label: "repassage chemise", prix: 300, type: "unite" },
  ];

  test("le Xpress est reconnu, pas le pressing", () => {
    expect(estExpress({ label: "Service Xpress" })).toBe(true);
    expect(estExpress({ label: "Lavage express" })).toBe(true);
    expect(estExpress({ label: "Pressing veste complet" })).toBe(false);
  });

  test("lavage au kilo d'abord, express à part, pressing ensuite", () => {
    const r = rangerTarifs(tarifs);
    expect(r.lavage.map((t) => t.id)).toEqual([1, 2]);
    expect(r.express.id).toBe(4);
    expect(r.pressing.map((t) => t.id)).toEqual([3, 5]);
  });

  test("l'option express ajoute le même poids que le lavage", () => {
    const p = panierPropre(panierDemande({ 1: "3", 2: "1.5", 5: "2" }, tarifs, true), tarifs);
    expect(p.find((l) => l.tarifId === 4)).toMatchObject({ poids: 4.5, prix: 200, type: "kg" });
    expect(p).toHaveLength(4);
  });

  test("jamais d'express seul, même si on l'envoie directement", () => {
    expect(panierDemande({ 5: "2" }, tarifs, true).some((l) => String(l.tarifId) === "4")).toBe(false);
    expect(panierDemande({ 4: "3" }, tarifs, false)).toEqual([]);
    expect(panierPropre([{ tarifId: 4, poids: "5" }, { tarifId: 3, qte: 1 }], tarifs).map((l) => l.tarifId)).toEqual([3]);
    // Pas plus de kilos d'express que de kilos de lavage.
    expect(panierPropre([{ tarifId: 1, poids: "2" }, { tarifId: 4, poids: "9" }], tarifs)[1].poids).toBe(2);
  });

  test("sans tarif express, rien ne change", () => {
    const sans = tarifs.filter((t) => t.id !== 4);
    expect(rangerTarifs(sans).express).toBe(null);
    expect(panierDemande({ 1: "2" }, sans, true)).toEqual([{ tarifId: "1", poids: "2", qte: "2" }]);
  });
});
