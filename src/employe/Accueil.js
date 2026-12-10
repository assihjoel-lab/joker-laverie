// Accueil « Aujourd'hui » : les deux gestes principaux et ce qu'il faut faire maintenant.
import { useEspace, Bouton, Carte, Section, Vide } from "./ui";
import { etapeDe, estEnCours } from "../metier/etapes";
import { nonPayees } from "../metier/commandes";
import { dateLongue } from "../metier/format";
import Demandes from "./Demandes";

const ICONES = { retard: "⏰", livraison: "🛵", poids: "⚖️", aujourdhui: "🕑", relance: "📣" };

export default function Accueil({ onDeconnexion }) {
  const { employe, commandes, taches, aller, ouvrirFiche, ouvrirGuide, actions, statutLaverie } = useEspace();
  const aLAtelier = commandes.filter(estEnCours).length;
  const prets = commandes.filter((c) => etapeDe(c) === "pret").length;
  const aEncaisser = nonPayees(commandes).length;
  const ferme = statutLaverie && statutLaverie.ouvert === false;

  return (
    <>
      <header className="ej-entete">
        <div className="ej-entete-ligne">
          <div>
            <h1>
              Bonjour {employe?.nom} {employe?.emoji || "👋"}
            </h1>
            <p className="sous">{dateLongue()}</p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="ej-entete-btn" onClick={ouvrirGuide}>
              📖 Guide
            </button>
            <button type="button" className="ej-entete-btn" onClick={onDeconnexion} aria-label="Changer d'utilisateur">
              🚪
            </button>
          </div>
        </div>
        {ferme && (
          <p style={{ marginTop: 10, background: "rgba(255,255,255,.15)", borderRadius: 10, padding: "8px 10px", fontWeight: 700 }}>
            🔒 La boutique est indiquée fermée{statutLaverie.message ? " : " + statutLaverie.message : ""}
          </p>
        )}
      </header>

      <div className="ej-page">
        <div className="ej-rangee">
          <Bouton className="ej-gros-btn" onClick={() => aller("depot")}>
            <span className="ico">➕</span>Nouveau dépôt
          </Bouton>
          <Bouton className="ej-gros-btn" variante="vert" onClick={() => aller("remise")}>
            <span className="ico">🤝</span>Remettre au client
          </Bouton>
        </div>

        <div className="ej-chiffres" style={{ marginTop: 12 }}>
          <button type="button" className="ej-chiffre" onClick={() => aller("atelier")}>
            <b>{aLAtelier}</b>
            <span>à l'atelier</span>
          </button>
          <button type="button" className="ej-chiffre" onClick={() => aller("remise")}>
            <b className="ej-vert">{prets}</b>
            <span>prêts à rendre</span>
          </button>
          <button type="button" className="ej-chiffre" onClick={() => aller("caisse")}>
            <b className="ej-orange">{aEncaisser}</b>
            <span>pas encore payés</span>
          </button>
        </div>

        <Demandes />

        <Section titre="À faire maintenant">
          {taches.length === 0 && <Vide icone="✅">Rien d'urgent. Bon travail !</Vide>}
          {taches.map((t) => (
            <Carte key={t.cle} className={t.type === "retard" ? "alerte" : ""}>
              <div className="ej-tache">
                <span className={`ico ${t.type}`} aria-hidden="true">
                  {ICONES[t.type]}
                </span>
                <button type="button" className="corps" onClick={() => ouvrirFiche(t.c.id)} style={{ all: "unset", flex: 1, minWidth: 0, cursor: "pointer" }}>
                  <p className="ej-gras">{t.titre}</p>
                  <p className="ej-petit">
                    <b>{t.c.id}</b> · {t.c.client}
                  </p>
                  <p className="ej-petit ej-doux">{t.detail}</p>
                </button>
                {t.type === "relance" && t.c.tel ? (
                  <Bouton variante="wa" petit style={{ width: "auto" }} onClick={() => actions.relancer(t.c)}>
                    Relancer
                  </Bouton>
                ) : (
                  <Bouton variante="secondaire" petit style={{ width: "auto" }} onClick={() => ouvrirFiche(t.c.id)}>
                    Voir
                  </Bouton>
                )}
              </div>
            </Carte>
          ))}
        </Section>
      </div>
    </>
  );
}
