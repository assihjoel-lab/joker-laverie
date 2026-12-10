// Accueil du gérant : la boutique d'un coup d'œil (argent, employés, commandes, mois).
import { useMemo, useState } from "react";
import { useEspace, Bouton, Carte, Feuille, Champ, Ligne } from "../employe/ui";
import { ETAPES_ATELIER } from "../metier/etapes";
import { encaissementsDuJour, totauxParMode, depensesDuJour } from "../metier/paiements";
import {
  activiteDuJour,
  dernieresActions,
  estSensible,
  compteParEtape,
  comparaisonMois,
  argentParJour,
  derniersJours,
  meilleursClients,
  objectifEnNombre,
  clotureDu,
  ecartDe,
  labelMois,
  moisDe,
} from "../metier/gestion";
import { francs, heure, jourISO, dateLongue, dateDeJourISO } from "../metier/format";
import { iconeJournal } from "./Journal";
import Demandes from "../employe/Demandes";

export default function TableauDeBord() {
  const { commandes, depenses, clotures, journal, objectifJour, statutLaverie, saveStatutLaverie, taches, alertes, aller, ouvrirFiche, ouvrirGuide, actions, onDeconnexion, notifier } = useEspace();
  const [fermeture, setFermeture] = useState(false);
  const jour = jourISO();
  const ouvert = !statutLaverie || statutLaverie.ouvert !== false;

  // ── Argent du jour ──
  const enc = useMemo(() => encaissementsDuJour(commandes, jour), [commandes, jour]);
  const totaux = totauxParMode(enc);
  const totalDeps = depensesDuJour(depenses, jour).reduce((s, d) => s + (d.montant || 0), 0);
  const objectif = objectifEnNombre(objectifJour);
  const progression = Math.min(100, Math.round((totaux.total / objectif) * 100));
  const clo = clotureDu(clotures, jour);

  // ── Employés ──
  const activite = useMemo(() => activiteDuJour(journal, jour), [journal, jour]);
  const recentes = useMemo(() => dernieresActions(journal, 5), [journal]);

  // ── Commandes ──
  const parEtape = useMemo(() => compteParEtape(commandes), [commandes]);
  const retards = taches.filter((t) => t.type === "retard");
  const relances = taches.filter((t) => t.type === "relance");

  // ── Mois ──
  const comp = useMemo(() => comparaisonMois(commandes, depenses), [commandes, depenses]);
  const trenteJours = useMemo(() => argentParJour(commandes, depenses, derniersJours(30, jour)), [commandes, depenses, jour]);
  const mois = moisDe();
  const top = useMemo(() => meilleursClients(commandes, mois + "-01", jour, 5), [commandes, mois, jour]);

  function ouvrirAlerte(a) {
    if (a.cible.fiche) ouvrirFiche(a.cible.fiche);
    else aller(a.cible.onglet, a.cible);
  }

  function basculerBoutique() {
    if (ouvert) setFermeture(true);
    else {
      saveStatutLaverie({ ...(statutLaverie || {}), ouvert: true }).catch(console.error);
      actions.journal("reglage", "Boutique indiquée ouverte");
      notifier("🔓 Boutique indiquée ouverte");
    }
  }

  return (
    <>
      <header className="ej-entete">
        <div className="ej-entete-ligne">
          <div>
            <h1>Tableau de bord</h1>
            <p className="sous">{dateLongue().replace(/^./, (l) => l.toUpperCase())}</p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="ej-entete-btn" onClick={ouvrirGuide}>
              📖 Guide
            </button>
            <button type="button" className="ej-entete-btn" onClick={onDeconnexion} aria-label="Se déconnecter">
              🚪
            </button>
          </div>
        </div>
        <button type="button" className={`ej-boutique ${ouvert ? "ouverte" : "fermee"}`} onClick={basculerBoutique} aria-pressed={ouvert}>
          <span className="voyant" aria-hidden="true" />
          <span style={{ flex: 1, textAlign: "left" }}>
            {ouvert ? "Boutique ouverte" : "Boutique fermée"}
            {!ouvert && statutLaverie?.message ? <span className="msg"> · {statutLaverie.message}</span> : null}
          </span>
          <span className="action">{ouvert ? "Fermer" : "Ouvrir"}</span>
        </button>
      </header>

      <div className="ej-page">
        <Demandes />

        {/* ── À regarder ── */}
        <div className="ej-bloc-titre">
          <h2>À regarder</h2>
        </div>
        {alertes.length === 0 ? (
          <Carte className="ok">
            <p className="ej-gras">✅ Rien d'anormal pour l'instant.</p>
          </Carte>
        ) : (
          <div className="ej-alertes">
            {alertes.map((a) => (
              <Carte key={a.cle} className={a.niveau === "rouge" ? "alerte" : "attention"} onClick={() => ouvrirAlerte(a)}>
                <div className="ej-tache">
                  <span className="ico" aria-hidden="true">
                    {a.icone}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="ej-gras">{a.titre}</p>
                    {a.detail && <p className="ej-petit ej-doux">{a.detail}</p>}
                  </div>
                  <span className="ej-fleche" aria-hidden="true">
                    ›
                  </span>
                </div>
              </Carte>
            ))}
          </div>
        )}

        <div className="ej-grille">
          {/* ── Argent du jour ── */}
          <section className="ej-bloc" aria-labelledby="bloc-argent">
            <div className="ej-bloc-titre">
              <h2 id="bloc-argent">💰 Argent du jour</h2>
              <button type="button" className="ej-lien" onClick={() => aller("argent")}>
                Détail ›
              </button>
            </div>
            <Carte>
              <p className="ej-doux ej-gras">Encaissé aujourd'hui</p>
              <p className="ej-gros">{francs(totaux.total)}</p>
              <div className="ej-jauge" role="progressbar" aria-valuenow={progression} aria-valuemin={0} aria-valuemax={100} aria-label="Objectif du jour">
                <span style={{ width: progression + "%" }} />
              </div>
              <p className="ej-petit ej-doux" style={{ marginBottom: 8 }}>
                {progression} % de l'objectif ({francs(objectif)})
              </p>
              <Ligne g="💵 Espèces" d={francs(totaux.cash)} />
              <Ligne g="🟢 Flooz" d={francs(totaux.flooz)} />
              <Ligne g="🔴 T-Money" d={francs(totaux.tmoney)} />
              <Ligne g="− Dépenses" d={francs(totalDeps)} />
              <Ligne g="Espèces attendues en caisse" d={francs(totaux.cash - totalDeps)} className="total" />
              {clo ? (
                <p className={`ej-petit ej-gras ${ecartDe(clo) === 0 ? "ej-vert" : "ej-rouge"}`} style={{ marginTop: 8 }}>
                  🔒 Clôturée{clo.employeNom ? ` par ${clo.employeNom}` : ""}
                  {clo.createdAt ? ` à ${heure(clo.createdAt)}` : ""} · écart {francs(ecartDe(clo))}
                </p>
              ) : (
                <p className="ej-petit ej-doux" style={{ marginTop: 8 }}>
                  🔓 Caisse pas encore clôturée
                </p>
              )}
            </Carte>
          </section>

          {/* ── Employés ── */}
          <section className="ej-bloc" aria-labelledby="bloc-employes">
            <div className="ej-bloc-titre">
              <h2 id="bloc-employes">👥 Employés aujourd'hui</h2>
              <button type="button" className="ej-lien" onClick={() => aller("gestion", { rubrique: "journal" })}>
                Journal ›
              </button>
            </div>
            <Carte>
              {activite.length === 0 && <p className="ej-doux">Personne n'a encore rien fait aujourd'hui.</p>}
              {activite.map((e) => (
                <div key={e.cle} className="ej-employe">
                  <p className="ej-gras">{e.nom}</p>
                  <p className="ej-petit ej-doux">
                    de {heure(e.premiere)} à {heure(e.derniere)} · {e.nb} action{e.nb > 1 ? "s" : ""}
                  </p>
                  <p className="ej-petit">
                    ➕ {e.depots} dépôt{e.depots > 1 ? "s" : ""} · 🤝 {e.remises} remise{e.remises > 1 ? "s" : ""} · 💰 {e.encaissements} encaissement{e.encaissements > 1 ? "s" : ""}
                  </p>
                </div>
              ))}
            </Carte>
            {recentes.length > 0 && (
              <Carte>
                <p className="ej-doux ej-gras ej-petit" style={{ marginBottom: 6 }}>
                  Dernières actions
                </p>
                <div className="ej-hist">
                  {recentes.map((e) => (
                    <div key={e.id || e.ts} className={estSensible(e) ? "sensible" : ""}>
                      <span className="ej-doux ej-petit">{e.ts ? heure(e.ts) : e.heure}</span> {iconeJournal(e)} <b>{e.employeNom || "?"}</b> · <span className="ej-petit">{e.detail}</span>
                    </div>
                  ))}
                </div>
              </Carte>
            )}
          </section>

          {/* ── Commandes ── */}
          <section className="ej-bloc" aria-labelledby="bloc-commandes">
            <div className="ej-bloc-titre">
              <h2 id="bloc-commandes">🧺 Commandes</h2>
              <button type="button" className="ej-lien" onClick={() => aller("atelier")}>
                Atelier ›
              </button>
            </div>
            <div className="ej-etapes">
              {ETAPES_ATELIER.map((e) => (
                <button type="button" key={e.id} className={`ej-chiffre ${e.id === "pret" ? "pret" : ""}`} onClick={() => aller("atelier", { etape: e.id })}>
                  <b>{parEtape[e.id]}</b>
                  <span>
                    {e.icone} {e.label}
                  </span>
                </button>
              ))}
            </div>
            {retards.length > 0 && (
              <Carte className="alerte">
                <p className="ej-gras" style={{ marginBottom: 4 }}>
                  ⏰ En retard ({retards.length})
                </p>
                {retards.slice(0, 5).map((t) => (
                  <button type="button" key={t.cle} className="ej-lien-ligne" onClick={() => ouvrirFiche(t.c.id)}>
                    <b>{t.c.id}</b> · {t.c.client} · <span className="ej-petit">{t.detail}</span>
                  </button>
                ))}
              </Carte>
            )}
            {relances.length > 0 && (
              <Carte>
                <p className="ej-gras" style={{ marginBottom: 6 }}>
                  📣 Prêt depuis longtemps ({relances.length})
                </p>
                {relances.slice(0, 5).map((t) => (
                  <div key={t.cle} className="ej-tache" style={{ marginBottom: 6 }}>
                    <button type="button" className="ej-lien-ligne" style={{ flex: 1 }} onClick={() => ouvrirFiche(t.c.id)}>
                      <b>{t.c.id}</b> · {t.c.client}
                      <br />
                      <span className="ej-petit ej-doux">{t.titre}</span>
                    </button>
                    {t.c.tel && (
                      <Bouton variante="wa" petit style={{ width: "auto" }} onClick={() => actions.relancer(t.c)}>
                        Relancer
                      </Bouton>
                    )}
                  </div>
                ))}
              </Carte>
            )}
            {retards.length === 0 && relances.length === 0 && <p className="ej-doux ej-petit">Aucun retard, aucune relance à faire.</p>}
          </section>

          {/* ── Mois ── */}
          <section className="ej-bloc" aria-labelledby="bloc-mois">
            <div className="ej-bloc-titre">
              <h2 id="bloc-mois">📈 {labelMois(mois).replace(/^./, (l) => l.toUpperCase())}</h2>
              <button type="button" className="ej-lien" onClick={() => aller("argent", { vue: "mois" })}>
                Mois ›
              </button>
            </div>
            <Carte>
              <p className="ej-doux ej-gras">Encaissé ce mois-ci</p>
              <p className="ej-gros">{francs(comp.actuel.encaisse)}</p>
              <p className="ej-petit" style={{ marginBottom: 8 }}>
                {comp.evolution === null ? (
                  <span className="ej-doux">Pas de chiffres le mois dernier à la même date.</span>
                ) : (
                  <span className={comp.evolution >= 0 ? "ej-vert ej-gras" : "ej-rouge ej-gras"}>
                    {comp.evolution >= 0 ? "▲ +" : "▼ "}
                    {comp.evolution} % par rapport au mois dernier à la même date ({francs(comp.avant.encaisse)})
                  </span>
                )}
              </p>
              <Ligne g="− Dépenses du mois" d={francs(comp.actuel.depenses)} />
              <Ligne g="= Reste" d={francs(comp.actuel.reste)} className="total" />
              <Graphique jours={trenteJours} />
            </Carte>
            {top.length > 0 && (
              <Carte>
                <p className="ej-doux ej-gras ej-petit" style={{ marginBottom: 6 }}>
                  Meilleurs clients du mois
                </p>
                {top.map((t, i) => (
                  <Ligne key={t.cle} g={`${i + 1}. ${t.client} (${t.nb} commande${t.nb > 1 ? "s" : ""})`} d={francs(t.total)} />
                ))}
              </Carte>
            )}
          </section>
        </div>
      </div>

      {fermeture && <FeuilleFermeture onFermer={() => setFermeture(false)} />}
    </>
  );
}

