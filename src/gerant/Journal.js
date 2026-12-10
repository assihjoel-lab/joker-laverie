// Journal (gérant) : toutes les actions, filtrées par jour, par personne ou par type.
import { useMemo, useState } from "react";
import { useEspace, Puce, Titre, Vide } from "../employe/ui";
import { estSensible, decalerJour } from "../metier/gestion";
import { jourISO, dateDeJourISO, heure } from "../metier/format";

const TYPES = {
  commande: "Dépôt",
  paiement: "Paiement",
  statut: "Étape",
  poids: "Poids",
  livraison: "Livraison",
  relance: "Relance",
  cadeau: "Cadeau",
  depense: "Dépense",
  cloture: "Clôture",
  modif_commande: "Commande modifiée",
  correction_paiement: "Paiement retiré",
  suppression: "Suppression",
  correction_cloture: "Clôture corrigée",
  reglage: "Réglage",
  points: "Points fidélité",
  stock: "Stock",
  demande: "Demande client",
  lien: "Lien client",
};

// Petite icône devant chaque action.
const ICONES = { commande: "➕", paiement: "💰", statut: "🧺", poids: "⚖️", livraison: "🛵", relance: "📣", cadeau: "🎁", depense: "🧾", cloture: "🔒", modif_commande: "✏️", correction_paiement: "↩️", suppression: "🗑️", correction_cloture: "🔒", reglage: "⚙️", points: "🏅", stock: "📦", demande: "📲", lien: "🔗" };
export function iconeJournal(e) {
  if (e.type === "statut" && /→\s*Remis/.test(e.detail || "")) return "🤝";
  return ICONES[e.type] || "•";
}

const FILTRES = [
  { id: "tout", label: "Tout" },
  { id: "sensible", label: "⚠️ À surveiller" },
  { id: "argent", label: "💰 Argent", types: ["paiement", "depense", "cloture", "correction_paiement", "correction_cloture"] },
  { id: "commandes", label: "🧺 Commandes", types: ["commande", "statut", "poids", "livraison", "relance", "cadeau", "modif_commande", "suppression"] },
  { id: "reglage", label: "⚙️ Gestion", types: ["reglage", "points", "stock"] },
];

function jourDe(e) {
  return e.ts ? jourISO(e.ts) : null;
}

export default function Journal({ onRetour }) {
  const { journal } = useEspace();
  const [jour, setJour] = useState(jourISO()); // null = tous les jours
  const [qui, setQui] = useState("tous");
  const [filtre, setFiltre] = useState("tout");
  const aujourdhui = jourISO();

  const personnes = useMemo(() => {
    const m = new Map();
    (journal || []).forEach((e) => {
      const cle = e.employeId || e.employeNom || "?";
      if (!m.has(cle)) m.set(cle, e.employeNom || "?");
    });
    return [...m.entries()].map(([cle, nom]) => ({ cle, nom }));
  }, [journal]);

  const liste = useMemo(() => {
    const f = FILTRES.find((x) => x.id === filtre);
    return [...(journal || [])]
      .filter((e) => !jour || jourDe(e) === jour)
      .filter((e) => qui === "tous" || (e.employeId || e.employeNom || "?") === qui)
      .filter((e) => (filtre === "tout" ? true : filtre === "sensible" ? estSensible(e) : f.types.includes(e.type)))
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .slice(0, 300);
  }, [journal, jour, qui, filtre]);

  // Regroupe par jour quand on regarde tous les jours.
  let dernierJour = null;

  return (
    <>
      <Titre onRetour={onRetour}>Journal</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <div className="ej-navdate">
          <button type="button" onClick={() => setJour(decalerJour(jour || aujourdhui, -1))} aria-label="Jour précédent">
            ←
          </button>
          <p className="ej-gras">
            {jour ? (jour === aujourdhui ? "Aujourd'hui" : dateDeJourISO(jour).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })) : "Tous les jours"}
          </p>
          <button type="button" onClick={() => setJour(decalerJour(jour, 1))} disabled={!jour || jour >= aujourdhui} aria-label="Jour suivant">
            →
          </button>
        </div>
        <div className="ej-puces" style={{ marginBottom: 8 }}>
          <Puce on={!jour} onClick={() => setJour(jour ? null : aujourdhui)}>
            📚 Tous les jours
          </Puce>
          {FILTRES.map((f) => (
            <Puce key={f.id} on={filtre === f.id} alerte={f.id === "sensible"} onClick={() => setFiltre(f.id)}>
              {f.label}
            </Puce>
          ))}
        </div>
        {personnes.length > 1 && (
          <div className="ej-puces" style={{ marginBottom: 12 }}>
            <Puce on={qui === "tous"} onClick={() => setQui("tous")}>
              Tout le monde
            </Puce>
            {personnes.map((p) => (
              <Puce key={p.cle} on={qui === p.cle} onClick={() => setQui(p.cle)}>
                {p.nom}
              </Puce>
            ))}
          </div>
        )}

        {liste.length === 0 && <Vide icone="📜">Rien dans le journal pour ce choix.</Vide>}
        <div className="ej-journal">
          {liste.map((e) => {
            const j = jourDe(e);
            const titreJour = !jour && j !== dernierJour;
            dernierJour = j;
            return (
              <div key={e.id || e.ts}>
                {titreJour && <p className="ej-journal-jour">{j ? dateDeJourISO(j).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : e.date || "Date inconnue"}</p>}
                <div className={`ej-journal-ligne ${estSensible(e) ? "sensible" : ""}`}>
                  <span className="h">{e.ts ? heure(e.ts) : e.heure || ""}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p>
                      {iconeJournal(e)} <b>{e.employeNom || "?"}</b> · <span className="type">{TYPES[e.type] || e.type}</span>
                    </p>
                    <p className="ej-petit">{e.detail}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {liste.length === 300 && <p className="ej-petit ej-doux">Seules les 300 dernières actions sont affichées. Choisissez un jour pour voir plus loin.</p>}
      </div>
    </>
  );
}
