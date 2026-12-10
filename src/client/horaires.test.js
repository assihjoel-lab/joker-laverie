import { etatBoutique } from "./horaires";
import { donneesDemo } from "../data/donneesDemo";
import { estJeton } from "../metier/suivi";

const le = (j, h, m = 0) => new Date(2026, 11, j, h, m); // 6 déc. 2026 = dimanche

describe("boutique ouverte ou fermée", () => {
  test("semaine : 7 h – 20 h", () => {
    expect(etatBoutique(null, le(10, 6, 30))).toMatchObject({ ouvert: false, detail: "Ouvre aujourd'hui à 7 h" });
    expect(etatBoutique(null, le(10, 7))).toMatchObject({ ouvert: true, detail: "Jusqu'à 20 h" });
    expect(etatBoutique(null, le(10, 20))).toMatchObject({ ouvert: false, detail: "Ouvre demain à 7 h" });
  });
  test("dimanche : 8 h – 14 h, et samedi soir annonce l'ouverture de dimanche", () => {
    expect(etatBoutique(null, le(6, 13, 59)).ouvert).toBe(true);
    expect(etatBoutique(null, le(6, 14)).detail).toBe("Ouvre demain à 7 h");
    expect(etatBoutique(null, le(5, 21)).detail).toBe("Ouvre demain à 8 h");
  });
  test("fermé par le gérant, avec son message", () => {
    expect(etatBoutique({ ouvert: false, message: "Coupure de courant" }, le(10, 10))).toEqual({ ouvert: false, texte: "Fermé pour le moment", detail: "Coupure de courant" });
  });
});

describe("démo de l'appli client", () => {
  const d = donneesDemo(new Date(2026, 11, 10, 15));
  test("chaque habitué a son lien et sa fiche de suivi, l'ancien client pas encore", () => {
    const clients = Object.values(d.clients);
    const avecLien = clients.filter((c) => estJeton(c.jeton));
    expect(avecLien.length).toBe(clients.length - 1);
    avecLien.forEach((c) => {
      expect(d.suivi[c.jeton]).toBeTruthy();
      expect(c.suiviHash).toBeTruthy();
    });
    expect(JSON.stringify(d.suivi)).not.toContain("+228 90");
  });
  test("deux demandes en attente et un avis déjà recopié dans sa commande", () => {
    expect(Object.values(d.demandes).map((x) => x.type).sort()).toEqual(["livraison", "ramassage"]);
    const [a] = Object.values(d.avis);
    expect(d.commandes[a.id].avisNote).toBe(4);
  });
});
