// Fiche complète d'une commande : client, articles, étapes, paiement, livraison, ticket.
import { useState } from "react";
import { useEspace, Bouton, Carte, Feuille, Ligne, Section, Puce, Coche, Champ, BadgeEtape, Compteur } from "./ui";
import { FeuillePret } from "./Atelier";
import ModifierCommande from "../gerant/ModifierCommande";
import { remarquesDe } from "./CarteCommande";
import { ETAPES, etapeDe, etapeSuivante, infoEtape } from "../metier/etapes";
import { lignesDe, montantLigne, estAuKilo } from "../metier/calculs";
import { noteClient, commentaireClient, clientDeCommande } from "../metier/commandes";
import { paiementsDe, resteAPayer } from "../metier/paiements";
import { imprimerTicket } from "../metier/tickets";
import { ouvrirWhatsApp, messageDepot, messagePret, messageInstructionsPaiement } from "../metier/messages";
import { MODES_PAIEMENT, FLOOZ_DEFAUT, TMONEY_DEFAUT, labelMode, labelLivraison } from "../metier/constantes";
import { francs, quand, heure, telValide, telInternational } from "../metier/format";

export default function FicheCommande({ c, onFermer }) {
  const { actions, livreurs, aller, gerant, clients } = useEspace();
  const avis = noteClient(c);
  const fiche = clientDeCommande(clients, c);
  const etape = etapeDe(c);
  const suivante = etapeSuivante(etape);
  const [pourPret, setPourPret] = useState(false);
  const [poids, setPoids] = useState(String(c.poids || ""));
  const [choixEtape, setChoixEtape] = useState(false);
  // Réservé au gérant : modifier, retirer un paiement, supprimer.
  const [modifier, setModifier] = useState(false);
  const [retrait, setRetrait] = useState(null);
  const [suppression, setSuppression] = useState(false);
  const remarques = remarquesDe(c);
  const reste = resteAPayer(c);
  const livreursActifs = (livreurs || []).filter((l) => l.actif !== false);

  if (pourPret) return <FeuillePret c={c} onFermer={() => setPourPret(false)} />;
  if (gerant && modifier) return <ModifierCommande c={c} onFermer={() => setModifier(false)} />;
  if (gerant && retrait !== null) return <FeuilleRetrait c={c} index={retrait} onFermer={() => setRetrait(null)} />;
  if (gerant && suppression) return <FeuilleSuppression c={c} onFermer={() => setSuppression(false)} />;

  function avancerVers(e) {
    setChoixEtape(false);
    if (e === "pret") setPourPret(true);
    else if (e === "remis") aller("remise", { commandeId: c.id });
    else actions.avancer(c, e);
  }

  return (
    <Feuille titre={`Ticket ${c.id}`} onFermer={onFermer}>
      <Carte>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <div>
            <p className="ej-gras" style={{ fontSize: 19 }}>
              {c.client}
            </p>
            <p className="ej-doux">{c.tel || "Pas de téléphone"}</p>
          </div>
          <BadgeEtape etape={etape} />
        </div>
        {telValide(c.tel) && (
          <div className="ej-rangee" style={{ marginTop: 10 }}>
            <a className="ej-btn secondaire petit" href={`tel:+${telInternational(c.tel)}`} style={{ textDecoration: "none" }}>
              📞 Appeler
            </a>
            <Bouton variante="wa" petit onClick={() => ouvrirWhatsApp(c.tel, etape === "pret" ? messagePret(c, actions.lienPour(c)) : messageDepot(c, actions.lienPour(c)))}>
              💬 WhatsApp
            </Bouton>
            {fiche && (
              <Bouton variante="secondaire" petit onClick={() => actions.envoyerLien(fiche)}>
                🔗 Envoyer son lien
              </Bouton>
            )}
          </div>
        )}
      </Carte>

      {suivante && (
        <div className="ej-pile" style={{ marginBottom: 12 }}>
          <Bouton variante={suivante === "pret" || suivante === "remis" ? "vert" : "primaire"} onClick={() => avancerVers(suivante)}>
            {suivante === "remis" ? "🤝 Remettre au client" : `→ Passer à : ${infoEtape(suivante).icone} ${infoEtape(suivante).label}`}
          </Bouton>
          {etape !== "pret" && (
            <Bouton variante="discret" onClick={() => setChoixEtape(!choixEtape)}>
              Sauter une étape…
            </Bouton>
          )}
          {choixEtape && (
            <div className="ej-puces">
              {ETAPES.filter((e) => ETAPES.findIndex((x) => x.id === e.id) > ETAPES.findIndex((x) => x.id === suivante) && e.id !== "remis").map((e) => (
                <Puce key={e.id} onClick={() => avancerVers(e.id)}>
                  {e.icone} {e.label}
                </Puce>
              ))}
            </div>
          )}
        </div>
      )}

      {c.poidsStatut === "estimated" && (
        <Carte className="attention">
          <p className="ej-gras">⚖️ Poids estimé à {c.poids} kg — pèse le linge</p>
          <div style={{ margin: "10px 0" }}>
            <Compteur decimal pas={0.5} min={0} label="Poids réel en kilos" valeur={poids} onChange={setPoids} />
          </div>
          <Bouton petit disabled={!(parseFloat(poids) > 0)} onClick={() => actions.confirmerPoids(c, poids)}>
            Confirmer le poids réel
          </Bouton>
        </Carte>
      )}

      <Section titre="Articles">
        <Carte>
          {c.nbPieces ? <Ligne g="Nombre de pièces" d={c.nbPieces} /> : null}
          {lignesDe(c).map((l, i) => (
            <Ligne key={i} g={`${l.label} (${estAuKilo(l) ? (l.poids || "?") + " kg" : l.qte + " pc"})`} d={francs(montantLigne(l))} />
          ))}
          {c.pochesVerifiees && <p className="ej-vert ej-petit ej-gras" style={{ marginTop: 6 }}>✓ Poches vérifiées au dépôt</p>}
          {remarques.length > 0 && (
            <div style={{ marginTop: 6 }}>
              {remarques.map((r, i) => (
                <span className="ej-remarque" key={i}>
                  ⚠ {r}
                </span>
              ))}
            </div>
          )}
          <p className="ej-doux ej-petit" style={{ marginTop: 8 }}>
            Déposé le {c.date}
            {c.employeNom ? ` par ${c.employeNom}` : ""} · promis {quand(c.heureRetrait)}
            {c.emplacement ? ` · rangé : ${c.emplacement}` : ""}
          </p>
        </Carte>
      </Section>

      <Section titre="Paiement">
        <Carte className={reste === 0 ? "ok" : ""}>
          <Ligne g="Total" d={francs(c.total)} />
          {paiementsDe(c).map((p, i) => (
            <Ligne
              key={i}
              g={`${labelMode(p.mode)}${p.ts ? " · " + quand(p.ts) : ""}${p.par ? " · " + p.par : ""}`}
              d={
                <>
                  {francs(p.montant)}
                  {gerant && (
                    <button type="button" className="ej-mini" onClick={() => setRetrait(i)} aria-label={`Retirer le paiement de ${francs(p.montant)}`}>
                      Retirer
                    </button>
                  )}
                </>
              }
            />
          ))}
          {gerant &&
            (c.paiementsAnnules || []).map((p, i) => (
              <Ligne key={"a" + i} className="annule" g={`Retiré par ${p.annulePar || "?"} ${quand(p.annuleLe)} · ${p.raison || ""}`} d={francs(p.montant)} />
            ))}
          <Ligne g={reste > 0 ? "Reste à payer" : "Paiement"} d={reste > 0 ? francs(reste) : "✓ Payé"} className="total" />
        </Carte>
        {reste > 0 && <PaiementForm key={reste} c={c} />}
      </Section>

      {c.livraison && (
        <Section titre="🛵 Livraison">
          <Carte>
            <Ligne g="Type" d={labelLivraison(c.livraison)} />
            <Ligne g="Adresse" d={c.adresse || "—"} />
            <Ligne g="Frais" d={francs(c.fraisLiv || c.livraisonFrais || 0)} />
            <Ligne g="Livreur" d={c.livreurNom || (c.livraisonStatut === "pending" ? "À organiser" : "—")} />
          </Carte>
          {c.livraisonStatut === "pending" && (
            <>
              <p className="ej-gras" style={{ margin: "6px 0 8px" }}>
                Confier la course à :
              </p>
              <div className="ej-pile">
                {livreursActifs.map((l) => (
                  <Bouton key={l.id} variante="secondaire" onClick={() => actions.assignerLivreur(c, l)}>
                    🛵 {l.nom}
                  </Bouton>
                ))}
                {livreursActifs.length === 0 && <p className="ej-doux">Aucun livreur enregistré. Le gérant peut en ajouter.</p>}
                <Bouton variante="discret" onClick={() => actions.validerLivraison(c)}>
                  Valider sans livreur (on s'en occupe nous-mêmes)
                </Bouton>
                <Bouton variante="discret" onClick={() => window.confirm("Annuler la livraison ? Le client devra venir lui-même.") && actions.refuserLivraison(c)}>
                  Annuler la livraison
                </Bouton>
              </div>
            </>
          )}
        </Section>
      )}

      {(c.etapes || []).length > 0 && (
        <Section titre="Historique">
          <div className="ej-hist">
            {c.etapes.map((e, i) => (
              <div key={i}>
                <b>{infoEtape(e.etape).label}</b>{" "}
                <span className="ej-doux ej-petit">
                  {quand(e.ts)}
                  {e.par ? " · " + e.par : ""}
                </span>
              </div>
            ))}
            {c.relanceLe && (
              <div>
                <b>Relancé sur WhatsApp</b> <span className="ej-doux ej-petit">{quand(c.relanceLe)}</span>
              </div>
            )}
            {gerant &&
              (c.modifs || []).map((m, i) => (
                <div key={"m" + i}>
                  <b>Modifiée</b>{" "}
                  <span className="ej-doux ej-petit">
                    {quand(m.ts)}
                    {m.par ? " · " + m.par : ""} · {m.resume}
                  </span>
                </div>
              ))}
          </div>
        </Section>
      )}

      {avis !== null && (
        <Section titre="Avis du client">
          <Carte className={avis <= 2 ? "alerte" : avis === 3 ? "attention" : "ok"}>
            <p className="ej-avis-etoiles" aria-label={`${avis} sur 5`}>
              {"★".repeat(avis)}
              {"☆".repeat(Math.max(0, 5 - avis))}
            </p>
            {commentaireClient(c) && <p style={{ marginTop: 6, fontStyle: "italic" }}>« {commentaireClient(c)} »</p>}
          </Carte>
        </Section>
      )}

      <Section titre="Ticket">
        <div className="ej-rangee">
          <Bouton variante="secondaire" petit onClick={() => imprimerTicket(c, "58mm", actions.lienPour(c))}>
            🖨️ 58 mm
          </Bouton>
          <Bouton variante="secondaire" petit onClick={() => imprimerTicket(c, "80mm", actions.lienPour(c))}>
            🖨️ 80 mm
          </Bouton>
        </div>
        <p className="ej-doux ej-petit" style={{ marginTop: 8 }}>
          Créé à {heure(c.createdAt)}
        </p>
      </Section>

      {gerant && (
        <Section titre="Corrections (gérant)">
          <div className="ej-pile">
            <Bouton variante="secondaire" onClick={() => setModifier(true)}>
              ✏️ Modifier la commande
            </Bouton>
            <Bouton variante="danger" onClick={() => setSuppression(true)}>
              🗑️ Supprimer la commande
            </Bouton>
          </div>
        </Section>
      )}
    </Feuille>
  );
}

// Retirer un paiement saisi par erreur (gérant). La raison est notée au journal.
function FeuilleRetrait({ c, index, onFermer }) {
  const { actions } = useEspace();
  const p = paiementsDe(c)[index];
  const [raison, setRaison] = useState("");
  if (!p) return null;
  const ok = raison.trim().length >= 3;
  return (
    <Feuille titre="Retirer un paiement" onFermer={onFermer}>
      <Carte className="attention">
        <Ligne g={`${labelMode(p.mode)}${p.ts ? " · " + quand(p.ts) : ""}${p.par ? " · " + p.par : ""}`} d={francs(p.montant)} className="total" />
        <p className="ej-petit">
          Ce paiement ne comptera plus dans la caisse ni dans les chiffres. Il reste visible dans la fiche et au journal.
        </p>
      </Carte>
      <Champ label="Pourquoi ? *" multiligne value={raison} onChange={(e) => setRaison(e.target.value)} placeholder="Ex : saisi deux fois, le client n'a finalement pas payé…" autoFocus />
      <Bouton
        variante="danger"
        disabled={!ok}
        onClick={() => {
          actions.retirerPaiement(c, index, raison.trim());
          onFermer();
        }}
      >
        ↩️ Retirer {francs(p.montant)}
      </Bouton>
    </Feuille>
  );
}

// Supprimer une commande saisie par erreur (gérant).
function FeuilleSuppression({ c, onFermer }) {
  const { actions } = useEspace();
  const [raison, setRaison] = useState("");
  const paye = paiementsDe(c).reduce((s, p) => s + (p.montant || 0), 0);
  const ok = raison.trim().length >= 3;
  return (
    <Feuille titre={`Supprimer ${c.id} ?`} onFermer={onFermer}>
      <Carte className="alerte">
        <p className="ej-gras">
          {c.client} · {francs(c.total)}
        </p>
        <p className="ej-petit" style={{ marginTop: 6 }}>
          La commande disparaît de l'atelier, de la caisse et de l'historique du client. On ne peut pas revenir en arrière.
        </p>
        {paye > 0 && (
          <p className="ej-petit ej-gras" style={{ marginTop: 6 }}>
            ⚠️ {francs(paye)} déjà encaissés sur cette commande ne compteront plus dans les chiffres.
          </p>
        )}
      </Carte>
      <Champ label="Pourquoi ? *" multiligne value={raison} onChange={(e) => setRaison(e.target.value)} placeholder="Ex : commande en double, erreur de saisie…" autoFocus />
      <Bouton variante="danger" disabled={!ok} onClick={() => actions.supprimerCommande(c, raison.trim())}>
        🗑️ Supprimer définitivement
      </Bouton>
    </Feuille>
  );
}

// Encaisser tout ou partie du reste à payer.
export function PaiementForm({ c }) {
  const { actions, paiementConfig } = useEspace();
  const reste = resteAPayer(c);
  const [mode, setMode] = useState("cash");
  const [montant, setMontant] = useState(String(reste));
  const [vu, setVu] = useState(false);
  const m = Math.min(reste, parseInt(montant, 10) || 0);
  const mobile = mode !== "cash";
  const numero = mode === "flooz" ? paiementConfig?.flooz || FLOOZ_DEFAUT : paiementConfig?.tmoney || TMONEY_DEFAUT;

  return (
    <Carte>
      <p className="ej-gras" style={{ marginBottom: 8 }}>
        Encaisser
      </p>
      <div className="ej-puces" style={{ marginBottom: 12 }}>
        {MODES_PAIEMENT.map((x) => (
          <Puce
            key={x.id}
            on={mode === x.id}
            onClick={() => {
              setMode(x.id);
              setVu(false);
            }}
          >
            {x.icone} {x.label}
          </Puce>
        ))}
      </div>
      <Champ label="Montant reçu (F)" inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value.replace(/\D/g, ""))} aide={m > 0 && m < reste ? `Paiement partiel : il restera ${francs(reste - m)}` : null} />
      {mobile && (
        <>
          <p style={{ marginBottom: 10 }}>
            Le client envoie <b>{francs(m)}</b> au <b>{numero}</b>.
          </p>
          {telValide(c.tel) && (
            <Bouton variante="wa" petit style={{ marginBottom: 10 }} onClick={() => ouvrirWhatsApp(c.tel, messageInstructionsPaiement(c, mode, numero, m))}>
              💬 Envoyer le numéro au client
            </Bouton>
          )}
          <Coche on={vu} onClick={() => setVu(!vu)}>
            J'ai vu la confirmation {labelMode(mode)} sur le téléphone de la boutique
          </Coche>
        </>
      )}
      <Bouton variante="vert" disabled={m <= 0 || (mobile && !vu)} onClick={() => actions.encaisser(c, m, mode)}>
        💰 Encaisser {francs(m)}
      </Bouton>
    </Carte>
  );
}
