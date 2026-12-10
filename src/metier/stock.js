// Stock des produits (lessive, sacs…) : niveaux, entrées et sorties, sans écran.
// Mêmes champs que l'ancien écran : produits { nom, categorie, unite, stock, seuil, emoji, prix }
// et mouvements (collection stockMvts) { produitId, produitNom, type, qte, unite, stockAvant, stockApres, note, employeNom, date, heure, ts }.
import { dateCourte, heure } from "./format";

export const CATEGORIES_STOCK = ["Lessive", "Assouplissant", "Produit taches", "Sacs", "Emballage", "Matériel", "Autre"];
export const UNITES_STOCK = ["kg", "L", "ml", "unité(s)", "rouleau(x)", "pièce(s)"];
export const EMOJIS_STOCK = ["🧴", "🧺", "🛍️", "📦", "🧻", "🪣", "💧", "🫧", "🧹", "✂️", "🔧", "📋"];

const nombre = (v) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return isNaN(n) ? 0 : n;
};

// "bas" : sous le seuil d'alerte (comme les alertes de l'accueil) ; "vide" : plus rien, sans seuil ;
// "moyen" : moins de deux fois le seuil ; "ok" sinon.
export function niveauStock(p) {
  const s = nombre(p.stock);
  const seuil = nombre(p.seuil);
  if (seuil > 0 && s <= seuil) return "bas";
  if (s <= 0) return "vide";
  if (seuil > 0 && s <= 2 * seuil) return "moyen";
  return "ok";
}

// Produit tel qu'il est enregistré, à partir du formulaire.
export function produitPropre(form, ts = Date.now()) {
  return {
    ...form,
    id: form.id || "prod_" + ts,
    nom: String(form.nom || "").trim(),
    categorie: form.categorie || "Autre",
    unite: form.unite || "unité(s)",
    emoji: form.emoji || "📦",
    stock: Math.max(0, nombre(form.stock)),
    seuil: Math.max(0, nombre(form.seuil)),
    prix: Math.max(0, Math.round(nombre(form.prix))),
  };
}

// Entrée ("entree") ou sortie ("sortie") de stock. Le stock ne descend pas sous 0.
export function mouvementStock(produit, { type, qte, note }, par, ts = Date.now()) {
  const q = Math.abs(nombre(qte));
  const avant = nombre(produit.stock);
  const apres = type === "entree" ? avant + q : Math.max(0, avant - q);
  const arrondi = (n) => Math.round(n * 1000) / 1000;
  return {
    produit: { ...produit, stock: arrondi(apres) },
    mvt: {
      id: "mvt_" + ts,
      produitId: String(produit.id),
      produitNom: produit.nom,
      type: type === "entree" ? "entree" : "sortie",
      qte: q,
      unite: produit.unite,
      stockAvant: avant,
      stockApres: arrondi(apres),
      note: String(note || "").trim(),
      employeNom: par,
      date: dateCourte(new Date(ts)),
      heure: heure(ts),
      ts,
    },
  };
}

// Mouvements, les plus récents d'abord (d'un seul produit si `produitId` est donné).
export function mouvementsDe(stockMvts, produitId) {
  return (stockMvts || [])
    .filter((m) => produitId === undefined || String(m.produitId) === String(produitId))
    .slice()
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

// Valeur du stock (stock × prix unitaire), pour les produits qui ont un prix.
export function valeurStock(produits) {
  return Math.round((produits || []).reduce((s, p) => s + (nombre(p.prix) > 0 ? nombre(p.prix) * nombre(p.stock) : 0), 0));
}
