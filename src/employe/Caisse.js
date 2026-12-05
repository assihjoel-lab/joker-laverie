// Caisse du jour de l'employé : encaissements, dépenses, clôture du soir.
// Pas de chiffre d'affaires global ni d'historique des mois (réservés au gérant).
import { useMemo, useState } from "react";
import { useEspace, Bouton, Carte, Champ, Feuille, Ligne, Puce, Section, Titre, Vide, Coche } from "./ui";
import { encaissementsDuJour, totauxParMode, depensesDuJour, calculerCloture, resteAPayer } from "../metier/paiements";
import { nonPayees } from "../metier/commandes";
import { CATEGORIES_DEPENSE, labelMode } from "../metier/constantes";
import { francs, heure, jourISO, dateCourte, dateLongue } from "../metier/format";

export default function Caisse() {
  const { commandes, depenses, clotures, ouvrirFiche } = useEspace();
  const jour = jourISO();
  const [depense, setDepense] = useState(false);
  const [cloture, setCloture] = useState(false);

  const enc = useMemo(() => encaissementsDuJour(commandes, jour), [commandes, jour]);
  const totaux = totauxParMode(enc);
  const deps = depensesDuJour(depenses, jour);
  const totalDeps = deps.reduce((s, d) => s + (d.montant || 0), 0);
  const especesAttendues = totaux.cash - totalDeps;
  const clotureDuJour = (clotures || []).find((c) => c.dateISO === jour);
  const ecartCloture = clotureDuJour ? (clotureDuJour.ecart !== undefined ? clotureDuJour.ecart : (clotureDuJour.montantCompte || 0) - (clotureDuJour.encaisse || 0)) : 0;
  const impayees = nonPayees(commandes);
  // Argent reçu après la clôture : il n'est pas dans le comptage du soir.
  const apresCloture = clotureDuJour?.createdAt ? enc.filter((e) => e.ts && e.ts > clotureDuJour.createdAt) : [];
  const montantApresCloture = apresCloture.reduce((s, e) => s + (e.montant || 0), 0);

  return (
    <>
      <Titre>Ma caisse</Titre>
      <div className="ej-page" style={{ paddingTop: 4 }}>
        <p className="ej-doux" style={{ marginBottom: 12 }}>
          {dateLongue().replace(/^./, (l) => l.toUpperCase())}
        </p>

        <Carte>
          <p className="ej-doux ej-gras">Encaissé aujourd'hui</p>
          <p className="ej-gros">{francs(totaux.total)}</p>
          <div style={{ marginTop: 10 }}>
            <Ligne g="💵 Espèces" d={francs(totaux.cash)} />
            <Ligne g="🟢 Flooz" d={francs(totaux.flooz)} />
            <Ligne g="🔴 T-Money" d={francs(totaux.tmoney)} />
          </div>
        </Carte>

        <Carte className="attention">
          <Ligne g="Espèces encaissées" d={francs(totaux.cash)} />
          <Ligne g="− Dépenses du jour" d={francs(totalDeps)} />
          <Ligne g="= Espèces qui doivent être dans la caisse" d={francs(especesAttendues)} className="total" />
        </Carte>

        {clotureDuJour ? (
          <Carte className={ecartCloture === 0 ? "ok" : "alerte"}>
            <p className="ej-gras">🔒 Journée clôturée{clotureDuJour.employeNom ? ` par ${clotureDuJour.employeNom}` : ""}{clotureDuJour.createdAt ? ` à ${heure(clotureDuJour.createdAt)}` : ""}</p>
            {clotureDuJour.especesComptees !== undefined && <Ligne g="Espèces comptées" d={francs(clotureDuJour.especesComptees)} />}
            <Ligne g="Écart" d={francs(ecartCloture)} />
            {clotureDuJour.note && <p className="ej-petit" style={{ marginTop: 6 }}>📝 {clotureDuJour.note}</p>}
            {montantApresCloture > 0 && (
              <p className="ej-petit ej-gras" style={{ marginTop: 8 }}>
                ⚠️ {francs(montantApresCloture)} reçus après la clôture ({apresCloture.length} paiement{apresCloture.length > 1 ? "s" : ""}). Mets cet argent à part et préviens le gérant.
              </p>
            )}
          </Carte>
        ) : (
          <Bouton onClick={() => setCloture(true)}>🔒 Clôturer la journée</Bouton>
        )}

        <Section titre={`Paiements reçus (${enc.length})`}>
          {enc.length === 0 && <Vide icone="💰">Aucun paiement aujourd'hui pour l'instant.</Vide>}
          {enc.length > 0 && (
            <Carte>
              {enc.map((e, i) => (
                <button type="button" key={i} onClick={() => ouvrirFiche(e.cmdId)} style={{ all: "unset", display: "block", width: "100%", cursor: "pointer" }}>
                  <Ligne
                    g={
                      <>
                        <b>{e.cmdId}</b> · {e.client}
                        <br />
                        <span className="ej-doux ej-petit">
                          {e.ts ? heure(e.ts) : ""} · {labelMode(e.mode)}
                          {e.par ? " · " + e.par : ""}
                        </span>
                      </>
                    }
                    d={francs(e.montant)}
                  />
                </button>
              ))}
            </Carte>
          )}
        </Section>

        <Section titre={`Dépenses du jour (${deps.length})`} action={!clotureDuJour && <Bouton variante="secondaire" petit style={{ width: "auto" }} onClick={() => setDepense(true)}>➕ Ajouter</Bouton>}>
          {deps.length === 0 && <p className="ej-doux" style={{ marginBottom: 12 }}>Aucune dépense aujourd'hui.</p>}
          {deps.length > 0 && (
            <Carte>
              {deps.map((d) => (
                <Ligne key={d.id} g={<>{d.libelle}<br /><span className="ej-doux ej-petit">{d.categorie}{d.employeNom ? " · " + d.employeNom : ""}</span></>} d={francs(d.montant)} />
              ))}
            </Carte>
          )}
        </Section>

        <Section titre={`Pas encore payés (${impayees.length})`}>
          {impayees.length === 0 && <p className="ej-doux">Tout est payé. 👍</p>}
          {impayees.slice(0, 30).map((c) => (
            <Carte key={c.id} onClick={() => ouvrirFiche(c.id)}>
              <Ligne g={<><b>{c.id}</b> · {c.client}</>} d={<span className="ej-orange">{francs(resteAPayer(c))}</span>} />
            </Carte>
          ))}
        </Section>
      </div>

      {depense && <FeuilleDepense onFermer={() => setDepense(false)} />}
      {cloture && <FeuilleCloture totaux={totaux} totalDeps={totalDeps} nbPaiements={enc.length} onFermer={() => setCloture(false)} />}
    </>
  );
}

function FeuilleDepense({ onFermer }) {
  const { upsertDepense, actions, employe, notifier } = useEspace();
  const [libelle, setLibelle] = useState("");
  const [montant, setMontant] = useState("");
  const [categorie, setCategorie] = useState("Fournitures");
  const ok = libelle.trim().length >= 2 && parseInt(montant, 10) > 0;

  function valider() {
    const m = parseInt(montant, 10);
    const now = Date.now();
    upsertDepense({ id: "dep_" + now, libelle: libelle.trim(), montant: m, categorie, date: dateCourte(), dateISO: jourISO(), ts: now, employeNom: employe?.nom || "" }).catch(console.error);
    actions.journal("depense", `${libelle.trim()} · ${francs(m)} · ${categorie}`);
    notifier("✅ Dépense ajoutée");
    onFermer();
  }

  return (
    <Feuille titre="Nouvelle dépense" onFermer={onFermer}>
      <Champ label="Quoi ? *" value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Ex : savon, eau de javel, transport…" autoFocus />
      <Champ label="Montant payé en espèces (F) *" inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value.replace(/\D/g, ""))} placeholder="Ex : 1500" />
      <div className="ej-champ">
        <label>Catégorie</label>
        <div className="ej-puces">
          {CATEGORIES_DEPENSE.map((c) => (
            <Puce key={c} on={categorie === c} onClick={() => setCategorie(c)}>
              {c}
            </Puce>
          ))}
        </div>
      </div>
      <p className="ej-doux ej-petit" style={{ marginBottom: 12 }}>
        Garde le reçu ou le papier de la dépense pour le gérant.
      </p>
      <Bouton disabled={!ok} onClick={valider}>
        Enregistrer la dépense
      </Bouton>
    </Feuille>
  );
}

