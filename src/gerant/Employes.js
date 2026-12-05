// Employés & codes PIN (gérant).
import { useState } from "react";
import { useEspace, Bouton, Carte, Champ, Feuille, Puce, Titre, Vide } from "../employe/ui";
import { quand } from "../metier/format";

const EMOJIS = ["👤", "👩", "👨", "🧑", "👩🏾", "👨🏾", "👩‍💼", "👨‍💼", "💁", "🙋", "🤵", "😊"];
const ROLES = ["Employé", "Caissier", "Laveur", "Livreur", "Responsable"];

export default function Employes({ onRetour }) {
  const { employes, journal } = useEspace();
  const [edition, setEdition] = useState(null); // {} = nouveau
  const [voirPin, setVoirPin] = useState({});
  const liste = [...(employes || [])].sort((a, b) => String(a.nom).localeCompare(String(b.nom)));

  function derniereAction(e) {
    const t = (journal || []).filter((j) => j.employeId === e.id && j.ts).reduce((m, j) => Math.max(m, j.ts), 0);
    return t ? quand(t) : null;
  }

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
        Employés
      </Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <p className="ej-doux ej-petit" style={{ marginBottom: 12 }}>
          Chaque employé ouvre la session du comptoir avec son code PIN. Tout ce qu'il fait est noté à son nom dans le journal.
        </p>
        {liste.length === 0 && <Vide icone="👥">Aucun employé. Ajoutez-en un pour savoir qui fait quoi.</Vide>}
        {liste.map((e) => {
          const derniere = derniereAction(e);
          return (
            <Carte key={e.id}>
              <div className="ej-tache">
                <span className="ico" aria-hidden="true">
                  {e.emoji || "👤"}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="ej-gras">{e.nom}</p>
                  <p className="ej-petit ej-doux">
                    {e.role || "Employé"} · PIN{" "}
                    <button type="button" className="ej-lien" onClick={() => setVoirPin((v) => ({ ...v, [e.id]: !v[e.id] }))}>
                      {voirPin[e.id] ? e.pin : "●●●● (voir)"}
                    </button>
                  </p>
                  {derniere && <p className="ej-petit ej-doux">Dernière action : {derniere}</p>}
                </div>
                <Bouton variante="secondaire" petit style={{ width: "auto" }} onClick={() => setEdition(e)}>
                  ✏️
                </Bouton>
              </div>
            </Carte>
          );
        })}
      </div>
      {edition && <FeuilleEmploye existant={edition.id ? edition : null} onFermer={() => setEdition(null)} />}
    </>
  );
}

function FeuilleEmploye({ existant, onFermer }) {
  const { employes, upsertEmploye, removeEmploye, actions, notifier } = useEspace();
  const [nom, setNom] = useState(existant?.nom || "");
  const [pin, setPin] = useState(existant?.pin || "");
  const [role, setRole] = useState(existant?.role || "Employé");
  const [emoji, setEmoji] = useState(existant?.emoji || "👤");
  const pinPris = pin.length === 4 && (employes || []).some((e) => e.pin === pin && e.id !== existant?.id);
  const ok = nom.trim().length >= 2 && /^\d{4}$/.test(pin) && !pinPris;

  function valider() {
    const id = existant?.id || "emp_" + Date.now();
    upsertEmploye({ ...(existant || {}), id, nom: nom.trim(), pin, role, emoji }).catch(console.error);
    actions.journal("reglage", existant ? `Employé modifié : ${nom.trim()}${existant.pin !== pin ? " (nouveau PIN)" : ""}` : `Employé ajouté : ${nom.trim()}`);
    notifier(existant ? "✅ Employé mis à jour" : "✅ Employé ajouté");
    onFermer();
  }

  function retirer() {
    if (!window.confirm(`Retirer ${existant.nom} ? Son code PIN ne marchera plus. Ses actions passées restent dans le journal.`)) return;
    removeEmploye(String(existant.id)).catch(console.error);
    actions.journal("reglage", `Employé retiré : ${existant.nom}`);
    notifier("Employé retiré");
    onFermer();
  }

  return (
    <Feuille titre={existant ? `Modifier ${existant.nom}` : "Nouvel employé"} onFermer={onFermer}>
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
      <Champ label="Nom *" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex : Sara" />
      <Champ
        label="Code PIN (4 chiffres) *"
        inputMode="numeric"
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        placeholder="Ex : 4821"
        aide={pinPris ? "⚠️ Ce code est déjà pris par un autre employé." : "Évitez 1234, 0000 ou une date de naissance."}
      />
      <div className="ej-champ">
        <label>Rôle</label>
        <div className="ej-puces">
          {ROLES.map((r) => (
            <Puce key={r} on={role === r} onClick={() => setRole(r)}>
              {r}
            </Puce>
          ))}
        </div>
      </div>
      <div className="ej-pile">
        <Bouton disabled={!ok} onClick={valider}>
          💾 {existant ? "Enregistrer" : "Ajouter l'employé"}
        </Bouton>
        {existant && (
          <Bouton variante="danger" onClick={retirer}>
            Retirer cet employé
          </Bouton>
        )}
      </div>
    </Feuille>
  );
}
