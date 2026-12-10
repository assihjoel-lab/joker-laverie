// Interface du comptoir : navigation, actions sur les commandes, journal.
// Avec gerant = true, c'est le côté gérant : mêmes écrans du comptoir, plus le
// tableau de bord, l'argent et la gestion, et des corrections réservées au gérant.
import { useEffect, useMemo, useRef, useState } from "react";
import "./employe.css";
import "../gerant/gerant.css";
import { EspaceContext } from "./ui";
import Accueil from "./Accueil";
import Depot from "./Depot";
import Atelier from "./Atelier";
import Remise from "./Remise";
import Caisse from "./Caisse";
import FicheCommande from "./FicheCommande";
import Guide from "./Guide";
import TableauDeBord from "../gerant/TableauDeBord";
import Argent from "../gerant/Argent";
import Gestion from "../gerant/Gestion";
import { estDemo, reinitialiserDemo, ecrireDoc, supprimerDoc } from "../data/backend";
import { allerA, infoEtape, etapeDe } from "../metier/etapes";
import { ajouterPaiement, majEtatPaiement, paiementsDe } from "../metier/paiements";
import { recalculer, trouverClient } from "../metier/calculs";
import { clientDeCommande, clientApresChangement, appliquerCadeau, tachesAFaire } from "../metier/commandes";
import { commandeModifiee, paiementRetire, clientApresSuppression, alertesGerant } from "../metier/gestion";
import { pointsAjustes, nouvelleFiche } from "../metier/clientele";
import { mouvementStock as calculerMouvement } from "../metier/stock";
import { ouvrirWhatsApp, messageRelance, messageLivreur, messageLien } from "../metier/messages";
import { nouveauJeton, estJeton, lienSuivi, suivisAMettreAJour, avisACopier, msDe } from "../metier/suivi";
import { demandesOuvertes, demandeFermee, commandeAvecLivraison } from "../metier/demandes";
import { fmt, dateCourte, heure } from "../metier/format";
import { labelMode, TARIFS_INIT } from "../metier/constantes";

const ONGLETS = [
  { id: "accueil", label: "Accueil", icone: "🏠" },
  { id: "depot", label: "Dépôt", icone: "➕" },
  { id: "atelier", label: "Atelier", icone: "🧺" },
  { id: "remise", label: "Remise", icone: "🤝" },
  { id: "caisse", label: "Caisse", icone: "💰" },
];

const ONGLETS_GERANT = [
  { id: "accueil", label: "Accueil", icone: "📊" },
  { id: "depot", label: "Dépôt", icone: "➕" },
  { id: "atelier", label: "Atelier", icone: "🧺" },
  { id: "remise", label: "Remise", icone: "🤝" },
  { id: "argent", label: "Argent", icone: "💰" },
  { id: "gestion", label: "Gestion", icone: "⚙️" },
];

