// Gestion (gérant) : la liste des rubriques. Chaque rubrique est un écran simple.
import { useState } from "react";
import { useEspace, Bouton, Carte, Section, Titre } from "../employe/ui";
import Employes from "./Employes";
import Journal from "./Journal";
import Tarifs from "./Tarifs";
import Livreurs from "./Livreurs";
import Reglages from "./Reglages";

const RUBRIQUES = [
  { id: "employes", icone: "👥", label: "Employés & codes PIN", aide: "Ajouter, modifier ou retirer un employé" },
  { id: "journal", icone: "📜", label: "Journal", aide: "Tout ce qui a été fait, par qui et quand" },
  { id: "tarifs", icone: "🏷️", label: "Tarifs", aide: "Services et prix" },
  { id: "livreurs", icone: "🛵", label: "Livreurs", aide: "Ajouter ou désactiver un livreur" },
  { id: "reglages", icone: "⚙️", label: "Réglages", aide: "Flooz / T-Money, objectif, boutique fermée" },
];

// Pas encore refaites : elles s'ouvrent dans l'ancien tableau de bord.
const ANCIENNES = [
  { id: "clients", icone: "👤", label: "Clients" },
  { id: "fidelite", icone: "🏅", label: "Fidélité" },
  { id: "recompenses", icone: "🎁", label: "Cadeaux fidélité" },
  { id: "avisgerant", icone: "⭐", label: "Avis clients" },
  { id: "promos", icone: "🏷️", label: "Promotions" },
  { id: "stock", icone: "📦", label: "Stock" },
  { id: "factures", icone: "🧾", label: "Factures" },
];

const ECRANS = { employes: Employes, journal: Journal, tarifs: Tarifs, livreurs: Livreurs, reglages: Reglages };

export default function Gestion() {
  const { cible, onAncienEcran, onDeconnexion } = useEspace();
  const [rubrique, setRubrique] = useState(ECRANS[cible?.rubrique] ? cible.rubrique : null);

  // Une rubrique pas encore refaite demandée depuis l'accueil (ex. stock bas).
  const ancienne = ANCIENNES.find((a) => a.id === cible?.rubrique);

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
        {ancienne && onAncienEcran && (
          <Carte className="attention">
            <p className="ej-gras" style={{ marginBottom: 8 }}>
              {ancienne.icone} {ancienne.label} : cette rubrique est encore dans l'ancien tableau de bord.
            </p>
            <Bouton variante="secondaire" petit onClick={() => onAncienEcran(ancienne.id)}>
              Ouvrir {ancienne.label}
            </Bouton>
          </Carte>
        )}

        <div className="ej-menu">
          {RUBRIQUES.map((r) => (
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

        {onAncienEcran && (
          <Section titre="Bientôt ici (ancien tableau de bord)">
            <div className="ej-puces" style={{ marginBottom: 8 }}>
              {ANCIENNES.map((a) => (
                <button type="button" key={a.id} className="ej-puce" onClick={() => onAncienEcran(a.id)}>
                  {a.icone} {a.label}
                </button>
              ))}
            </div>
            <p className="ej-petit ej-doux">Ces rubriques s'ouvrent dans l'ancien écran, le temps de les refaire.</p>
          </Section>
        )}

        <div style={{ marginTop: 24 }}>
          <Bouton variante="discret" onClick={onDeconnexion}>
            🚪 Se déconnecter
          </Bouton>
        </div>
      </div>
    </>
  );
}
