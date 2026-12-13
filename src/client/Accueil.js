// Accueil de l'appli client : boutique ouverte ?, linge en cours, promotion, ramassage, prix, horaires.
import { useState } from "react";
import { Bouton, Carte, Section, BoutonDeroulant } from "../employe/ui";
import { BOUTIQUE } from "../metier/constantes";
import { francs, telInternational } from "../metier/format";
import { infoEtape } from "../metier/etapes";
import { dateDeJourISO, dateCourte } from "../metier/format";
import { useClient, InviteLien, ecrireBoutique } from "./commun";
import { HORAIRES_AFFICHES, etatBoutique } from "../metier/horaires";
import { rangerTarifs } from "../metier/demandes";

function LignePrix({ t }) {
  return (
    <div className="ej-ligne">
      <span>{t.label}</span>
      <span className="ej-gras" style={{ whiteSpace: "nowrap" }}>
        {francs(t.prix)} {(t.type || "kg") === "kg" ? "/ kg" : "/ pièce"}
      </span>
    </div>
  );
}

// Les prix au kilo (lavage, Xpress) restent visibles ; le reste est dans la liste « Pressing ».
function NosPrix({ tarifs }) {
  const [voirPressing, setVoirPressing] = useState(false);
  const { pressing } = rangerTarifs(tarifs);
  const principaux = tarifs.filter((t) => !pressing.includes(t));
  const ouvert = voirPressing || principaux.length === 0;
  return (
    <Section titre="Nos prix">
      <Carte>
        {principaux.map((t) => (
          <LignePrix key={t.id} t={t} />
        ))}
        {pressing.length > 0 && (
          <>
            <BoutonDeroulant ouvert={ouvert} onClick={() => setVoirPressing(!ouvert)}>
              👔 Pressing
            </BoutonDeroulant>
            {ouvert && pressing.map((t) => <LignePrix key={t.id} t={t} />)}
          </>
        )}
      </Carte>
    </Section>
  );
}

export default function Accueil() {
  const { fiche, statut, promo, tarifs, aller, ouvrirRamassage } = useClient();
  const etat = etatBoutique(statut);
  const enCours = fiche ? (fiche.commandes || []).filter((c) => c.etape !== "remis") : [];

  return (
    <>
      <Carte className={etat.ouvert ? "ok" : "attention"}>
        <p className="ej-gras">
          {etat.ouvert ? "🟢" : "🔴"} {etat.texte}
        </p>
        {etat.detail && <p className="ej-petit">{etat.detail}</p>}
      </Carte>

      {enCours.map((c) => (
        <Carte key={c.id} onClick={() => aller("commandes")}>
          <p className="ej-gras">
            {infoEtape(c.etape).icone} Ticket {c.id} : {c.etape === "pret" ? "prêt à récupérer !" : infoEtape(c.etape).label.toLowerCase()}
          </p>
          <p className="ej-petit ej-doux">Voir le détail ›</p>
        </Carte>
      ))}

      {promo && (
        <Carte className="jc-promo">
          <p className="ej-gras">🎉 Promotion {promo.label} : −{promo.remise} %</p>
          <p className="ej-petit">
            Sur chaque dépôt{promo.dateFin ? `, jusqu'au ${dateCourte(dateDeJourISO(promo.dateFin))}` : ""}.
          </p>
        </Carte>
      )}

      <Bouton className="ej-gros-btn" onClick={ouvrirRamassage} style={{ marginTop: 4 }}>
        <span className="ico">🛵</span>Faire ramasser mon linge
      </Bouton>
      <p className="ej-petit ej-doux" style={{ textAlign: "center", margin: "6px 0 4px" }}>
        Nous venons chercher votre linge chez vous et vous le rapportons propre.
      </p>

      {!fiche && (
        <div style={{ marginTop: 12 }}>
          <InviteLien />
        </div>
      )}

      {tarifs.length > 0 && <NosPrix tarifs={tarifs} />}

      <Section titre="Nous trouver">
        <Carte>
          <p className="ej-gras">📍 {BOUTIQUE.adresse}</p>
          <div style={{ marginTop: 8 }}>
            {HORAIRES_AFFICHES.map((h) => (
              <div key={h.jours} className="ej-ligne">
                <span>{h.jours}</span>
                <span className="ej-gras">{h.heures}</span>
              </div>
            ))}
          </div>
          <div className="ej-rangee" style={{ marginTop: 12 }}>
            <Bouton variante="wa" onClick={() => ecrireBoutique("Bonjour JOKER 👋 ")}>
              💬 WhatsApp
            </Bouton>
            <a className="ej-btn secondaire" href={`tel:+${telInternational(BOUTIQUE.telWhatsApp)}`} style={{ textDecoration: "none" }}>
              📞 Appeler
            </a>
          </div>
        </Carte>
      </Section>
    </>
  );
}
