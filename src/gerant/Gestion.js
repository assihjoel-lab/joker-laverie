// Gestion (gérant) : la liste des rubriques. Chaque rubrique est un écran simple.
import { useState } from "react";
import { useEspace, Bouton, Carte, Section, Titre } from "../employe/ui";
import Employes from "./Employes";
import Journal from "./Journal";
import Tarifs from "./Tarifs";
import Livreurs from "./Livreurs";
import Reglages from "./Reglages";
import Clients from "./Clients";
import Cadeaux from "./Cadeaux";
import Avis from "./Avis";
import Promotions from "./Promotions";
import Stock from "./Stock";
import Factures from "./Factures";

const GROUPES = [
  {
    titre: "Clients",
    rubriques: [
      { id: "clients", icone: "👤", label: "Clients & fidélité", aide: "Fiches, points, clients pas revenus" },
      { id: "cadeaux", icone: "🎁", label: "Cadeaux fidélité", aide: "Ce que les points permettent d'obtenir" },
      { id: "promotions", icone: "🏷️", label: "Promotions", aide: "Une remise pendant une période" },
      { id: "avis", icone: "⭐", label: "Avis clients", aide: "Notes et commentaires de l'appli client" },
    ],
  },
  {
    titre: "Boutique",
    rubriques: [
      { id: "stock", icone: "📦", label: "Stock", aide: "Lessive, sacs… entrées, sorties, alertes" },
      { id: "factures", icone: "🧾", label: "Factures", aide: "Retrouver, réimprimer, renvoyer un reçu" },
      { id: "tarifs", icone: "💲", label: "Tarifs", aide: "Services et prix" },
      { id: "livreurs", icone: "🛵", label: "Livreurs", aide: "Ajouter ou désactiver un livreur" },
    ],
  },
  {
    titre: "Équipe et réglages",
    rubriques: [
      { id: "employes", icone: "👥", label: "Employés & codes PIN", aide: "Ajouter, modifier ou retirer un employé" },
      { id: "journal", icone: "📜", label: "Journal", aide: "Tout ce qui a été fait, par qui et quand" },
      { id: "reglages", icone: "⚙️", label: "Réglages", aide: "Flooz / T-Money, objectif, boutique fermée" },
    ],
  },
];

const ECRANS = {
  employes: Employes,
  journal: Journal,
  tarifs: Tarifs,
  livreurs: Livreurs,
  reglages: Reglages,
  clients: Clients,
  cadeaux: Cadeaux,
  avis: Avis,
  promotions: Promotions,
  stock: Stock,
  factures: Factures,
};

export default function Gestion() {
  const { cible, onDeconnexion } = useEspace();
  const [rubrique, setRubrique] = useState(ECRANS[cible?.rubrique] ? cible.rubrique : null);

  if (rubrique) {
    const Ecran = ECRANS[rubrique];
    return (
      <Ecran
        onRetour={() => {
          setRubrique(null);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  return (
    <>
      <Titre>Gestion</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        {GROUPES.map((g) => (
          <Section key={g.titre} titre={g.titre}>
            <div className="ej-menu">
              {g.rubriques.map((r) => (
                <Carte
                  key={r.id}
                  onClick={() => {
                    setRubrique(r.id);
                    window.scrollTo(0, 0);
                  }}
                >
                  <div className="ej-tache">
                    <span className="ico" aria-hidden="true">
                      {r.icone}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p className="ej-gras">{r.label}</p>
                      <p className="ej-petit ej-doux">{r.aide}</p>
                    </div>
                    <span className="ej-fleche" aria-hidden="true">
                      ›
                    </span>
                  </div>
                </Carte>
              ))}
            </div>
          </Section>
        ))}

        <div style={{ marginTop: 24 }}>
          <Bouton variante="discret" onClick={onDeconnexion}>
            🚪 Se déconnecter
          </Bouton>
        </div>
      </div>
    </>
  );
}
