import {
  listeClients,
  filtrerClients,
  clientsAbsents,
  pointsAjustes,
  nouvelleFiche,
  cadeauPropre,
  avisClients,
  resumeAvis,
  commandesDePeriode,
  chercherCommandes,
  totauxFactures,
  jourDeCommande,
  statutPromo,
  promoPropre,
} from "./clientele";
import { promoActive } from "./calculs";
import { niveauStock, mouvementStock, mouvementsDe, valeurStock, produitPropre } from "./stock";
import { remarquesDe } from "../employe/CarteCommande";
import { appliquerCadeau } from "./commandes";
import { commandeModifiee } from "./gestion";

const T = (a, m, j, h = 10) => new Date(a, m - 1, j, h).getTime();
const maintenant = new Date(2026, 11, 5, 18);

const cmd = (id, client, tel, jour, extra = {}) => ({
  id,
  client,
  tel,
  date: "x",
  createdAt: T(...jour),
  total: 2000,
  statut: "Récupéré",
  etape: "remis",
  paiements: [],
  ...extra,
});

describe("liste des clients", () => {
  const clients = [
    { id: "cli_1", nom: "Ama Koffi", tel: "90 11 22 33", codeClient: "CLI-AMA2233", points: 120, totalDepense: 9000, commandes: [{ id: "JK-001" }] },
    { id: "cli_2", nom: "Kossi", tel: "—", codeClient: "CLI-KOS0000", points: 10 },
  ];
  const commandes = [
    cmd("JK-001", "Ama Koffi", "90112233", [2026, 10, 1]),
    cmd("JK-005", "Ama K.", "+228 90 11 22 33", [2026, 11, 20]),
    cmd("JK-006", "Kossi", "", [2026, 12, 4], { statut: "En cours", etape: "lavage" }),
    cmd("JK-007", "Yawa", "91000000", [2026, 9, 2], { total: 1500 }),
    cmd("JK-008", "yawa ", "", [2026, 9, 10], { total: 500 }),
  ];
  const liste = listeClients(clients, commandes, maintenant);
  const de = (nom) => liste.find((e) => e.nom === nom);

  test("relie les commandes à la fiche (historique, code, téléphone, nom)", () => {
    expect(de("Ama Koffi").commandes.map((c) => c.id)).toEqual(["JK-005", "JK-001"]);
    expect(de("Kossi").commandes.map((c) => c.id)).toEqual(["JK-006"]);
    expect(de("Ama Koffi").derniereVisite).toBe("2026-11-20");
  });

  test("le total dépensé vient de la fiche, sinon des commandes", () => {
    expect(de("Ama Koffi").totalDepense).toBe(9000);
    const yawa = de("Yawa");
    expect(yawa.fiche).toBeNull();
    expect(yawa.commandes).toHaveLength(2);
    expect(yawa.totalDepense).toBe(2000);
  });

  test("linge en cours et tri par dernière visite", () => {
    expect(de("Kossi").enCours).toBe(1);
    expect(liste.map((e) => e.nom)).toEqual(["Kossi", "Ama Koffi", "Yawa"]);
  });

  test("recherche par nom, téléphone ou code", () => {
    expect(filtrerClients(liste, "ama").map((e) => e.nom)).toEqual(["Ama Koffi"]);
    expect(filtrerClients(liste, "2233").map((e) => e.nom)).toEqual(["Ama Koffi"]);
    expect(filtrerClients(liste, "cli-kos").map((e) => e.nom)).toEqual(["Kossi"]);
    expect(filtrerClients(liste, "")).toHaveLength(3);
  });

  test("clients absents depuis 30 jours, sans linge en cours", () => {
    const abs = clientsAbsents(liste, 30, maintenant);
    expect(abs.map((e) => e.nom)).toEqual(["Yawa"]);
    expect(abs[0].absentDepuis).toBe(86);
  });

  test("fiche à créer pour un client sans fiche", () => {
    const f = nouvelleFiche(de("Yawa"), "5 déc.", 42);
    expect(f.id).toBe("cli_42");
    expect(f.tel).toBe("91000000");
    expect(f.codeClient).toBe("CLI-YAW0000");
    expect(f.commandes.map((h) => h.id)).toEqual(["JK-008", "JK-007"]);
  });
});