function FeuilleCloture({ totaux, totalDeps, nbPaiements, onFermer }) {
  const { upsertCloture, actions, employe, notifier } = useEspace();
  const [compte, setCompte] = useState("");
  const [mobileOk, setMobileOk] = useState(totaux.flooz + totaux.tmoney === 0);
  const [note, setNote] = useState("");
  const r = calculerCloture({ totaux, totalDepenses: totalDeps, especesComptees: compte });
  const saisi = compte !== "";
  const ok = saisi && mobileOk && (r.ecart === 0 || note.trim().length >= 3);

  function valider() {
    const jour = jourISO();
    const now = Date.now();
    upsertCloture({
      id: "clo_" + jour,
      dateISO: jour,
      date: dateCourte(),
      encaisse: totaux.total,
      montantCompte: r.montantCompte,
      note: note.trim(),
      createdAt: now,
      especes: totaux.cash,
      flooz: totaux.flooz,
      tmoney: totaux.tmoney,
      depenses: totalDeps,
      especesAttendues: r.especesAttendues,
      especesComptees: r.especesComptees,
      ecart: r.ecart,
      nbPaiements,
      employeId: employe?.id || null,
      employeNom: employe?.nom || "",
    }).catch(console.error);
    actions.journal("cloture", `Caisse clôturée · espèces ${francs(r.especesComptees)} · écart ${francs(r.ecart)}`);
    notifier("🔒 Journée clôturée. Bonne soirée !");
    onFermer();
  }

  return (
    <Feuille titre="Clôturer la journée" onFermer={onFermer}>
      <Carte>
        <Ligne g="Espèces qui doivent être dans la caisse" d={francs(r.especesAttendues)} className="total" />
        <p className="ej-doux ej-petit">
          {francs(totaux.cash)} encaissés − {francs(totalDeps)} de dépenses. Ne compte pas la monnaie laissée par le gérant le matin.
        </p>
      </Carte>
      <Champ label="1. Compte les espèces. Combien y a-t-il ? (F)" inputMode="numeric" value={compte} onChange={(e) => setCompte(e.target.value.replace(/\D/g, ""))} placeholder="Ex : 12500" autoFocus />
      {saisi && (
        <Carte className={r.ecart === 0 ? "ok" : "alerte"}>
          <p className="ej-gras" style={{ fontSize: 18 }}>
            {r.ecart === 0 ? "✅ La caisse est juste" : r.ecart > 0 ? `Il y a ${francs(r.ecart)} de trop` : `Il manque ${francs(-r.ecart)}`}
          </p>
          {r.ecart !== 0 && <p className="ej-petit">Recompte une fois. Si l'écart reste, explique-le ci-dessous : le gérant le verra.</p>}
        </Carte>
      )}
      {totaux.flooz + totaux.tmoney > 0 && (
        <Coche on={mobileOk} onClick={() => setMobileOk(!mobileOk)}>
          2. J'ai vérifié sur le téléphone de la boutique : {totaux.flooz > 0 ? `${francs(totaux.flooz)} reçus en Flooz` : ""}
          {totaux.flooz > 0 && totaux.tmoney > 0 ? " et " : ""}
          {totaux.tmoney > 0 ? `${francs(totaux.tmoney)} reçus en T-Money` : ""}
        </Coche>
      )}
      <Champ label={r.ecart !== 0 && saisi ? "Explication de l'écart *" : "Note pour le gérant (facultatif)"} multiligne value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : rendu de monnaie oublié, client a payé 500 F de moins…" />
      <Bouton disabled={!ok} onClick={() => window.confirm("Clôturer la journée ? Tu ne pourras plus la modifier.") && valider()}>
        🔒 Valider la clôture
      </Bouton>
    </Feuille>
  );
}
