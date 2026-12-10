// Stock (gérant) : produits avec stock et seuil d'alerte, entrées et sorties, historique.
// Mêmes collections que l'ancien écran : "produits" et "stockMvts".
import { useState } from "react";
import { useEspace, Bouton, Carte, Champ, Compteur, Feuille, Ligne, Puce, Titre, Vide } from "../employe/ui";
import { niveauStock, produitPropre, mouvementsDe, valeurStock, CATEGORIES_STOCK, UNITES_STOCK, EMOJIS_STOCK } from "../metier/stock";
import { stockBas } from "../metier/gestion";
import { francs, fmt } from "../metier/format";

const TEXTE_NIVEAU = { bas: "⚠️ Stock bas", vide: "Épuisé", moyen: "Bientôt bas", ok: "" };

function quantite(n) {
  return fmt(Math.round((Number(n) || 0) * 100) / 100);
}

export default function Stock({ onRetour }) {
  const { produits, stockMvts } = useEspace();
  const [vue, setVue] = useState("produits");
  const [edition, setEdition] = useState(null); // {} = nouveau produit
  const [mouvement, setMouvement] = useState(null); // { produit, type }

  const liste = [...(produits || [])].sort((a, b) => {
    const rang = { bas: 0, vide: 1, moyen: 2, ok: 3 };
    return rang[niveauStock(a)] - rang[niveauStock(b)] || String(a.nom).localeCompare(String(b.nom));
  });
  const bas = stockBas(produits);
  const valeur = valeurStock(produits);
  const historique = mouvementsDe(stockMvts).slice(0, 100);

  return (
    <>
      <Titre
        onRetour={onRetour}
        action={
          <Bouton petit style={{ width: "auto" }} onClick={() => setEdition({})}>
            ➕ Produit
          </Bouton>
        }
      >
        Stock
      </Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <div className="ej-chiffres" style={{ marginBottom: 14 }}>
          <div className="ej-chiffre">
            <b>{liste.length}</b>
            <span>Produits</span>
          </div>
          <div className="ej-chiffre">
            <b className={bas.length ? "ej-rouge" : "ej-vert"}>{bas.length}</b>
            <span>À racheter</span>
          </div>
          <div className="ej-chiffre">
            <b style={{ fontSize: 18, lineHeight: "31px" }}>{valeur ? francs(valeur) : "—"}</b>
            <span>Valeur</span>
          </div>
        </div>

        <div className="ej-onglets" role="tablist">
          <button type="button" role="tab" aria-selected={vue === "produits"} className={`ej-onglet ${vue === "produits" ? "on" : ""}`} onClick={() => setVue("produits")}>
            📦 Produits
          </button>
          <button type="button" role="tab" aria-selected={vue === "historique"} className={`ej-onglet ${vue === "historique" ? "on" : ""}`} onClick={() => setVue("historique")}>
            📋 Entrées et sorties
          </button>
        </div>

        {vue === "produits" && (
          <>
            {liste.length === 0 && <Vide icone="📦">Aucun produit. Ajoutez la lessive, l'assouplissant, les sacs… pour être prévenu avant d'en manquer.</Vide>}
            {liste.map((p) => {
              const niv = niveauStock(p);
              const seuil = Number(p.seuil) || 0;
              const pct = seuil > 0 ? Math.min(100, Math.round(((Number(p.stock) || 0) / (seuil * 3)) * 100)) : 100;
              const dernier = mouvementsDe(stockMvts, p.id)[0];
              return (
                <Carte key={p.id} className={niv === "bas" ? "alerte" : ""}>
                  <div className="ej-tache">
                    <span className="ico" aria-hidden="true">
                      {p.emoji || "📦"}
                    </span>
                    <button type="button" className="ej-lien-ligne" style={{ flex: 1, minWidth: 0 }} onClick={() => setEdition(p)}>
                      <p className="ej-gras">{p.nom}</p>
                      <p className="ej-petit ej-doux">
                        {p.categorie}
                        {seuil > 0 ? ` · alerte à ${quantite(seuil)} ${p.unite}` : ""}
                        {Number(p.prix) > 0 ? ` · ${francs(p.prix)}/${p.unite}` : ""}
                      </p>
                      {TEXTE_NIVEAU[niv] && <p className={`ej-petit ${niv === "moyen" ? "ej-orange" : "ej-rouge"} ej-gras`}>{TEXTE_NIVEAU[niv]}</p>}
                    </button>
                    <div className={`ej-stock-chiffre ${niv}`}>
                      <b>{quantite(p.stock)}</b>
                      <span className="ej-petit ej-doux">{p.unite}</span>
                    </div>
                  </div>
                  {seuil > 0 && (
                    <div className={`ej-jauge ${niv}`}>
                      <span style={{ width: pct + "%" }} />
                    </div>
                  )}
                  {dernier && (
                    <p className="ej-petit ej-doux" style={{ margin: "4px 0 8px" }}>
                      Dernier mouvement : {dernier.type === "entree" ? "📥 +" : "📤 −"}
                      {quantite(dernier.qte)} le {dernier.date} {dernier.heure || ""} ({dernier.employeNom || "—"})
                    </p>
                  )}
                  <div className="ej-rangee" style={{ marginTop: 8 }}>
                    <Bouton variante="vert" petit onClick={() => setMouvement({ produit: p, type: "entree" })}>
                      📥 Entrée
                    </Bouton>
                    <Bouton variante="secondaire" petit onClick={() => setMouvement({ produit: p, type: "sortie" })}>
                      📤 Sortie
                    </Bouton>
                  </div>
                </Carte>
              );
            })}
          </>
        )}

        {vue === "historique" && (
          <>
            {historique.length === 0 && <Vide icone="📋">Aucune entrée ni sortie enregistrée.</Vide>}
            {historique.map((m) => {
              const entree = m.type === "entree";
              return (
                <Carte key={m.id}>
                  <div className="ej-tache">
                    <span className="ico" aria-hidden="true">
                      {entree ? "📥" : "📤"}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p className="ej-gras">{m.produitNom}</p>
                      <p className="ej-petit ej-doux">
                        {m.date} {m.heure || ""} · {m.employeNom || "—"}
                        {m.type === "auto" ? " · automatique" : ""}
                      </p>
                      {m.stockAvant !== undefined && (
                        <p className="ej-petit ej-doux">
                          {quantite(m.stockAvant)} → {quantite(m.stockApres)} {m.unite || ""}
                        </p>
                      )}
                      {m.note && <p className="ej-petit">📝 {m.note}</p>}
                    </div>
                    <b className={entree ? "ej-vert" : "ej-rouge"} style={{ whiteSpace: "nowrap" }}>
                      {entree ? "+" : "−"}
                      {quantite(m.qte)} {m.unite || ""}
                    </b>
                  </div>
                </Carte>
              );
            })}
          </>
        )}
      </div>

      {edition && <FeuilleProduit existant={edition.id ? edition : null} onFermer={() => setEdition(null)} />}
      {mouvement && <FeuilleMouvement produit={mouvement.produit} typeInitial={mouvement.type} onFermer={() => setMouvement(null)} />}
    </>
  );
}

