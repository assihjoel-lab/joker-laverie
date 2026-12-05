// Interface de l'employé au comptoir : navigation, actions sur les commandes, journal.
import { useEffect, useMemo, useRef, useState } from "react";
import "./employe.css";
import { EspaceContext } from "./ui";
import Accueil from "./Accueil";
import Depot from "./Depot";
import Atelier from "./Atelier";
import Remise from "./Remise";
import Caisse from "./Caisse";
import FicheCommande from "./FicheCommande";
import Guide from "./Guide";
import { estDemo, reinitialiserDemo } from "../data/backend";
import { allerA, infoEtape, etapeDe } from "../metier/etapes";
import { ajouterPaiement, majEtatPaiement } from "../metier/paiements";
import { recalculer } from "../metier/calculs";
import { clientDeCommande, clientApresChangement, appliquerCadeau, tachesAFaire } from "../metier/commandes";
import { ouvrirWhatsApp, messageRelance, messageLivreur } from "../metier/messages";
import { fmt, dateCourte, heure } from "../metier/format";
import { labelMode, TARIFS_INIT } from "../metier/constantes";

const ONGLETS = [
  { id: "accueil", label: "Accueil", icone: "🏠" },
  { id: "depot", label: "Dépôt", icone: "➕" },
  { id: "atelier", label: "Atelier", icone: "🧺" },
  { id: "remise", label: "Remise", icone: "🤝" },
  { id: "caisse", label: "Caisse", icone: "💰" },
];

