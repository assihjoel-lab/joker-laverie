// Appli client JOKER (adresse /c) : suivi du linge avec le lien personnel, fidélité,
// ramassage à domicile, avis. Elle ne lit JAMAIS les commandes ni les fiches clients
// de la boutique : seulement la fiche de suivi du client (voir metier/suivi.js).
import { useEffect, useState } from "react";
import "../employe/employe.css";
import "./client.css";
import { estDemo, reinitialiserDemo } from "../data/backend";
import { promoActive } from "../metier/calculs";
import { jetonDeAdresse, lienGarde, garderLien, ancienLien, useSuivi, useReglage, useListePublique } from "./donnees";
import { ClientContext } from "./commun";
import Accueil from "./Accueil";
import Commandes from "./Commandes";
import Fidelite, { Friperie } from "./Fidelite";
import Ramassage from "./Ramassage";

const ONGLETS = [
  { id: "accueil", label: "Accueil", icone: "🏠" },
  { id: "commandes", label: "Mon linge", icone: "🧺" },
  { id: "fidelite", label: "Fidélité", icone: "🏅" },
  { id: "friperie", label: "Friperie", icone: "👗" },
];

export default function ClientApp() {
  // Lien personnel : celui de l'adresse (QR code, message WhatsApp), sinon celui gardé sur le téléphone.
  const [jeton, setJeton] = useState(() => jetonDeAdresse() || lienGarde());
  const [ancien] = useState(ancienLien);
  const suivi = useSuivi(jeton);
  const tarifs = useReglage("tarifs", []);
  const rewards = useReglage("rewards", []);
  const statut = useReglage("statut", null);
  const promos = useListePublique("promos");
  const friperie = useListePublique("friperie");
  const [onglet, setOnglet] = useState(() => (jetonDeAdresse() ? "commandes" : "accueil"));
  const [ramassage, setRamassage] = useState(false);
  const [toast, setToast] = useState("");

  // Le téléphone retient le lien seulement s'il mène bien à une fiche (pas un lien changé ou mal recopié).
  useEffect(() => {
    if (jeton && suivi && suivi !== "erreur") garderLien(jeton);
  }, [jeton, suivi]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Fiche introuvable : le lien gardé ne marche plus (lien changé par la boutique).
  function oublierLien() {
    garderLien(null);
    setJeton(null);
    window.history.replaceState(null, "", "/c");
  }

  const fiche = suivi && suivi !== "erreur" ? suivi : null;
  const onglets = ONGLETS.filter((o) => o.id !== "friperie" || friperie.length > 0);
  const nbEnCours = fiche ? (fiche.commandes || []).filter((c) => c.etape !== "remis").length : 0;

  const ctx = {
    jeton,
    suivi,
    fiche,
    ancien,
    tarifs: Array.isArray(tarifs) ? tarifs : [],
    rewards: Array.isArray(rewards) ? rewards : [],
    statut,
    promo: promoActive(promos),
    friperie,
    aller: (id) => {
      setOnglet(id);
      window.scrollTo(0, 0);
    },
    ouvrirRamassage: () => setRamassage(true),
    oublierLien,
    notifier: setToast,
  };

  return (
    <ClientContext.Provider value={ctx}>
      <div className="ej jc">
        {estDemo && (
          <div className="ej-demo">
            DÉMO — appli client · <a href="/">boutique</a> ·{" "}
            <button type="button" onClick={() => window.confirm("Remettre la démo à zéro ?") && reinitialiserDemo()} style={{ background: "none", border: "none", textDecoration: "underline", fontWeight: 800, padding: 0 }}>
              remettre à zéro
            </button>
          </div>
        )}

        <header className="ej-entete jc-entete">
          <img src="/icon-192.png" alt="" width="44" height="44" />
          <div>
            <h1>JOKER LAVERIE</h1>
            <p className="sous">{fiche?.prenom ? `Bonjour ${fiche.prenom} 👋` : "Laverie & pressing · Agoè-Cacavéli"}</p>
          </div>
        </header>

        <main className="ej-page">
          {onglet === "accueil" && <Accueil />}
          {onglet === "commandes" && <Commandes />}
          {onglet === "fidelite" && <Fidelite />}
          {onglet === "friperie" && <Friperie />}
        </main>

        {ramassage && <Ramassage onFermer={() => setRamassage(false)} />}
        {toast && (
          <div className="ej-toast" role="status">
            {toast}
          </div>
        )}

        <nav className="ej-nav" aria-label="Menu">
          {onglets.map((o) => (
            <button type="button" key={o.id} className={onglet === o.id ? "on" : ""} onClick={() => ctx.aller(o.id)} aria-current={onglet === o.id ? "page" : undefined}>
              <span className="ico" aria-hidden="true">
                {o.icone}
              </span>
              {o.label}
              {o.id === "commandes" && nbEnCours > 0 && <span className="pastille" style={{ background: "#1a3ebd" }}>{nbEnCours}</span>}
            </button>
          ))}
        </nav>
      </div>
    </ClientContext.Provider>
  );
}