const NOTES = { entree: ["Achat au marché", "Livraison fournisseur"], sortie: ["Utilisé à l'atelier", "Vendu à un client", "Perdu / abîmé"] };

function FeuilleMouvement({ produit, typeInitial, onFermer }) {
  const { actions } = useEspace();
  const [type, setType] = useState(typeInitial);
  const [qte, setQte] = useState("1");
  const [note, setNote] = useState("");
  const q = parseFloat(String(qte).replace(",", ".")) || 0;
  const avant = Number(produit.stock) || 0;
  const apres = type === "entree" ? avant + q : Math.max(0, avant - q);

  return (
    <Feuille titre={`${produit.emoji || "📦"} ${produit.nom}`} onFermer={onFermer}>
      <p className="ej-doux" style={{ marginBottom: 12 }}>
        En stock : <b>{quantite(avant)} {produit.unite}</b>
      </p>
      <div className="ej-rangee" style={{ marginBottom: 12 }}>
        <Puce on={type === "entree"} onClick={() => setType("entree")}>
          📥 Entrée (achat)
        </Puce>
        <Puce on={type === "sortie"} onClick={() => setType("sortie")}>
          📤 Sortie
        </Puce>
      </div>
      <div className="ej-champ">
        <label>Quantité ({produit.unite})</label>
        <Compteur decimal pas={1} min={0} label="Quantité" valeur={qte} onChange={setQte} />
      </div>
      <div className="ej-puces" style={{ marginBottom: 8 }}>
        {NOTES[type].map((n) => (
          <Puce key={n} on={note === n} onClick={() => setNote(n)}>
            {n}
          </Puce>
        ))}
      </div>
      <Champ label="Note (facultatif)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : 2 sacs achetés au marché" />
      <Carte className="attention">
        <Ligne g="Nouveau stock" d={<b>{`${quantite(apres)} ${produit.unite}`}</b>} className="total" />
        {type === "sortie" && q > avant && <p className="ej-petit ej-orange">Il n'y a que {quantite(avant)} {produit.unite} : le stock passera à 0.</p>}
      </Carte>
      <Bouton
        disabled={q <= 0}
        onClick={() => {
          actions.mouvementStock(produit, type, q, note);
          onFermer();
        }}
      >
        💾 Enregistrer {type === "entree" ? "l'entrée" : "la sortie"}
      </Bouton>
    </Feuille>
  );
}

function FeuilleProduit({ existant, onFermer }) {
  const { upsertProduit, removeProduit, actions, notifier } = useEspace();
  const [emoji, setEmoji] = useState(existant?.emoji || "🧴");
  const [nom, setNom] = useState(existant?.nom || "");
  const [categorie, setCategorie] = useState(existant?.categorie || "Lessive");
  const [unite, setUnite] = useState(existant?.unite || "kg");
  const [stock, setStock] = useState(String(existant?.stock ?? 0));
  const [seuil, setSeuil] = useState(String(existant?.seuil ?? 2));
  const [prix, setPrix] = useState(String(existant?.prix || ""));
  const ok = nom.trim().length >= 2;

  function valider() {
    // Le stock d'un produit existant ne change que par une entrée ou une sortie (pour garder l'historique).
    const p = produitPropre({ ...(existant || {}), emoji, nom, categorie, unite, stock: existant ? existant.stock : stock, seuil, prix });
    upsertProduit(p).catch(console.error);
    actions.journal("stock", existant ? `Produit modifié : ${p.nom} (alerte à ${p.seuil} ${p.unite})` : `Produit ajouté : ${p.nom} (${p.stock} ${p.unite})`);
    notifier(existant ? "✅ Produit mis à jour" : "✅ Produit ajouté");
    onFermer();
  }

  function supprimer() {
    if (!window.confirm(`Supprimer « ${existant.nom} » du stock ? Son historique d'entrées et sorties est gardé.`)) return;
    removeProduit(String(existant.id)).catch(console.error);
    actions.journal("stock", `Produit supprimé : ${existant.nom}`);
    notifier("Produit supprimé");
    onFermer();
  }

  return (
    <Feuille titre={existant ? `Modifier ${existant.nom}` : "Nouveau produit"} onFermer={onFermer}>
      <div className="ej-champ">
        <label>Image</label>
        <div className="ej-puces">
          {EMOJIS_STOCK.map((em) => (
            <Puce key={em} on={emoji === em} onClick={() => setEmoji(em)} aria-label={"Image " + em}>
              <span style={{ fontSize: 20 }}>{em}</span>
            </Puce>
          ))}
        </div>
      </div>
      <Champ label="Nom du produit *" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex : Lessive Omo" />
      <div className="ej-champ">
        <label>Catégorie</label>
        <div className="ej-puces">
          {CATEGORIES_STOCK.map((c) => (
            <Puce key={c} on={categorie === c} onClick={() => setCategorie(c)}>
              {c}
            </Puce>
          ))}
        </div>
      </div>
      <div className="ej-champ">
        <label>Unité</label>
        <div className="ej-puces">
          {UNITES_STOCK.map((u) => (
            <Puce key={u} on={unite === u} onClick={() => setUnite(u)}>
              {u}
            </Puce>
          ))}
        </div>
      </div>
      {!existant && (
        <div className="ej-champ">
          <label>Stock de départ ({unite})</label>
          <Compteur decimal pas={1} min={0} label="Stock de départ" valeur={stock} onChange={setStock} />
        </div>
      )}
      <div className="ej-champ">
        <label>M'alerter quand il reste ({unite})</label>
        <Compteur decimal pas={1} min={0} label="Seuil d'alerte" valeur={seuil} onChange={setSeuil} />
        <p className="aide">0 = pas d'alerte.</p>
      </div>
      <Champ label="Prix d'achat par unité (F, facultatif)" inputMode="numeric" value={prix} onChange={(e) => setPrix(e.target.value.replace(/\D/g, ""))} placeholder="Ex : 1500" />
      {existant && (
        <p className="ej-petit ej-doux" style={{ marginBottom: 12 }}>
          Pour changer la quantité, utilisez « Entrée » ou « Sortie » : c'est noté dans l'historique.
        </p>
      )}
      <div className="ej-pile">
        <Bouton disabled={!ok} onClick={valider}>
          💾 {existant ? "Enregistrer" : "Ajouter le produit"}
        </Bouton>
        {existant && (
          <Bouton variante="danger" onClick={supprimer}>
            Supprimer ce produit
          </Bouton>
        )}
      </div>
    </Feuille>
  );
}