export default function EspaceEmploye(props) {
  const { employe, commandes, upsertCmd, clients, upsertClient, upsertJournal, upsertLivreur, onDeconnexion } = props;
  const tarifs = props.tarifs && props.tarifs.length > 0 ? props.tarifs : TARIFS_INIT;
  const [onglet, setOnglet] = useState("accueil");
  const [ficheId, setFicheId] = useState(null);
  const [remiseId, setRemiseId] = useState(null);
  const [guide, setGuide] = useState(false);
  const [toast, setToast] = useState(null);
  const minuterie = useRef(null);

  // Fond clair sur toute la page tant que l'interface employé est affichée.
  useEffect(() => {
    const avant = document.body.style.background;
    document.body.style.background = "#f2f5fb";
    return () => {
      document.body.style.background = avant;
    };
  }, []);

  function notifier(texte) {
    clearTimeout(minuterie.current);
    setToast(texte);
    minuterie.current = setTimeout(() => setToast(null), 2800);
  }

  function erreur(e) {
    console.error(e);
    notifier("⚠️ Problème d'enregistrement. Vérifie la connexion.");
  }

  const par = employe?.nom || "";

  function journal(type, detail) {
    upsertJournal({
      id: "j_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      employeId: employe?.id || null,
      employeNom: par,
      type,
      detail,
      date: dateCourte(),
      heure: heure(Date.now()),
      ts: Date.now(),
    }).catch(erreur);
  }

  // Enregistre la commande et garde la fiche client à jour (statut, total).
  function enregistrer(c, ancien) {
    upsertCmd(c).catch(erreur);
    const cli = clientDeCommande(clients, ancien || c);
    if (!cli) return;
    let maj = clientApresChangement(cli, c);
    if (ancien && ancien.total !== c.total) {
      maj = { ...maj, totalDepense: Math.max(0, (cli.totalDepense || 0) + (c.total - ancien.total)) };
    }
    upsertClient(maj).catch(erreur);
  }

  const actions = {
    journal,
    enregistrer,
    avancer(c, etape, extra = {}) {
      const maj = allerA(c, etape, par, extra);
      enregistrer(maj, c);
      journal("statut", `${c.client} · ${c.id} → ${infoEtape(etape).label}`);
      return maj;
    },
    encaisser(c, montant, mode) {
      const maj = ajouterPaiement(c, { montant, mode, par });
      enregistrer(maj, c);
      journal("paiement", `${c.client} · ${c.id} · ${fmt(montant)} F · ${labelMode(mode)}`);
      notifier(`✅ ${fmt(montant)} F encaissés (${labelMode(mode)})`);
      return maj;
    },
    confirmerPoids(c, poids) {
      const p = parseFloat(String(poids).replace(",", "."));
      if (!p || p <= 0) return c;
      const maj = majEtatPaiement({ ...recalculer(c, { nouveauPoids: p }), poidsStatut: "confirmed" });
      enregistrer(maj, c);
      journal("poids", `${c.client} · ${c.id} · ${p} kg · nouveau total ${fmt(maj.total)} F`);
      notifier(`⚖️ Poids confirmé : ${p} kg — total ${fmt(maj.total)} F`);
      return maj;
    },
    validerLivraison(c) {
      const maj = { ...c, livraisonStatut: "confirmed" };
      enregistrer(maj, c);
      journal("livraison", `${c.client} · ${c.id} · livraison validée`);
      return maj;
    },
    refuserLivraison(c) {
      const maj = { ...c, livraison: null, livraisonStatut: null };
      enregistrer(maj, c);
      journal("livraison", `${c.client} · ${c.id} · livraison annulée`);
      return maj;
    },
    assignerLivreur(c, l) {
      const maj = { ...c, livreurNom: l.nom, livreurTel: l.tel, livraisonStatut: "confirmed" };
      enregistrer(maj, c);
      upsertLivreur({ ...l, courses: (l.courses || 0) + 1 }).catch(erreur);
      journal("livraison", `${c.client} · ${c.id} · confié à ${l.nom}`);
      if (l.tel) ouvrirWhatsApp(l.tel, messageLivreur(maj));
      return maj;
    },
    relancer(c) {
      ouvrirWhatsApp(c.tel, messageRelance(c));
      const maj = { ...c, relanceLe: Date.now() };
      upsertCmd(maj).catch(erreur);
      journal("relance", `${c.client} · ${c.id} · relancé sur WhatsApp`);
      return maj;
    },
    remettre(c, raisonSansPaiement) {
      const extra = { remisLe: Date.now(), remisPar: par };
      if (raisonSansPaiement) extra.remiseSansPaiement = raisonSansPaiement;
      const maj = allerA(c, "remis", par, extra);
      enregistrer(maj, c);
      journal("statut", `${c.client} · ${c.id} → Remis${raisonSansPaiement ? " SANS PAIEMENT : " + raisonSansPaiement : ""}`);
      return maj;
    },
    donnerCadeau(c, r) {
      const cli = clientDeCommande(clients, c);
      if (!cli || (cli.points || 0) < r.pts) return c;
      const { clientMaj, cmdMaj } = appliquerCadeau(cli, c, r, dateCourte());
      const cmd = majEtatPaiement(cmdMaj);
      upsertClient(clientApresChangement(clientMaj, cmd)).catch(erreur);
      upsertCmd(cmd).catch(erreur);
      journal("cadeau", `${c.client} · ${c.id} · ${r.label} (−${r.pts} pts)`);
      notifier(`🎁 ${r.label} offert à ${c.client}`);
      return cmd;
    },
  };

  const taches = useMemo(() => tachesAFaire(commandes), [commandes]);
  const nbPrets = commandes.filter((c) => etapeDe(c) === "pret").length;

  function aller(id, opts = {}) {
    setOnglet(id);
    if (id === "remise") setRemiseId(opts.commandeId || null);
    setFicheId(null);
    window.scrollTo(0, 0);
  }

  const ctx = {
    ...props,
    tarifs,
    employe,
    actions,
    notifier,
    aller,
    ouvrirFiche: setFicheId,
    ouvrirGuide: () => setGuide(true),
    taches,
  };

  const fiche = ficheId ? commandes.find((c) => c.id === ficheId) : null;

  return (
    <EspaceContext.Provider value={ctx}>
      <div className="ej">
        {estDemo && (
          <div className="ej-demo">
            MODE DÉMO — rien n'est enregistré dans la vraie base ·{" "}
            <button type="button" onClick={() => window.confirm("Remettre la démo à zéro ?") && reinitialiserDemo()} style={{ background: "none", border: "none", textDecoration: "underline", fontWeight: 800, padding: 0 }}>
              remettre à zéro
            </button>
          </div>
        )}

        {onglet === "accueil" && <Accueil onDeconnexion={onDeconnexion} />}
        {onglet === "depot" && <Depot key={"depot"} />}
        {onglet === "atelier" && <Atelier />}
        {onglet === "remise" && <Remise commandeInitiale={remiseId} key={"remise" + (remiseId || "")} />}
        {onglet === "caisse" && <Caisse />}

        {fiche && <FicheCommande c={fiche} onFermer={() => setFicheId(null)} />}
        {guide && <Guide onFermer={() => setGuide(false)} />}
        {toast && (
          <div className="ej-toast" role="status">
            {toast}
          </div>
        )}

        <nav className="ej-nav" aria-label="Menu principal">
          {ONGLETS.map((o) => (
            <button type="button" key={o.id} className={onglet === o.id ? "on" : ""} onClick={() => aller(o.id)} aria-current={onglet === o.id ? "page" : undefined}>
              <span className="ico" aria-hidden="true">
                {o.icone}
              </span>
              {o.label}
              {o.id === "accueil" && taches.length > 0 && <span className="pastille">{taches.length}</span>}
              {o.id === "remise" && nbPrets > 0 && <span className="pastille" style={{ background: "#0e8f47" }}>{nbPrets}</span>}
            </button>
          ))}
        </nav>
      </div>
    </EspaceContext.Provider>
  );
}