export default function EspaceEmploye(props) {
  const { employe, commandes, upsertCmd, clients, upsertClient, upsertJournal, upsertLivreur, onDeconnexion, gerant = false } = props;
  const tarifs = props.tarifs && props.tarifs.length > 0 ? props.tarifs : TARIFS_INIT;
  const [onglet, setOnglet] = useState("accueil");
  const [ficheId, setFicheId] = useState(null);
  const [remiseId, setRemiseId] = useState(null);
  // Où ouvrir l'écran demandé (étape de l'atelier, jour de l'argent, rubrique de gestion).
  const [cible, setCible] = useState({});
  const [guide, setGuide] = useState(false);
  const [toast, setToast] = useState(null);
  const minuterie = useRef(null);

  // Fond clair sur toute la page tant que l'interface employé est affichée.
  // Côté gérant : la page peut prendre toute la largeur (ordinateur) ; index.html limite #root à 420 px.
  useEffect(() => {
    const avant = document.body.style.background;
    document.body.style.background = "#f2f5fb";
    const racine = document.getElementById("root");
    const largeurAvant = racine ? racine.style.maxWidth : "";
    if (gerant && racine) racine.style.maxWidth = "none";
    return () => {
      document.body.style.background = avant;
      if (racine) racine.style.maxWidth = largeurAvant;
    };
  }, [gerant]);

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
  const { avis = [], demandes = [], paiementConfig } = props;

  // ── Fiches de suivi de l'appli client (voir metier/suivi.js) ──
  // Écrites par tout appareil de l'équipe, seulement quand leur contenu change.
  // Un petit lot à la fois : chaque écriture relance l'effet pour le lot suivant.
  const syncEnPanne = useRef(false);
  const clientsActuels = useRef(clients);
  const dejaEcrits = useRef(new Map()); // jeton → empreinte déjà écrite par cet appareil
  clientsActuels.current = clients;
  useEffect(() => {
    const t = setTimeout(async () => {
      avisACopier(commandes, avis).forEach((c) => upsertCmd(c).catch((e) => console.warn("avis", e?.code || e)));
      const aEcrire = suivisAMettreAJour({ clients, commandes, avis, paiement: paiementConfig || {} });
      for (const sv of aEcrire.slice(0, 25)) {
        // Lien changé entre-temps (« Changer son lien ») : ne jamais réécrire l'ancien.
        const encore = (clientsActuels.current || []).find((c) => c.id === sv.fiche.id);
        if (!encore || encore.jeton !== sv.jeton) continue;
        // Déjà écrit par cet appareil : si un autre appareil calcule autrement (heure du téléphone
        // mal réglée…), on ne se renvoie pas la balle sans fin.
        if (dejaEcrits.current.get(sv.jeton) === sv.hash) continue;
        try {
          await ecrireDoc("suivi", sv.jeton, sv.contenu, false);
          await upsertClient({ id: sv.fiche.id, suiviHash: sv.hash });
          dejaEcrits.current.set(sv.jeton, sv.hash);
          syncEnPanne.current = false;
        } catch (e) {
          // Base pas encore prête (règles) ou hors connexion : on réessaiera au prochain changement.
          if (!syncEnPanne.current) console.warn("suivi", e?.code || e);
          syncEnPanne.current = true;
          break;
        }
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [commandes, clients, avis, paiementConfig, upsertCmd, upsertClient]);

  // Côté gérant : un lien pour chaque client qui n'en a pas encore (une seule fois par fiche).
  const jetonsDonnes = useRef(new Set());
  useEffect(() => {
    if (!gerant) return undefined;
    const sans = (clients || []).filter((c) => c.id && !estJeton(c.jeton) && !jetonsDonnes.current.has(c.id)).slice(0, 50);
    if (sans.length === 0) return undefined;
    const t = setTimeout(() => {
      sans.forEach((c) => {
        jetonsDonnes.current.add(c.id);
        upsertClient({ id: c.id, jeton: nouveauJeton() }).catch((e) => console.warn("jeton", e?.code || e));
      });
    }, 2000);
    return () => clearTimeout(t);
  }, [gerant, clients, upsertClient]);

  // Fiche client d'une commande (ou d'une entrée de la liste des clients).
  function ficheDe(c) {
    return clientDeCommande(clients, c) || trouverClient(clients, { nom: c.client || c.nom, tel: c.tel }) || null;
  }

  // Lien personnel d'un client (sa fiche) ; crée son jeton s'il n'en a pas encore.
  function lienDeFiche(fiche) {
    if (!fiche || !fiche.id) return null;
    if (estJeton(fiche.jeton)) return lienSuivi(fiche.jeton);
    const jeton = nouveauJeton();
    upsertClient({ id: fiche.id, jeton }).catch(erreur);
    return lienSuivi(jeton);
  }

  // Lien personnel du client d'une commande.
  function lienPour(c) {
    return lienDeFiche(ficheDe(c));
  }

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
      ouvrirWhatsApp(c.tel, messageRelance(c, lienPour(c)));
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
    lienPour,
    lienDeFiche,
    // Envoie au client son lien personnel sur WhatsApp (fiche = fiche client).
    envoyerLien(fiche) {
      const lien = lienDeFiche(fiche);
      if (!lien) return false;
      const ok = ouvrirWhatsApp(fiche.tel, messageLien(String(fiche.nom || "").split(" ")[0], lien));
      journal("lien", `${fiche.nom} · lien de suivi envoyé`);
      return ok;
    },
    // ── Demandes de l'appli client ──
    demandeTraitee(d, commandeId) {
      props.upsertDemande(demandeFermee(d, "traitee", { par, commandeId })).catch(erreur);
      journal("demande", `${d.nom} · ${d.numero || ""} → commande ${commandeId}`);
    },
    refuserDemande(d, raison) {
      props.upsertDemande(demandeFermee(d, "refusee", { par, raison })).catch(erreur);
      journal("demande", `${d.nom} · ${d.numero || ""} refusée${raison ? " · " + raison : ""}`);
      notifier("Demande retirée de la liste");
    },
    organiserLivraison(d) {
      const c = commandes.find((x) => String(x.id) === String(d.commandeId));
      if (!c) return null;
      const maj = commandeAvecLivraison(c, d, par);
      enregistrer(maj, c);
      props.upsertDemande(demandeFermee(d, "traitee", { par, commandeId: c.id })).catch(erreur);
      journal("livraison", `${c.client} · ${c.id} · livraison demandée par le client`);
      notifier(`🛵 Livraison ajoutée au ticket ${c.id}`);
      return maj;
    },
    // ── Réservé au gérant ──
    // Nouveau lien pour un client (l'ancien ne marche plus).
    changerLien(fiche) {
      const ancien = fiche.jeton;
      const jeton = nouveauJeton();
      upsertClient({ id: fiche.id, jeton, suiviHash: "" }).catch(erreur);
      if (estJeton(ancien)) supprimerDoc("suivi", ancien).catch((e) => console.warn("suivi", e?.code || e));
      journal("lien", `${fiche.nom} · nouveau lien de suivi (l'ancien ne marche plus)`);
      notifier("🔗 Nouveau lien créé");
      return lienSuivi(jeton);
    },
    modifierCommande(c, champs) {
      const { commande, resume } = commandeModifiee(c, champs, par);
      upsertCmd(commande).catch(erreur);
      const cli = clientDeCommande(clients, c);
      if (cli) {
        let maj = clientApresChangement(cli, commande);
        if (commande.total !== c.total) maj = { ...maj, totalDepense: Math.max(0, (cli.totalDepense || 0) + (commande.total - c.total)) };
        if (commande.tel && commande.tel !== c.tel) maj = { ...maj, tel: commande.tel };
        upsertClient(maj).catch(erreur);
      }
      journal("modif_commande", `${c.client} · ${c.id} · ${resume}`);
      notifier("✏️ Commande modifiée");
      return commande;
    },
    retirerPaiement(c, index, raison) {
      const p = paiementsDe(c)[index];
      if (!p) return c;
      const maj = paiementRetire(c, index, raison, par);
      enregistrer(maj, c);
      journal("correction_paiement", `${c.client} · ${c.id} · ${fmt(p.montant)} F ${labelMode(p.mode)} retiré · ${raison}`);
      notifier(`↩️ Paiement de ${fmt(p.montant)} F retiré`);
      return maj;
    },
    supprimerCommande(c, raison) {
      props.removeCmd(String(c.id)).catch(erreur);
      const cli = clientDeCommande(clients, c);
      if (cli) upsertClient(clientApresSuppression(cli, c)).catch(erreur);
      journal("suppression", `${c.client} · ${c.id} · ${fmt(c.total)} F${raison ? " · " + raison : ""}`);
      setFicheId(null);
      notifier(`🗑️ Commande ${c.id} supprimée`);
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
    // Points ajoutés ou retirés à la main par le gérant (entrée de listeClients).
    ajusterPoints(entree, delta, raison) {
      const fiche = entree.fiche || nouvelleFiche(entree, dateCourte());
      const maj = pointsAjustes(fiche, delta, raison, dateCourte());
      const reel = maj.points - (fiche.points || 0);
      upsertClient(maj).catch(erreur);
      journal("points", `${entree.nom} · ${reel > 0 ? "+" : ""}${reel} pts · ${raison} · solde ${maj.points} pts`);
      notifier(`🏅 ${entree.nom} : ${maj.points} points`);
      return maj;
    },
    // Entrée ou sortie de stock (lessive, sacs…).
    mouvementStock(produit, type, qte, note) {
      const { produit: maj, mvt } = calculerMouvement(produit, { type, qte, note }, par);
      props.upsertProduit(maj).catch(erreur);
      props.upsertStockMvt(mvt).catch(erreur);
      journal("stock", `${produit.nom} · ${type === "entree" ? "+" : "−"}${fmt(mvt.qte)} ${produit.unite || ""} · reste ${fmt(maj.stock)}${mvt.note ? " · " + mvt.note : ""}`);
      notifier(`${type === "entree" ? "📥" : "📤"} ${produit.nom} : ${fmt(maj.stock)} ${produit.unite || ""}`);
      return maj;
    },
  };

  const taches = useMemo(() => tachesAFaire(commandes), [commandes]);
  const demandesAFaire = useMemo(() => demandesOuvertes(demandes), [demandes]);
  const ouvertLe = useRef(Date.now());
  const demandesVues = useRef(new Set());
  useEffect(() => {
    const nouvelles = demandesAFaire.filter((d) => !demandesVues.current.has(d.id) && msDe(d.creeLe) > ouvertLe.current - 60000);
    demandesAFaire.forEach((d) => demandesVues.current.add(d.id));
    if (nouvelles.length === 0) return;
    const d = nouvelles[nouvelles.length - 1];
    notifier(`📲 Nouvelle demande de ${d.type === "livraison" ? "livraison" : "ramassage"} : ${d.nom}`);
    try {
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    } catch (e) {
      // pas de vibreur : tant pis
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demandesAFaire]);
  const nbPrets = commandes.filter((c) => etapeDe(c) === "pret").length;
  const { journal: journalListe, clotures, produits } = props;
  const alertes = useMemo(
    () => (gerant ? alertesGerant({ commandes, journal: journalListe, clotures, produits, taches }) : []),
    [gerant, commandes, journalListe, clotures, produits, taches]
  );
  const onglets = gerant ? ONGLETS_GERANT : ONGLETS;

  function aller(id, opts = {}) {
    setOnglet(id);
    if (id === "remise") setRemiseId(opts.commandeId || null);
    setCible({ ...opts, n: Date.now() });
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
    demandesAFaire,
    gerant,
    alertes,
    cible,
  };

  const fiche = ficheId ? commandes.find((c) => c.id === ficheId) : null;

  return (
    <EspaceContext.Provider value={ctx}>
      <div className={gerant ? "ej gerant" : "ej"} data-onglet={onglet}>
        {estDemo && (
          <div className="ej-demo">
            MODE DÉMO — rien n'est enregistré dans la vraie base ·{" "}
            <button type="button" onClick={() => window.confirm("Remettre la démo à zéro ?") && reinitialiserDemo()} style={{ background: "none", border: "none", textDecoration: "underline", fontWeight: 800, padding: 0 }}>
              remettre à zéro
            </button>
          </div>
        )}

        {onglet === "accueil" && (gerant ? <TableauDeBord /> : <Accueil onDeconnexion={onDeconnexion} />)}
        {onglet === "depot" && <Depot key={"depot" + (cible.demande ? cible.n : "")} />}
        {onglet === "atelier" && <Atelier etapeInitiale={cible.etape} key={"atelier" + (cible.etape ? cible.n : "")} />}
        {onglet === "remise" && <Remise commandeInitiale={remiseId} key={"remise" + (remiseId || "")} />}
        {onglet === "caisse" && !gerant && <Caisse />}
        {onglet === "argent" && gerant && <Argent key={"argent" + (cible.n || "")} />}
        {onglet === "gestion" && gerant && <Gestion key={"gestion" + (cible.n || "")} />}

        {fiche && <FicheCommande c={fiche} onFermer={() => setFicheId(null)} />}
        {guide && <Guide onFermer={() => setGuide(false)} />}
        {toast && (
          <div className="ej-toast" role="status">
            {toast}
          </div>
        )}

        <nav className="ej-nav" aria-label="Menu principal">
          {gerant && (
            <div className="ej-nav-marque" aria-hidden="true">
              JOKER <span>Gérant</span>
            </div>
          )}
          {onglets.map((o) => (
            <button type="button" key={o.id} className={onglet === o.id ? "on" : ""} onClick={() => aller(o.id)} aria-current={onglet === o.id ? "page" : undefined}>
              <span className="ico" aria-hidden="true">
                {o.icone}
              </span>
              {o.label}
              {o.id === "accueil" && !gerant && taches.length + demandesAFaire.length > 0 && <span className="pastille">{taches.length + demandesAFaire.length}</span>}
              {o.id === "accueil" && gerant && alertes.length + demandesAFaire.length > 0 && <span className="pastille">{alertes.length + demandesAFaire.length}</span>}
              {o.id === "remise" && nbPrets > 0 && <span className="pastille" style={{ background: "#0e8f47" }}>{nbPrets}</span>}
            </button>
          ))}
        </nav>
      </div>
    </EspaceContext.Provider>
  );
}
