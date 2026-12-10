// Clients & fidélité (gérant) : recherche, fiche du client, points, clients pas revenus.
import { useMemo, useState } from "react";
import { useEspace, BadgeEtape, BadgePaiement, Bouton, Carte, Champ, Compteur, Feuille, Ligne, Puce, Section, Titre, Vide } from "../employe/ui";
import { listeClients, filtrerClients, clientsAbsents } from "../metier/clientele";
import { niveau } from "../metier/calculs";
import { SOURCES_CLIENT } from "../metier/constantes";
import { ouvrirWhatsApp, messageRetour } from "../metier/messages";
import { francs, joursEntre, dateDeJourISO, telValide } from "../metier/format";

const ICONES_NIVEAU = { Bronze: "🥉", Silver: "🥈", Gold: "🥇", Platinum: "💎" };
const PAR_PAGE = 40;

export function depuisLe(jour) {
  if (!jour) return "—";
  const n = joursEntre(dateDeJourISO(jour), new Date());
  if (n <= 0) return "aujourd'hui";
  if (n === 1) return "hier";
  return `il y a ${n} jours`;
}

function Niveau({ points }) {
  const n = niveau(points || 0);
  return (
    <span className="ej-badge" style={{ marginLeft: 0 }}>
      {ICONES_NIVEAU[n.label] || "🏅"} {n.label}
    </span>
  );
}

export default function Clients({ onRetour }) {
  const { clients, commandes, rewards } = useEspace();
  const [vue, setVue] = useState("tous");
  const [recherche, setRecherche] = useState("");
  const [nb, setNb] = useState(PAR_PAGE);
  const [choisi, setChoisi] = useState(null); // clé de l'entrée ouverte

  const liste = useMemo(() => listeClients(clients, commandes), [clients, commandes]);
  const absents = useMemo(() => clientsAbsents(liste, 30), [liste]);
  const minCadeau = (rewards || []).length ? Math.min(...rewards.map((r) => r.pts || 0)) : Infinity;
  const avecCadeau = liste.filter((e) => e.points >= minCadeau).length;

  const base = vue === "absents" ? absents : liste;
  const trouves = filtrerClients(base, recherche);
  const entree = choisi ? liste.find((e) => e.cle === choisi) : null;

  return (
    <>
      <Titre onRetour={onRetour}>Clients & fidélité</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <div className="ej-chiffres" style={{ marginBottom: 14 }}>
          <div className="ej-chiffre">
            <b>{liste.length}</b>
            <span>Clients</span>
          </div>
          <div className="ej-chiffre">
            <b className={absents.length ? "ej-orange" : ""}>{absents.length}</b>
            <span>Pas revenus (30 j)</span>
          </div>
          <div className="ej-chiffre">
            <b className={avecCadeau ? "ej-vert" : ""}>{avecCadeau}</b>
            <span>Ont droit à un cadeau</span>
          </div>
        </div>

        <div className="ej-onglets" role="tablist">
          <button type="button" role="tab" aria-selected={vue === "tous"} className={`ej-onglet ${vue === "tous" ? "on" : ""}`} onClick={() => { setVue("tous"); setNb(PAR_PAGE); }}>
            👤 Tous
          </button>
          <button type="button" role="tab" aria-selected={vue === "absents"} className={`ej-onglet ${vue === "absents" ? "on" : ""}`} onClick={() => { setVue("absents"); setNb(PAR_PAGE); }}>
            😴 Pas revenus ({absents.length})
          </button>
        </div>

        <div className="ej-champ ej-recherche">
          <label htmlFor="rech-clients">Nom, téléphone ou code client</label>
          <input id="rech-clients" placeholder="Ex : Ama, 90…, CLI-AMA" value={recherche} onChange={(e) => { setRecherche(e.target.value); setNb(PAR_PAGE); }} />
        </div>

        {vue === "absents" && !recherche && absents.length > 0 && (
          <p className="ej-petit ej-doux" style={{ marginBottom: 10 }}>
            Ces clients n'ont rien déposé depuis plus de 30 jours. Un petit message les fait souvent revenir. Les meilleurs clients sont en haut.
          </p>
        )}

        {trouves.length === 0 && (
          <Vide icone={vue === "absents" ? "🎉" : "👤"}>
            {recherche ? "Aucun client ne correspond." : vue === "absents" ? "Tous vos clients sont revenus ce mois-ci." : "Aucun client pour le moment."}
          </Vide>
        )}

        {trouves.slice(0, nb).map((e) => (
          <Carte key={e.cle}>
            <div className="ej-tache">
              <button type="button" className="ej-lien-ligne" style={{ flex: 1, minWidth: 0 }} onClick={() => setChoisi(e.cle)}>
                <p className="ej-gras">
                  {e.nom} <Niveau points={e.points} />
                </p>
                <p className="ej-petit ej-doux">
                  {e.tel || "Pas de téléphone"} · {e.points} pts · {francs(e.totalDepense)}
                </p>
                <p className="ej-petit ej-doux">
                  {e.absentDepuis !== undefined ? `😴 Pas revenu depuis ${e.absentDepuis} jours` : `Dernière visite : ${depuisLe(e.derniereVisite)}`}
                  {e.enCours > 0 && <b className="ej-orange"> · {e.enCours} en cours</b>}
                </p>
              </button>
              {vue === "absents" && telValide(e.tel) ? (
                <Bouton variante="wa" petit style={{ width: "auto" }} aria-label={"Écrire à " + e.nom} onClick={() => ouvrirWhatsApp(e.tel, messageRetour(e.nom, e.points))}>
                  💬
                </Bouton>
              ) : (
                <span className="ej-fleche" aria-hidden="true">
                  ›
                </span>
              )}
            </div>
          </Carte>
        ))}
        {trouves.length > nb && (
          <Bouton variante="secondaire" onClick={() => setNb((n) => n + PAR_PAGE)}>
            Voir plus ({trouves.length - nb} autres)
          </Bouton>
        )}
      </div>

      {entree && <FicheClient e={entree} onFermer={() => setChoisi(null)} onNouvelleCle={setChoisi} />}
    </>
  );
}

