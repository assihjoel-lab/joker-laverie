import { etatBoutique, apresFermeture } from "../metier/horaires";
import { donneesDemo } from "../data/donneesDemo";
import { estJeton } from "../metier/suivi";

const le = (j, h, m = 0) => new Date(2026, 11, j, h, m); // 5 déc. 2026 = samedi, 6 = dimanche, 10 = jeudi, 11 = vendredi

describe("boutique ouverte ou fermée", () => {
  test("lundi – vendredi : 9 h – 19 h", () => {
    expect(etatBoutique(null, le(10, 8, 30))).toMatchObject({ ouvert: false, detail: "Ouvre aujourd'hui à 9 h" });
    expect(etatBoutique(null, le(10, 9))).toMatchObject({ ouvert: true, detail: "Jusqu'à 19 h" });
    expect(etatBoutique(null, le(10, 18, 59)).ouvert).toBe(true);
    expect(etatBoutique(null, le(10, 19))).toMatchObject({ ouvert: false, detail: "Ouvre demain à 9 h" });
    expect(etatBoutique(null, le(11, 19)).detail).toBe("Ouvre demain à 8 h"); // vendredi soir → samedi
  });
  test("samedi : 8 h – 13 h, puis fermé jusqu'à lundi", () => {
    expect(etatBoutique(null, le(5, 7, 30)).detail).toBe("Ouvre aujourd'hui à 8 h");
    expect(etatBoutique(null, le(5, 12, 59))).toMatchObject({ ouvert: true, detail: "Jusqu'à 13 h" });
    expect(etatBoutique(null, le(5, 13))).toMatchObject({ ouvert: false, detail: "Ouvre lundi à 9 h" });
  });
  test("dimanche : fermé toute la journée", () => {
    expect(etatBoutique(null, le(6, 10))).toMatchObject({ ouvert: false, texte: "Fermé", detail: "Ouvre demain à 9 h" });
  });
  test("fin de journée pour le rappel de caisse", () => {
    expect(apresFermeture(le(10, 18))).toBe(false);
    expect(apresFermeture(le(10, 19))).toBe(true);
    expect(apresFermeture(le(5, 13, 30))).toBe(true);
    expect(apresFermeture(le(6, 10))).toBe(true);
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
