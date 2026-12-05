// Tarifs (gérant) : services et prix, au kilo ou à la pièce.
import { useState } from "react";
import { useEspace, Bouton, Carte, Champ, Feuille, Puce, Titre } from "../employe/ui";
import { francs } from "../metier/format";

export default function Tarifs({ onRetour }) {
  const { tarifs } = useEspace();
  const [edition, setEdition] = useState(null); // {} = nouveau

  return (
    <>
      <Titre
        onRetour={onRetour}
        action={
          <Bouton petit style={{ width: "auto" }} onClick={() => setEdition({})}>
            ➕ Ajouter
          </Bouton>
        }
      >
        Tarifs
      </Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <p className="ej-doux ej-petit" style={{ marginBottom: 12 }}>
          Ces prix servent au comptoir pour les nouveaux dépôts. Les commandes déjà enregistrées gardent leur prix.
        </p>
        {tarifs.map((t) => (
          <Carte key={t.id} onClick={() => setEdition(t)}>
            <div className="ej-tache">
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="ej-gras">{t.label}</p>
                <p className="ej-petit ej-doux">{(t.type || "kg") === "kg" ? "Au kilo" : "À la pièce"}</p>
              </div>
              <p className="ej-gras" style={{ fontSize: 18 }}>
                {francs(t.prix)}
                <span className="ej-petit ej-doux"> / {(t.type || "kg") === "kg" ? "kg" : "pièce"}</span>
              </p>
              <span className="ej-fleche" aria-hidden="true">
                ›
              </span>
            </div>
          </Carte>
        ))}
      </div>
      {edition && <FeuilleTarif existant={edition.id !== undefined ? edition : null} onFermer={() => setEdition(null)} />}
    </>
  );
}

function FeuilleTarif({ existant, onFermer }) {
  const { tarifs, saveTarifs, actions, notifier } = useEspace();
  const [label, setLabel] = useState(existant?.label || "");
  const [prix, setPrix] = useState(existant ? String(existant.prix || "") : "");
  const [type, setType] = useState(existant?.type || "kg");
  const ok = label.trim().length >= 2 && parseInt(prix, 10) > 0;

  function enregistrer(liste, texte) {
    saveTarifs(liste).catch(console.error);
    actions.journal("reglage", texte);
    onFermer();
  }

  function valider() {
    const p = parseInt(prix, 10);
    if (existant) {
      enregistrer(
        tarifs.map((t) => (t.id === existant.id ? { ...t, label: label.trim(), prix: p, type } : t)),
        `Tarif modifié : ${existant.label} ${francs(existant.prix)} → ${label.trim()} ${francs(p)} / ${type === "kg" ? "kg" : "pièce"}`
      );
      notifier("✅ Tarif modifié");
    } else {
      const id = Math.max(0, ...tarifs.map((t) => Number(t.id) || 0)) + 1;
      enregistrer([...tarifs, { id, label: label.trim(), prix: p, type }], `Tarif ajouté : ${label.trim()} ${francs(p)} / ${type === "kg" ? "kg" : "pièce"}`);
      notifier("✅ Tarif ajouté");
    }
  }

  function retirer() {
    if (tarifs.length <= 1) return window.alert("Il faut garder au moins un tarif.");
    if (!window.confirm(`Retirer « ${existant.label} » ? Il ne sera plus proposé au comptoir.`)) return;
    enregistrer(
      tarifs.filter((t) => t.id !== existant.id),
      `Tarif retiré : ${existant.label}`
    );
    notifier("Tarif retiré");
  }

  return (
    <Feuille titre={existant ? "Modifier le tarif" : "Nouveau tarif"} onFermer={onFermer}>
      <Champ label="Nom du service *" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex : Lavage + repassage" />
      <div className="ej-champ">
        <label>Comment on compte ?</label>
        <div className="ej-puces">
          <Puce on={type === "kg"} onClick={() => setType("kg")}>
            ⚖️ Au kilo
          </Puce>
          <Puce on={type === "unite"} onClick={() => setType("unite")}>
            👔 À la pièce
          </Puce>
        </div>
      </div>
      <Champ label={`Prix (F par ${type === "kg" ? "kilo" : "pièce"}) *`} inputMode="numeric" value={prix} onChange={(e) => setPrix(e.target.value.replace(/\D/g, ""))} placeholder="Ex : 600" />
      <div className="ej-pile">
        <Bouton disabled={!ok} onClick={valider}>
          💾 Enregistrer
        </Bouton>
        {existant && (
          <Bouton variante="danger" onClick={retirer}>
            Retirer ce tarif
          </Bouton>
        )}
      </div>
    </Feuille>
  );
}