describe("fidélité", () => {
  test("ajuster les points garde la raison dans l'historique", () => {
    const f = pointsAjustes({ id: "c", points: 50, historique: [{ pts: 5 }] }, 20, "Geste commercial", "5 déc.");
    expect(f.points).toBe(70);
    expect(f.historique[0]).toEqual({ date: "5 déc.", pts: 20, desc: "Geste commercial" });
    expect(f.historique).toHaveLength(2);
  });

  test("le solde ne descend pas sous 0", () => {
    const f = pointsAjustes({ id: "c", points: 30 }, -50, "Erreur", "5 déc.");
    expect(f.points).toBe(0);
    expect(f.historique[0].pts).toBe(-30);
  });

  test("cadeau propre (remise, livraison, simple)", () => {
    expect(cadeauPropre({ label: " Lavage offert ", pts: "100", emoji: "🧺" }, 7)).toEqual({ id: "r_7", label: "Lavage offert", desc: "", pts: 100, emoji: "🧺", color: "#1A3EBD" });
    expect(cadeauPropre({ id: "r1", label: "-20 %", pts: 50, type: "remise", valeur: "20" })).toMatchObject({ id: "r1", type: "remise", valeur: 20 });
    expect(cadeauPropre({ label: "Livraison", pts: 30, type: "livraison" }).type).toBe("livraison");
  });
});

describe("promotions", () => {
  test("statut selon les dates et l'interrupteur", () => {
    const j = "2026-12-05";
    expect(statutPromo({ actif: true }, j)).toBe("active");
    expect(statutPromo({ actif: "true", dateDebut: "2026-12-01", dateFin: "2026-12-05" }, j)).toBe("active");
    expect(statutPromo({ actif: true, dateDebut: "2026-12-10" }, j)).toBe("a_venir");
    expect(statutPromo({ actif: true, dateFin: "2026-12-04" }, j)).toBe("finie");
    expect(statutPromo({ actif: false }, j)).toBe("arretee");
    // même règle que la remise appliquée au dépôt
    const promos = [{ id: "a", actif: true, dateFin: "2026-12-04", remise: 20 }, { id: "b", actif: true, remise: 10 }];
    expect(promoActive(promos, j).id).toBe(promos.find((p) => statutPromo(p, j) === "active").id);
  });
  test("promo propre", () => {
    expect(promoPropre({ label: " Noël ", remise: "15", dateFin: "2026-12-31" }, "5 déc.", 77)).toEqual({
      id: "77",
      label: "Noël",
      remise: 15,
      cible: "tous",
      dateDebut: "",
      dateFin: "2026-12-31",
      actif: true,
      createdAt: "5 déc.",
    });
    expect(promoPropre({ id: "x", label: "A", remise: 500, actif: false, createdAt: "1 nov." }, "5 déc.")).toMatchObject({ id: "x", remise: 100, actif: false, createdAt: "1 nov." });
  });
});

describe("avis clients", () => {
  const commandes = [
    { id: "A", client: "Ama", note: 5, commentaire: " Top ", createdAt: T(2026, 12, 1) },
    { id: "B", client: "Kossi", note: 3, createdAt: T(2026, 12, 3) },
    { id: "C", client: "Yawa", note: "Attention tache sur la robe", createdAt: T(2026, 12, 4) },
    { id: "D", client: "Afi", createdAt: T(2026, 12, 4) },
  ];
  test("seules les notes en nombre sont des avis", () => {
    const avis = avisClients(commandes, maintenant);
    expect(avis.map((a) => a.id)).toEqual(["B", "A"]);
    expect(avis[1].commentaire).toBe("Top");
  });
  test("moyenne et répartition", () => {
    const r = resumeAvis(avisClients(commandes, maintenant));
    expect(r).toEqual({ n: 2, moyenne: 4, parNote: { 5: 1, 4: 0, 3: 1, 2: 0, 1: 0 } });
    expect(resumeAvis([]).moyenne).toBe(0);
  });
  test("une note-avis n'est pas une consigne d'atelier et reste intacte", () => {
    expect(remarquesDe({ note: 5, panier: [] })).toEqual([]);
    expect(remarquesDe({ note: "Fragile", panier: [] })).toEqual(["Fragile"]);
    const { cmdMaj } = appliquerCadeau({ points: 200 }, { total: 3000, note: 4 }, { id: "r", label: "Cadeau", pts: 100 }, "5 déc.");
    expect(cmdMaj.note).toBe(4);
    const c = { id: "M", client: "Ama", tel: "", note: 5, panier: [{ tarifId: 1, label: "Lavage", prix: 1000, type: "kg", poids: 2, qte: 1 }], total: 2000, paiements: [] };
    const champs = { client: "Ama", tel: "", note: undefined, lignes: c.panier, livraison: null, adresse: "", frais: "0", remisePct: "0" };
    expect(commandeModifiee(c, champs, "Gérant").commande.note).toBe(5);
  });
});