function FicheClient({ e, onFermer, onNouvelleCle }) {
  const { rewards, ouvrirFiche, actions } = useEspace();
  const [points, setPoints] = useState(false);
  const n = niveau(e.points || 0);
  const source = SOURCES_CLIENT.find((s) => s.id === e.source);
  const cadeaux = (rewards || []).filter((r) => e.points >= (r.pts || 0));
  const histoPoints = (e.fiche?.historique || []).filter((h) => typeof h.pts === "number" && h.pts !== 0).slice(0, 15);

  if (points) return <FeuillePoints e={e} onFermer={() => setPoints(false)} onFait={(maj) => { setPoints(false); if (maj.id !== e.cle) onNouvelleCle(maj.id); }} />;

  return (
    <Feuille titre={e.nom} onFermer={onFermer}>
      <Carte>
        <Ligne g="Niveau" d={`${ICONES_NIVEAU[n.label] || ""} ${n.label}${n.remise ? ` (−${n.remise} % au dépôt)` : ""}`} />
        <Ligne g="Points" d={<b>{e.points} pts</b>} />
        <Ligne g="Total dépensé" d={francs(e.totalDepense)} />
        <Ligne g="Commandes" d={e.nbCommandes} />
        <Ligne g="Dernière visite" d={depuisLe(e.derniereVisite)} />
        <Ligne g="Téléphone" d={e.tel || "—"} />
        {e.codeClient && <Ligne g="Code parrainage" d={e.codeClient} />}
        {source && <Ligne g="Nous a connus par" d={`${source.icone} ${source.label}`} />}
        {!e.fiche && <p className="ej-petit ej-orange" style={{ marginTop: 8 }}>Ce client n'a pas encore de fiche (anciennes commandes). Elle sera créée si vous ajustez ses points.</p>}
      </Carte>

      <div className="ej-rangee" style={{ marginBottom: 6 }}>
        {telValide(e.tel) && (
          <Bouton variante="wa" onClick={() => ouvrirWhatsApp(e.tel, `Bonjour ${e.nom}, `)}>
            💬 WhatsApp
          </Bouton>
        )}
        <Bouton variante="secondaire" onClick={() => setPoints(true)}>
          🏅 Ajuster les points
        </Bouton>
      </div>

      {e.fiche && (
        <Carte>
          <p className="ej-gras">🔗 Lien personnel de l'appli client</p>
          <p className="ej-petit ej-doux" style={{ marginBottom: 8 }}>
            Le client y suit son linge, ses points et ses cadeaux. Il est aussi dans le QR code du ticket.
          </p>
          <div className="ej-rangee" style={{ flexWrap: "wrap" }}>
            {telValide(e.tel) && (
              <Bouton variante="wa" petit style={{ width: "auto" }} onClick={() => actions.envoyerLien({ ...e.fiche, nom: e.nom, tel: e.tel })}>
                📲 Envoyer son lien
              </Bouton>
            )}
            <Bouton
              variante="discret"
              petit
              style={{ width: "auto" }}
              onClick={() =>
                window.confirm(`Créer un nouveau lien pour ${e.nom} ? L'ancien ne marchera plus (à faire si le lien a été partagé par erreur).`) && actions.changerLien(e.fiche)
              }
            >
              ♻️ Changer son lien
            </Bouton>
          </div>
        </Carte>
      )}

      {cadeaux.length > 0 && (
        <Carte className="ok">
          <p className="ej-gras" style={{ marginBottom: 4 }}>🎁 A droit à :</p>
          <p className="ej-petit">{cadeaux.map((r) => `${r.emoji || "🎁"} ${r.label} (${r.pts} pts)`).join(" · ")}</p>
          <p className="ej-petit ej-doux" style={{ marginTop: 4 }}>Le cadeau se donne au moment de la remise du linge.</p>
        </Carte>
      )}

      <Section titre={`Commandes (${e.commandes.length})`}>
        {e.commandes.length === 0 && <p className="ej-petit ej-doux">Aucune commande trouvée.</p>}
        {e.commandes.slice(0, 20).map((c) => (
          <Carte key={c.id} onClick={() => ouvrirFiche(c.id)}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
              <div style={{ minWidth: 0 }}>
                <p className="ej-gras">
                  {c.id} · {francs(c.total)}
                </p>
                <p className="ej-petit ej-doux">{c.date}</p>
              </div>
              <div style={{ textAlign: "right" }}>
                <BadgeEtape c={c} /> <BadgePaiement c={c} />
              </div>
            </div>
          </Carte>
        ))}
        {e.commandes.length > 20 && <p className="ej-petit ej-doux">… et {e.commandes.length - 20} plus anciennes (voir Factures).</p>}
      </Section>

      {histoPoints.length > 0 && (
        <Section titre="Historique des points">
          <div className="ej-hist">
            {histoPoints.map((h, i) => (
              <div key={i}>
                <p className="ej-petit">
                  <b className={h.pts > 0 ? "ej-vert" : "ej-rouge"}>
                    {h.pts > 0 ? "+" : ""}
                    {h.pts} pts
                  </b>{" "}
                  · {h.desc || "—"}
                </p>
                <p className="ej-petit ej-doux">{h.date}</p>
              </div>
            ))}
          </div>
        </Section>
      )}
    </Feuille>
  );
}

const RAISONS = ["Geste commercial", "Erreur de saisie", "Ancienne carte de fidélité", "Parrainage"];

function FeuillePoints({ e, onFermer, onFait }) {
  const { actions } = useEspace();
  const [sens, setSens] = useState("ajouter");
  const [nombre, setNombre] = useState("10");
  const [raison, setRaison] = useState("");
  const n = parseInt(nombre, 10) || 0;
  const delta = sens === "ajouter" ? n : -n;
  const apres = Math.max(0, (e.points || 0) + delta);
  const ok = n > 0 && raison.trim().length >= 3;

  return (
    <Feuille titre={`Points de ${e.nom}`} onFermer={onFermer}>
      <p className="ej-doux" style={{ marginBottom: 12 }}>
        Solde actuel : <b>{e.points} pts</b>. Le changement et sa raison sont notés au journal.
      </p>
      <div className="ej-rangee" style={{ marginBottom: 12 }}>
        <Puce on={sens === "ajouter"} onClick={() => setSens("ajouter")}>
          ➕ Ajouter
        </Puce>
        <Puce on={sens === "retirer"} onClick={() => setSens("retirer")}>
          ➖ Retirer
        </Puce>
      </div>
      <div className="ej-champ">
        <label>Nombre de points</label>
        <Compteur pas={5} min={0} label="Nombre de points" valeur={nombre} onChange={setNombre} />
      </div>
      <div className="ej-puces" style={{ marginBottom: 8 }}>
        {RAISONS.map((r) => (
          <Puce key={r} on={raison === r} onClick={() => setRaison(r)}>
            {r}
          </Puce>
        ))}
      </div>
      <Champ label="Raison *" value={raison} onChange={(ev) => setRaison(ev.target.value)} placeholder="Pourquoi ce changement ?" />
      <Carte className="attention">
        <Ligne g="Nouveau solde" d={<b>{apres} pts</b>} className="total" />
        <p className="ej-petit ej-doux">Niveau : {niveau(apres).label}</p>
      </Carte>
      <Bouton disabled={!ok} onClick={() => onFait(actions.ajusterPoints(e, delta, raison.trim()))}>
        💾 Enregistrer
      </Bouton>
      {!ok && n > 0 && (
        <p className="ej-doux ej-petit" style={{ marginTop: 8, textAlign: "center" }}>
          Indique la raison.
        </p>
      )}
    </Feuille>
  );
}
