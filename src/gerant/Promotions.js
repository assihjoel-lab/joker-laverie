// Promotions (gérant) : une remise en % appliquée toute seule au dépôt, pendant une période.
// Même collection "promos" et mêmes champs que l'ancien écran (l'appli client les lit aussi).
import { useState } from "react";
import { useEspace, Bouton, Carte, Champ, Coche, Compteur, Feuille, Titre, Vide } from "../employe/ui";
import { statutPromo, promoPropre } from "../metier/clientele";
import { promoActive } from "../metier/calculs";
import { dateCourte, dateDeJourISO, jourISO } from "../metier/format";

const STATUTS = {
  active: { label: "✅ En cours", classe: "ok" },
  a_venir: { label: "⏳ À venir", classe: "" },
  finie: { label: "Terminée", classe: "eteint" },
  arretee: { label: "⏸ Arrêtée", classe: "eteint" },
};
const ORDRE = { active: 0, a_venir: 1, arretee: 2, finie: 3 };

function jourLisible(iso) {
  return iso ? dateDeJourISO(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
}

function periode(p) {
  if (p.dateDebut && p.dateFin) return `du ${jourLisible(p.dateDebut)} au ${jourLisible(p.dateFin)}`;
  if (p.dateDebut) return `à partir du ${jourLisible(p.dateDebut)}`;
  if (p.dateFin) return `jusqu'au ${jourLisible(p.dateFin)}`;
  return "sans date de fin";
}

export default function Promotions({ onRetour }) {
  const { promos, upsertPromo, actions, notifier } = useEspace();
  const [edition, setEdition] = useState(null); // {} = nouvelle
  const aujourdhui = jourISO();
  const appliquee = promoActive(promos, aujourdhui);
  const liste = [...(promos || [])].sort((a, b) => ORDRE[statutPromo(a, aujourdhui)] - ORDRE[statutPromo(b, aujourdhui)] || String(b.id).localeCompare(String(a.id)));
  const nbActives = liste.filter((p) => statutPromo(p, aujourdhui) === "active").length;

  function basculer(p) {
    const actif = !(p.actif === true || p.actif === "true");
    upsertPromo({ ...p, actif }).catch(console.error);
    actions.journal("reglage", `Promotion ${actif ? "activée" : "arrêtée"} : ${p.label} (−${p.remise} %)`);
    notifier(actif ? "✅ Promotion activée" : "⏸ Promotion arrêtée");
  }

  return (
    <>
      <Titre
        onRetour={onRetour}
        action={
          <Bouton petit style={{ width: "auto" }} onClick={() => setEdition({})}>
            ➕ Créer
          </Bouton>
        }
      >
        Promotions
      </Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <Carte className={appliquee ? "ok" : ""}>
          {appliquee ? (
            <p>
              Aujourd'hui, chaque dépôt reçoit <b>−{appliquee.remise} %</b> ({appliquee.label}), sauf si la remise fidélité du client est plus forte.
            </p>
          ) : (
            <p>Aucune promotion en cours. Seule la remise fidélité du client s'applique au dépôt.</p>
          )}
          {nbActives > 1 && <p className="ej-petit ej-orange" style={{ marginTop: 6 }}>⚠️ {nbActives} promotions en cours en même temps : seule « {appliquee.label} » compte. Arrêtez les autres pour éviter la confusion.</p>}
        </Carte>

        {liste.length === 0 && <Vide icone="🏷️">Aucune promotion. Touchez « Créer » pour en lancer une (ex : Promo Noël −10 %).</Vide>}
        {liste.map((p) => {
          const s = statutPromo(p, aujourdhui);
          const actif = p.actif === true || p.actif === "true";
          return (
            <Carte key={p.id} className={STATUTS[s].classe}>
              <div className="ej-tache">
                <button type="button" className="ej-lien-ligne" style={{ flex: 1, minWidth: 0 }} onClick={() => setEdition(p)}>
                  <p className="ej-gras">
                    {p.label} · −{p.remise} %
                  </p>
                  <p className="ej-petit ej-doux">
                    {STATUTS[s].label} · {periode(p)}
                  </p>
                </button>
                {s !== "finie" && (
                  <Bouton variante={actif ? "secondaire" : "vert"} petit style={{ width: "auto" }} onClick={() => basculer(p)}>
                    {actif ? "⏸ Arrêter" : "▶ Activer"}
                  </Bouton>
                )}
              </div>
            </Carte>
          );
        })}
      </div>
      {edition && <FeuillePromo existante={edition.id ? edition : null} onFermer={() => setEdition(null)} />}
    </>
  );
}

function FeuillePromo({ existante, onFermer }) {
  const { upsertPromo, removePromo, actions, notifier } = useEspace();
  const [label, setLabel] = useState(existante?.label || "");
  const [remise, setRemise] = useState(String(existante?.remise || 10));
  const [dateDebut, setDateDebut] = useState(existante?.dateDebut || "");
  const [dateFin, setDateFin] = useState(existante?.dateFin || "");
  const [actif, setActif] = useState(existante ? existante.actif === true || existante.actif === "true" : true);
  const datesOk = !dateDebut || !dateFin || dateDebut <= dateFin;
  const ok = label.trim().length >= 2 && (parseInt(remise, 10) || 0) > 0 && datesOk;

  function valider() {
    const p = promoPropre({ ...(existante || {}), label, remise, dateDebut, dateFin, actif }, dateCourte());
    upsertPromo(p).catch(console.error);
    actions.journal("reglage", `${existante ? "Promotion modifiée" : "Promotion créée"} : ${p.label} (−${p.remise} %, ${periode(p)})`);
    notifier(existante ? "✅ Promotion mise à jour" : "✅ Promotion créée");
    onFermer();
  }

  function supprimer() {
    if (!window.confirm(`Supprimer la promotion « ${existante.label} » ?`)) return;
    removePromo(String(existante.id)).catch(console.error);
    actions.journal("reglage", `Promotion supprimée : ${existante.label}`);
    notifier("Promotion supprimée");
    onFermer();
  }

  return (
    <Feuille titre={existante ? `Modifier ${existante.label}` : "Nouvelle promotion"} onFermer={onFermer}>
      <Champ label="Nom *" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex : Promo Noël, Rentrée…" />
      <div className="ej-champ">
        <label>Remise (%) *</label>
        <Compteur pas={5} min={0} label="Remise en pourcentage" valeur={remise} onChange={(v) => setRemise(String(Math.min(100, parseInt(v, 10) || 0)))} />
      </div>
      <Champ label="Début (facultatif)" type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
      <Champ label="Fin (facultatif)" type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
      {!datesOk && <p className="ej-petit ej-rouge" style={{ marginBottom: 10 }}>La fin doit être après le début.</p>}
      <div className="ej-champ">
        <Coche on={actif} onClick={() => setActif((a) => !a)}>
          Promotion activée
        </Coche>
      </div>
      <p className="ej-petit ej-doux" style={{ marginBottom: 12 }}>
        Pendant la période, la remise s'applique toute seule à chaque dépôt (sauf si la remise fidélité du client est plus forte).
      </p>
      <div className="ej-pile">
        <Bouton disabled={!ok} onClick={valider}>
          💾 {existante ? "Enregistrer" : "Créer la promotion"}
        </Bouton>
        {existante && (
          <Bouton variante="danger" onClick={supprimer}>
            Supprimer cette promotion
          </Bouton>
        )}
      </div>
    </Feuille>
  );
}