describe("factures", () => {
  const commandes = [
    cmd("JK-010", "Ama", "90112233", [2026, 12, 5, 9], { paiements: [{ montant: 2000, mode: "cash", ts: T(2026, 12, 5) }], paiementConfirme: true }),
    cmd("JK-009", "Kossi", "", [2026, 12, 1]),
    cmd("JK-008", "Yawa", "", [2026, 11, 28], { codeClient: "CLI-YAW1234" }),
    cmd("JK-002", "Afi", "", [2026, 10, 3]),
    { id: "JK-001", client: "Vieux", date: "2 déc.", total: 1000, paiementConfirme: true },
  ];
  test("jour d'une ancienne commande sans createdAt", () => {
    expect(jourDeCommande(commandes[4], maintenant)).toBe("2026-12-02");
  });
  test("par période, les plus récentes d'abord", () => {
    expect(commandesDePeriode(commandes, "jour", maintenant).map((c) => c.id)).toEqual(["JK-010"]);
    expect(commandesDePeriode(commandes, "semaine", maintenant).map((c) => c.id)).toEqual(["JK-010", "JK-001", "JK-009"]);
    expect(commandesDePeriode(commandes, "mois", maintenant).map((c) => c.id)).toEqual(["JK-010", "JK-001", "JK-009"]);
    expect(commandesDePeriode(commandes, "tout", maintenant)).toHaveLength(5);
  });
  test("recherche par nom, ticket, téléphone ou code", () => {
    expect(chercherCommandes(commandes, "kossi").map((c) => c.id)).toEqual(["JK-009"]);
    expect(chercherCommandes(commandes, "jk-01").map((c) => c.id)).toEqual(["JK-010"]);
    expect(chercherCommandes(commandes, "2233").map((c) => c.id)).toEqual(["JK-010"]);
    expect(chercherCommandes(commandes, "yaw1234").map((c) => c.id)).toEqual(["JK-008"]);
  });
  test("totaux : montant, payé, reste", () => {
    expect(totauxFactures(commandes.slice(0, 2))).toEqual({ nb: 2, total: 4000, paye: 2000, reste: 2000 });
  });
});

describe("stock", () => {
  test("niveaux", () => {
    expect(niveauStock({ stock: 1, seuil: 2 })).toBe("bas");
    expect(niveauStock({ stock: 3, seuil: 2 })).toBe("moyen");
    expect(niveauStock({ stock: 10, seuil: 2 })).toBe("ok");
    expect(niveauStock({ stock: 0, seuil: 0 })).toBe("vide");
  });
  test("produit propre", () => {
    expect(produitPropre({ nom: " Omo ", stock: "2,5", seuil: "1", prix: "1500", unite: "kg", categorie: "Lessive", emoji: "🧴" }, 9)).toEqual({
      id: "prod_9",
      nom: "Omo",
      stock: 2.5,
      seuil: 1,
      prix: 1500,
      unite: "kg",
      categorie: "Lessive",
      emoji: "🧴",
    });
  });
  test("entrée et sortie (jamais sous 0)", () => {
    const p = { id: "p1", nom: "Omo", unite: "kg", stock: 2 };
    const e = mouvementStock(p, { type: "entree", qte: "1.5", note: " achat " }, "Gérant", T(2026, 12, 5, 9));
    expect(e.produit.stock).toBe(3.5);
    expect(e.mvt).toMatchObject({ produitId: "p1", produitNom: "Omo", type: "entree", qte: 1.5, stockAvant: 2, stockApres: 3.5, note: "achat", employeNom: "Gérant", unite: "kg" });
    const s = mouvementStock(p, { type: "sortie", qte: 5 }, "Sara", T(2026, 12, 5, 9));
    expect(s.produit.stock).toBe(0);
    expect(s.mvt.stockApres).toBe(0);
  });
  test("historique trié et valeur du stock", () => {
    const mv = [{ id: "a", produitId: "p1", ts: 1 }, { id: "b", produitId: "p2", ts: 3 }, { id: "c", produitId: "p1", ts: 2 }];
    expect(mouvementsDe(mv).map((m) => m.id)).toEqual(["b", "c", "a"]);
    expect(mouvementsDe(mv, "p1").map((m) => m.id)).toEqual(["c", "a"]);
    expect(valeurStock([{ stock: 2, prix: 1500 }, { stock: 4 }, { stock: 1.5, prix: 1000 }])).toBe(4500);
  });
});
