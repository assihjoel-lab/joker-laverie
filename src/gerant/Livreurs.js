// Livreurs (gérant) : ajouter, modifier, désactiver. Les courses se confient depuis la fiche commande.
import { useState } from "react";
import { useEspace, Bouton, Carte, Champ, Feuille, Coche, Titre, Vide } from "../employe/ui";
import { telValide, telInternational } from "../metier/format";

export default function Livreurs({ onRetour }) {
  const { livreurs } = useEspace();
  const [edition, setEdition] = useState(null);
  const liste = [...(livreurs || [])].sort((a, b) => (a.actif === false) - (b.actif === false) || String(a.nom).localeCompare(String(b.nom)));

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
        Livreurs
      </Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        {liste.length === 0 && <Vide icone="🛵">Aucun livreur. Ajoutez-en un pour pouvoir lui confier des courses.</Vide>}
        {liste.map((l) => (
          <Carte key={l.id} className={l.actif === false ? "eteint" : ""}>
            <div className="ej-tache">
              <span className="ico" aria-hidden="true">
                🛵
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="ej-gras">
                  {l.nom} {l.actif === false && <span className="ej-badge reste">désactivé</span>}
                </p>
                <p className="ej-petit ej-doux">
                  {l.tel || "Pas de téléphone"} · {l.courses || 0} course{(l.courses || 0) > 1 ? "s" : ""}
                </p>
              </div>
              {telValide(l.tel) && (
                <a className="ej-btn secondaire petit" style={{ width: "auto", textDecoration: "none" }} href={`tel:+${telInternational(l.tel)}`} aria-label={"Appeler " + l.nom}>
                  📞
                </a>
              )}
              <Bouton variante="secondaire" petit style={{ width: "auto" }} onClick={() => setEdition(l)}>
                ✏️
              </Bouton>
            </div>
          </Carte>
        ))}
      </div>
      {edition && <FeuilleLivreur existant={edition.id ? edition : null} onFermer={() => setEdition(null)} />}
    </>
  );
}

function FeuilleLivreur({ existant, onFermer }) {
  const { upsertLivreur, removeLivreur, actions, notifier } = useEspace();
  const [nom, setNom] = useState(existant?.nom || "");
  const [tel, setTel] = useState(existant?.tel || "");
  const [actif, setActif] = useState(existant ? existant.actif !== false : true);
  const ok = nom.trim().length >= 2;

  function valider() {
    const id = existant?.id || String(Date.now());
    upsertLivreur({ ...(existant || { courses: 0 }), id, nom: nom.trim(), tel: tel.trim(), actif }).catch(console.error);
    actions.journal("reglage", existant ? `Livreur modifié : ${nom.trim()}${existant.actif !== false && !actif ? " (désactivé)" : ""}` : `Livreur ajouté : ${nom.trim()}`);
    notifier(existant ? "✅ Livreur mis à jour" : "✅ Livreur ajouté");
    onFermer();
  }

  function supprimer() {
    if (!window.confirm(`Supprimer ${existant.nom} de la liste ? (Pour une pause, il vaut mieux le désactiver.)`)) return;
    removeLivreur(String(existant.id)).catch(console.error);
    actions.journal("reglage", `Livreur supprimé : ${existant.nom}`);
    notifier("Livreur supprimé");
    onFermer();
  }

  return (
    <Feuille titre={existant ? `Modifier ${existant.nom}` : "Nouveau livreur"} onFermer={onFermer}>
      <Champ label="Nom *" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex : Kofi" />
      <Champ label="Téléphone (WhatsApp)" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="Ex : 90 00 00 00" aide="Le comptoir lui envoie le détail de la course sur WhatsApp." />
      <Coche on={actif} onClick={() => setActif(!actif)}>
        Disponible pour les courses
      </Coche>
      <div className="ej-pile">
        <Bouton disabled={!ok} onClick={valider}>
          💾 Enregistrer
        </Bouton>
        {existant && (
          <Bouton variante="danger" onClick={supprimer}>
            Supprimer ce livreur
          </Bouton>
        )}
      </div>
    </Feuille>
  );
}
