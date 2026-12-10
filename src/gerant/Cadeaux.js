// Cadeaux fidélité (gérant) : les récompenses que les clients obtiennent avec leurs points.
// Enregistrées dans config/rewards, comme avant : l'appli client les affiche aussi.
import { useMemo, useState } from "react";
import { useEspace, Bouton, Carte, Champ, Compteur, Feuille, Ligne, Puce, Section, Titre, Vide } from "../employe/ui";
import { cadeauPropre } from "../metier/clientele";
import { NIVEAUX } from "../metier/constantes";

const EMOJIS = ["🎁", "🧺", "👕", "👔", "🛵", "⭐", "💎", "🧴", "🎉", "🏅"];
const TYPES = [
  { id: "simple", label: "🎁 Cadeau", aide: "Ex : un sac offert. Les points sont retirés, le prix de la commande ne change pas." },
  { id: "remise", label: "% Remise", aide: "Enlève un pourcentage du total de la commande remise." },
  { id: "livraison", label: "🛵 Livraison offerte", aide: "Enlève les frais de livraison de la commande remise." },
];

function detail(r) {
  if (r.type === "remise") return `−${r.valeur} % sur la commande`;
  if (r.type === "livraison") return "Livraison offerte";
  return r.desc || "Cadeau";
}

export default function Cadeaux({ onRetour }) {
  const { rewards, clients } = useEspace();
  const [edition, setEdition] = useState(null); // {} = nouveau
  const liste = [...(rewards || [])].sort((a, b) => (a.pts || 0) - (b.pts || 0));

  // Combien de fois chaque cadeau a été donné (fiches clients).
  const donnes = useMemo(() => {
    const n = {};
    (clients || []).forEach((cl) => (cl.recompensesUtilisees || []).forEach((u) => (n[u.id] = (n[u.id] || 0) + 1)));
    return n;
  }, [clients]);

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
        Cadeaux fidélité
      </Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <p className="ej-doux ej-petit" style={{ marginBottom: 12 }}>
          Le client gagne 1 point pour 100 F dépensés. Quand il a assez de points, le comptoir lui propose le cadeau au moment de la remise.
        </p>
        {liste.length === 0 && <Vide icone="🎁">Aucun cadeau. Ajoutez-en un pour récompenser vos fidèles.</Vide>}
        {liste.map((r) => (
          <Carte key={r.id} onClick={() => setEdition(r)}>
            <div className="ej-tache">
              <span className="ico" aria-hidden="true">
                {r.emoji || "🎁"}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="ej-gras">{r.label}</p>
                <p className="ej-petit ej-doux">
                  {detail(r)}
                  {donnes[r.id] ? ` · donné ${donnes[r.id]} fois` : ""}
                </p>
              </div>
              <b style={{ whiteSpace: "nowrap" }}>{r.pts} pts</b>
            </div>
          </Carte>
        ))}

        <Section titre="Remise automatique par niveau">
          <Carte>
            {NIVEAUX.map((n) => (
              <Ligne key={n.label} g={`${n.label} (${n.max === Infinity ? `${n.min} pts et plus` : `${n.min} à ${n.max} pts`})`} d={n.remise ? `−${n.remise} %` : "—"} />
            ))}
            <p className="ej-petit ej-doux" style={{ marginTop: 6 }}>
              Appliquée toute seule au dépôt (la meilleure entre celle-ci et la promotion du moment).
            </p>
          </Carte>
        </Section>
      </div>
      {edition && <FeuilleCadeau existant={edition.id ? edition : null} onFermer={() => setEdition(null)} />}
    </>
  );
}

function FeuilleCadeau({ existant, onFermer }) {
  const { rewards, saveRewards, actions, notifier } = useEspace();
  const [emoji, setEmoji] = useState(existant?.emoji || "🎁");
  const [label, setLabel] = useState(existant?.label || "");
  const [desc, setDesc] = useState(existant?.desc || "");
  const [pts, setPts] = useState(String(existant?.pts || 100));
  const [type, setType] = useState(existant?.type || "simple");
  const [valeur, setValeur] = useState(String(existant?.valeur || 10));
  const ok = label.trim().length >= 2 && (parseInt(pts, 10) || 0) > 0 && (type !== "remise" || (parseInt(valeur, 10) || 0) > 0);

  function enregistrer(liste, texte) {
    saveRewards(liste).catch(console.error);
    actions.journal("reglage", texte);
  }

  function valider() {
    const r = cadeauPropre({ ...(existant || {}), emoji, label, desc, pts, type, valeur });
    const liste = existant ? (rewards || []).map((x) => (x.id === existant.id ? r : x)) : [...(rewards || []), r];
    enregistrer(liste, existant ? `Cadeau modifié : ${r.label} (${r.pts} pts)` : `Cadeau ajouté : ${r.label} (${r.pts} pts)`);
    notifier(existant ? "✅ Cadeau mis à jour" : "✅ Cadeau ajouté");
    onFermer();
  }

  function retirer() {
    if (!window.confirm(`Retirer le cadeau « ${existant.label} » ? Les clients ne pourront plus le choisir.`)) return;
    enregistrer((rewards || []).filter((x) => x.id !== existant.id), `Cadeau retiré : ${existant.label}`);
    notifier("Cadeau retiré");
    onFermer();
  }

  return (
    <Feuille titre={existant ? `Modifier ${existant.label}` : "Nouveau cadeau"} onFermer={onFermer}>
      <div className="ej-champ">
        <label>Image</label>
        <div className="ej-puces">
          {EMOJIS.map((em) => (
            <Puce key={em} on={emoji === em} onClick={() => setEmoji(em)} aria-label={"Image " + em}>
              <span style={{ fontSize: 20 }}>{em}</span>
            </Puce>
          ))}
        </div>
      </div>
      <Champ label="Nom du cadeau *" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex : Lavage 5 kg offert" />
      <div className="ej-champ">
        <label>Points nécessaires *</label>
        <Compteur pas={10} min={0} label="Points nécessaires" valeur={pts} onChange={setPts} />
      </div>
      <div className="ej-champ">
        <label>Sorte de cadeau</label>
        <div className="ej-puces">
          {TYPES.map((t) => (
            <Puce key={t.id} on={type === t.id} onClick={() => setType(t.id)}>
              {t.label}
            </Puce>
          ))}
        </div>
        <p className="aide">{TYPES.find((t) => t.id === type)?.aide}</p>
      </div>
      {type === "remise" && (
        <div className="ej-champ">
          <label>Remise (%)</label>
          <Compteur pas={5} min={0} label="Remise en pourcentage" valeur={valeur} onChange={(v) => setValeur(String(Math.min(100, parseInt(v, 10) || 0)))} />
        </div>
      )}
      <Champ label="Description (facultatif)" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ce que le client voit dans son appli" />
      <div className="ej-pile">
        <Bouton disabled={!ok} onClick={valider}>
          💾 {existant ? "Enregistrer" : "Ajouter le cadeau"}
        </Bouton>
        {existant && (
          <Bouton variante="danger" onClick={retirer}>
            Retirer ce cadeau
          </Bouton>
        )}
      </div>
    </Feuille>
  );
}