// Petit graphique en barres des 30 derniers jours (encaissé par jour).
function Graphique({ jours }) {
  const max = Math.max(1, ...jours.map((j) => j.encaisse));
  const total = jours.reduce((s, j) => s + j.encaisse, 0);
  const [choisi, setChoisi] = useState(null);
  const j = choisi !== null ? jours[choisi] : null;
  return (
    <div className="ej-graph">
      <p className="ej-petit ej-doux" style={{ margin: "10px 0 6px" }}>
        {j
          ? `${dateDeJourISO(j.jour).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} : ${francs(j.encaisse)}`
          : `30 derniers jours : ${francs(total)} (touchez une barre)`}
      </p>
      <div className="barres" role="img" aria-label={`Encaissé par jour sur 30 jours, total ${francs(total)}`}>
        {jours.map((x, i) => (
          <button
            type="button"
            key={x.jour}
            className={`barre ${i === jours.length - 1 ? "auj" : ""} ${choisi === i ? "on" : ""}`}
            style={{ height: Math.max(2, Math.round((x.encaisse / max) * 100)) + "%" }}
            onClick={() => setChoisi(choisi === i ? null : i)}
            aria-label={`${x.jour} : ${francs(x.encaisse)}`}
          />
        ))}
      </div>
    </div>
  );
}

// Fermer la boutique : le message est affiché dans l'appli client.
function FeuilleFermeture({ onFermer }) {
  const { statutLaverie, saveStatutLaverie, actions, notifier } = useEspace();
  const [message, setMessage] = useState(statutLaverie?.message || "Nous sommes actuellement fermés.");
  return (
    <Feuille titre="Indiquer la boutique fermée ?" onFermer={onFermer}>
      <p className="ej-doux" style={{ marginBottom: 12 }}>
        Les clients le verront dans leur appli. Le comptoir continue de fonctionner normalement.
      </p>
      <Champ label="Message pour les clients" multiligne value={message} onChange={(e) => setMessage(e.target.value)} />
      <Bouton
        variante="danger"
        onClick={() => {
          saveStatutLaverie({ ...(statutLaverie || {}), ouvert: false, message: message.trim() }).catch(console.error);
          actions.journal("reglage", "Boutique indiquée fermée" + (message.trim() ? " · " + message.trim() : ""));
          notifier("🔒 Boutique indiquée fermée");
          onFermer();
        }}
      >
        🔒 Indiquer fermée
      </Bouton>
    </Feuille>
  );
}
