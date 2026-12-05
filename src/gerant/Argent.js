// Argent (gérant) : un jour au choix (encaissements, dépenses, clôture) ou un mois entier.
// Toutes les sommes comptent par date de paiement.
import { useMemo, useState } from "react";
import { useEspace, Bouton, Carte, Champ, Feuille, Ligne, Puce, Section, Titre, Vide } from "../employe/ui";
import { encaissementsDuJour, totauxParMode, depensesDuJour, calculerCloture } from "../metier/paiements";
import { resumeMois, moisDe, moisPrecedent, moisSuivant, labelMois, decalerJour, clotureDu, ecartDe, clotureCorrigee, objectifEnNombre, GERANT } from "../metier/gestion";
import { CATEGORIES_DEPENSE, labelMode } from "../metier/constantes";
import { francs, heure, jourISO, dateCourte, dateDeJourISO, quand } from "../metier/format";
import { FeuilleObjectif } from "./Reglages";

function grandeDate(jour) {
  const aujourdhui = jourISO();
  const texte = dateDeJourISO(jour).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  if (jour === aujourdhui) return "Aujourd'hui";
  if (jour === decalerJour(aujourdhui, -1)) return "Hier";
  return texte.replace(/^./, (l) => l.toUpperCase());
}

export default function Argent() {
  const { cible } = useEspace();
  const [vue, setVue] = useState(cible?.vue === "mois" ? "mois" : "jour");
  const [jour, setJour] = useState(cible?.jour || jourISO());
  const [mois, setMois] = useState(moisDe());

  return (
    <>
      <Titre>Argent</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <div className="ej-onglets" role="tablist">
          <button type="button" role="tab" aria-selected={vue === "jour"} className={`ej-onglet ${vue === "jour" ? "on" : ""}`} onClick={() => setVue("jour")}>
            📅 Jour
          </button>
          <button type="button" role="tab" aria-selected={vue === "mois"} className={`ej-onglet ${vue === "mois" ? "on" : ""}`} onClick={() => setVue("mois")}>
            🗓️ Mois
          </button>
        </div>
        {vue === "jour" ? (
          <VueJour jour={jour} setJour={setJour} />
        ) : (
          <VueMois
            mois={mois}
            setMois={setMois}
            ouvrirJour={(j) => {
              setJour(j);
              setVue("jour");
              window.scrollTo(0, 0);
            }}
          />
        )}
      </div>
    </>
  );
}

// ── Un jour ──
function VueJour({ jour, setJour }) {
  const { commandes, depenses, clotures, objectifJour, ouvrirFiche } = useEspace();
  const [depense, setDepense] = useState(null); // {} = nouvelle, objet = à corriger
  const [cloture, setCloture] = useState(false);
  const [objectif, setObjectif] = useState(false);
  const aujourdhui = jourISO();

  const enc = useMemo(() => encaissementsDuJour(commandes, jour), [commandes, jour]);
  const totaux = totauxParMode(enc);
  const deps = depensesDuJour(depenses, jour);
  const totalDeps = deps.reduce((s, d) => s + (d.montant || 0), 0);
  const clo = clotureDu(clotures, jour);
  const ecart = ecartDe(clo);
  const apres = clo?.createdAt ? enc.filter((e) => e.ts && e.ts > clo.createdAt) : [];
  const montantApres = apres.reduce((s, e) => s + (e.montant || 0), 0);
  const obj = objectifEnNombre(objectifJour);

  return (
    <>
      <div className="ej-navdate">
        <button type="button" onClick={() => setJour(decalerJour(jour, -1))} aria-label="Jour précédent">
          ←
        </button>
        <p className="ej-gras">{grandeDate(jour)}</p>
        <button type="button" onClick={() => setJour(decalerJour(jour, 1))} disabled={jour >= aujourdhui} aria-label="Jour suivant">
          →
        </button>
      </div>

      <div className="ej-grille">
        <div>
          <Carte>
            <p className="ej-doux ej-gras">Encaissé</p>
            <p className="ej-gros">{francs(totaux.total)}</p>
            <Ligne g="💵 Espèces" d={francs(totaux.cash)} />
            <Ligne g="🟢 Flooz" d={francs(totaux.flooz)} />
            <Ligne g="🔴 T-Money" d={francs(totaux.tmoney)} />
            {jour === aujourdhui && (
              <p className="ej-petit ej-doux" style={{ marginTop: 6 }}>
                🎯 Objectif {francs(obj)} · {Math.round((totaux.total / obj) * 100)} %{" "}
                <button type="button" className="ej-lien" onClick={() => setObjectif(true)}>
                  Modifier
                </button>
              </p>
            )}
          </Carte>

          <Carte className="attention">
            <Ligne g="Espèces encaissées" d={francs(totaux.cash)} />
            <Ligne g="− Dépenses" d={francs(totalDeps)} />
            <Ligne g="= Espèces attendues en caisse" d={francs(totaux.cash - totalDeps)} className="total" />
          </Carte>

          {clo ? (
            <Carte className={ecart === 0 ? "ok" : "alerte"}>
              <p className="ej-gras">
                🔒 Clôturée{clo.employeNom ? ` par ${clo.employeNom}` : ""}
                {clo.createdAt ? (jourISO(clo.createdAt) === jour ? ` à ${heure(clo.createdAt)}` : ` ${quand(clo.createdAt)}`) : ""}
              </p>
              {clo.especesComptees !== undefined && <Ligne g="Espèces comptées" d={francs(clo.especesComptees)} />}
              {clo.especesAttendues !== undefined && <Ligne g="Espèces attendues (à ce moment)" d={francs(clo.especesAttendues)} />}
              <Ligne g="Écart" d={(ecart > 0 ? "+" : "") + francs(ecart)} className="total" />
              {clo.note && <p className="ej-petit" style={{ marginTop: 6 }}>📝 {clo.note}</p>}
              {montantApres > 0 && (
                <p className="ej-petit ej-gras" style={{ marginTop: 8 }}>
                  ⚠️ {francs(montantApres)} reçus après la clôture ({apres.length} paiement{apres.length > 1 ? "s" : ""}) : pas dans le comptage.
                </p>
              )}
              {(clo.corrections || []).length > 0 && (
                <div className="ej-hist" style={{ marginTop: 8 }}>
                  {clo.corrections.map((k, i) => (
                    <div key={i} className="ej-petit">
                      Avant correction : {k.employeNom || "?"}
                      {k.createdAt ? ` à ${heure(k.createdAt)}` : ""} · écart {francs(ecartDe(k))}
                      {k.note ? ` · « ${k.note} »` : ""} — corrigé par {k.corrigePar} {quand(k.corrigeLe)}
                    </div>
                  ))}
                </div>
              )}
              <Bouton variante="secondaire" petit style={{ marginTop: 10 }} onClick={() => setCloture(true)}>
                ✏️ Recompter / corriger la clôture
              </Bouton>
            </Carte>
          ) : (
            <Bouton variante={enc.length > 0 ? "primaire" : "secondaire"} onClick={() => setCloture(true)}>
              🔒 Clôturer cette journée
            </Bouton>
          )}
        </div>

        <div>
          <Section titre={`Paiements reçus (${enc.length})`}>
            {enc.length === 0 && <Vide icone="💰">Aucun paiement ce jour-là.</Vide>}
            {enc.length > 0 && (
              <Carte>
                {enc.map((e, i) => (
                  <button type="button" key={i} className="ej-lien-ligne" onClick={() => ouvrirFiche(e.cmdId)}>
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

          <Section
            titre={`Dépenses (${deps.length})`}
            action={
              <Bouton variante="secondaire" petit style={{ width: "auto" }} onClick={() => setDepense({})}>
                ➕ Ajouter
              </Bouton>
            }
          >
            {deps.length === 0 && <p className="ej-doux" style={{ marginBottom: 12 }}>Aucune dépense ce jour-là.</p>}
            {deps.length > 0 && (
              <Carte>
                {deps.map((d) => (
                  <button type="button" key={d.id} className="ej-lien-ligne" onClick={() => setDepense(d)}>
                    <Ligne
                      g={
                        <>
                          {d.libelle}
                          <br />
                          <span className="ej-doux ej-petit">
                            {d.categorie}
                            {d.employeNom ? " · " + d.employeNom : ""} · ✏️
                          </span>
                        </>
                      }
                      d={francs(d.montant)}
                    />
                  </button>
                ))}
              </Carte>
            )}
          </Section>
        </div>
      </div>

      {depense && <FeuilleDepense jour={jour} existante={depense.id ? depense : null} onFermer={() => setDepense(null)} />}
      {cloture && <FeuilleClotureGerant jour={jour} totaux={totaux} totalDeps={totalDeps} nbPaiements={enc.length} existante={clo} onFermer={() => setCloture(false)} />}
      {objectif && <FeuilleObjectif onFermer={() => setObjectif(false)} />}
    </>
  );
}

// Ajouter, corriger ou supprimer une dépense.
function FeuilleDepense({ jour, existante, onFermer }) {
  const { upsertDepense, removeDepense, actions, notifier } = useEspace();
  const [libelle, setLibelle] = useState(existante?.libelle || "");
  const [montant, setMontant] = useState(existante ? String(existante.montant || "") : "");
  const [categorie, setCategorie] = useState(existante?.categorie || "Fournitures");
  const ok = libelle.trim().length >= 2 && parseInt(montant, 10) > 0;

  function valider() {
    const m = parseInt(montant, 10);
    const now = Date.now();
    if (existante) {
      upsertDepense({ ...existante, libelle: libelle.trim(), montant: m, categorie, modifieeLe: now, modifieePar: GERANT.nom }).catch(console.error);
      actions.journal("depense", `Dépense corrigée : ${existante.libelle} ${francs(existante.montant)} → ${libelle.trim()} ${francs(m)}`);
      notifier("✅ Dépense corrigée");
    } else {
      upsertDepense({ id: "dep_" + now, libelle: libelle.trim(), montant: m, categorie, date: dateCourte(dateDeJourISO(jour)), dateISO: jour, ts: now, employeNom: GERANT.nom }).catch(console.error);
      actions.journal("depense", `${libelle.trim()} · ${francs(m)} · ${categorie}${jour !== jourISO() ? " (pour le " + dateCourte(dateDeJourISO(jour)) + ")" : ""}`);
      notifier("✅ Dépense ajoutée");
    }
    onFermer();
  }

  function supprimer() {
    if (!window.confirm(`Supprimer la dépense « ${existante.libelle} » de ${francs(existante.montant)} ?`)) return;
    removeDepense(String(existante.id)).catch(console.error);
    actions.journal("depense", `Dépense supprimée : ${existante.libelle} · ${francs(existante.montant)}`);
    notifier("🗑️ Dépense supprimée");
    onFermer();
  }

  return (
    <Feuille titre={existante ? "Corriger la dépense" : "Nouvelle dépense"} onFermer={onFermer}>
      <Champ label="Quoi ? *" value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Ex : savon, eau de javel, transport…" />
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
      <div className="ej-pile">
        <Bouton disabled={!ok} onClick={valider}>
          {existante ? "💾 Enregistrer la correction" : "Enregistrer la dépense"}
        </Bouton>
        {existante && (
          <Bouton variante="danger" onClick={supprimer}>
            🗑️ Supprimer cette dépense
          </Bouton>
        )}
      </div>
    </Feuille>
  );
}

// Clôture faite ou corrigée par le gérant. L'ancienne version est gardée.
function FeuilleClotureGerant({ jour, totaux, totalDeps, nbPaiements, existante, onFermer }) {
  const { upsertCloture, actions, notifier } = useEspace();
  const [compte, setCompte] = useState("");
  const [note, setNote] = useState("");
  const r = calculerCloture({ totaux, totalDepenses: totalDeps, especesComptees: compte });
  const saisi = compte !== "";
  const ok = saisi && (existante ? note.trim().length >= 3 : r.ecart === 0 || note.trim().length >= 3);

  function valider() {
    const now = Date.now();
    const nouvelle = {
      id: existante?.id || "clo_" + jour,
      dateISO: jour,
      date: dateCourte(dateDeJourISO(jour)),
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
      employeId: GERANT.id,
      employeNom: GERANT.nom,
    };
    upsertCloture(clotureCorrigee(existante, nouvelle, GERANT.nom, now)).catch(console.error);
    if (existante) {
      actions.journal("correction_cloture", `Clôture du ${dateCourte(dateDeJourISO(jour))} corrigée · écart ${francs(ecartDe(existante))} → ${francs(r.ecart)} · ${note.trim()}`);
      notifier("✅ Clôture corrigée");
    } else {
      actions.journal("cloture", `Caisse du ${dateCourte(dateDeJourISO(jour))} clôturée par le gérant · espèces ${francs(r.especesComptees)} · écart ${francs(r.ecart)}`);
      notifier("🔒 Journée clôturée");
    }
    onFermer();
  }

  return (
    <Feuille titre={existante ? "Corriger la clôture" : "Clôturer la journée"} onFermer={onFermer}>
      <p className="ej-doux" style={{ marginBottom: 10 }}>{grandeDate(jour)}</p>
      <Carte>
        <Ligne g="Espèces qui doivent être dans la caisse" d={francs(r.especesAttendues)} className="total" />
        <p className="ej-doux ej-petit">
          {francs(totaux.cash)} encaissés en espèces − {francs(totalDeps)} de dépenses.
        </p>
      </Carte>
      <Champ label="Espèces comptées (F)" inputMode="numeric" value={compte} onChange={(e) => setCompte(e.target.value.replace(/\D/g, ""))} placeholder="Ex : 12500" autoFocus />
      {saisi && (
        <Carte className={r.ecart === 0 ? "ok" : "alerte"}>
          <p className="ej-gras" style={{ fontSize: 18 }}>
            {r.ecart === 0 ? "✅ La caisse est juste" : r.ecart > 0 ? `Il y a ${francs(r.ecart)} de trop` : `Il manque ${francs(-r.ecart)}`}
          </p>
        </Carte>
      )}
      <Champ
        label={existante ? "Raison de la correction *" : r.ecart !== 0 && saisi ? "Explication de l'écart *" : "Note (facultatif)"}
        multiligne
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={existante ? "Ex : recompté le lendemain, billet oublié dans le tiroir…" : "Ex : rendu de monnaie oublié…"}
      />
      {existante && <p className="ej-doux ej-petit" style={{ marginBottom: 10 }}>L'ancienne clôture reste visible sous la nouvelle.</p>}
      <Bouton disabled={!ok} onClick={valider}>
        🔒 {existante ? "Enregistrer la correction" : "Valider la clôture"}
      </Bouton>
    </Feuille>
  );
}

// ── Un mois ──
function VueMois({ mois, setMois, ouvrirJour }) {
  const { commandes, depenses, clotures, cloturesMensuelles } = useEspace();
  const [cloture, setCloture] = useState(false);
  const moisActuel = moisDe();
  const enCours = mois === moisActuel;
  const r = useMemo(() => resumeMois(commandes, depenses, mois, enCours ? new Date().getDate() : undefined), [commandes, depenses, mois, enCours]);
  const parMode = r.jours.reduce((t, j) => ({ cash: t.cash + j.cash, flooz: t.flooz + j.flooz, tmoney: t.tmoney + j.tmoney }), { cash: 0, flooz: 0, tmoney: 0 });
  const cloMois = (cloturesMensuelles || []).find((c) => c.moisISO === mois);
  const ecartMois = cloMois ? (cloMois.montantCompte || 0) - (cloMois.beneficeNet ?? (cloMois.encaisse || 0) - (cloMois.depenses || 0)) : 0;
  const jours = [...r.jours].reverse();
  const totalEcarts = r.jours.reduce((s, j) => s + ecartDe(clotureDu(clotures, j.jour)), 0);

  return (
    <>
      <div className="ej-navdate">
        <button type="button" onClick={() => setMois(moisPrecedent(mois))} aria-label="Mois précédent">
          ←
        </button>
        <p className="ej-gras">{labelMois(mois).replace(/^./, (l) => l.toUpperCase())}</p>
        <button type="button" onClick={() => setMois(moisSuivant(mois))} disabled={mois >= moisActuel} aria-label="Mois suivant">
          →
        </button>
      </div>

      <div className="ej-grille">
        <div>
          <Carte>
            <p className="ej-doux ej-gras">Encaissé{enCours ? " jusqu'à aujourd'hui" : ""}</p>
            <p className="ej-gros">{francs(r.encaisse)}</p>
            <Ligne g="💵 Espèces" d={francs(parMode.cash)} />
            <Ligne g="🟢 Flooz" d={francs(parMode.flooz)} />
            <Ligne g="🔴 T-Money" d={francs(parMode.tmoney)} />
            <Ligne g="− Dépenses" d={francs(r.depenses)} />
            <Ligne g="= Reste" d={francs(r.reste)} className="total" />
            <p className="ej-petit ej-doux" style={{ marginTop: 6 }}>
              {r.nbCommandes} commande{r.nbCommandes > 1 ? "s" : ""} déposée{r.nbCommandes > 1 ? "s" : ""} · écarts de caisse cumulés : {francs(totalEcarts)}
            </p>
          </Carte>

          {cloMois ? (
            <Carte className={ecartMois === 0 ? "ok" : "attention"}>
              <p className="ej-gras">✅ Mois clôturé le {cloMois.dateCloture}</p>
              <Ligne g="Reste attendu à la clôture" d={francs(cloMois.beneficeNet ?? (cloMois.encaisse || 0) - (cloMois.depenses || 0))} />
              <Ligne g="Montant compté" d={francs(cloMois.montantCompte)} />
              <Ligne g="Écart" d={(ecartMois > 0 ? "+" : "") + francs(ecartMois)} className="total" />
              {cloMois.note && <p className="ej-petit" style={{ marginTop: 6 }}>📝 {cloMois.note}</p>}
              <Bouton variante="secondaire" petit style={{ marginTop: 10 }} onClick={() => setCloture(true)}>
                ✏️ Mettre à jour la clôture du mois
              </Bouton>
            </Carte>
          ) : (
            <Bouton variante={enCours ? "secondaire" : "primaire"} onClick={() => setCloture(true)}>
              🔒 Clôturer le mois
            </Bouton>
          )}
        </div>

        <div>
          <Section titre="Jour par jour">
            <div className="ej-tableau" role="table" aria-label="Argent jour par jour">
              <div className="tete" role="row">
                <span role="columnheader">Jour</span>
                <span role="columnheader">Encaissé</span>
                <span role="columnheader">Dépenses</span>
                <span role="columnheader">Écart</span>
              </div>
              {jours.map((j) => {
                const clo = clotureDu(clotures, j.jour);
                const ec = ecartDe(clo);
                return (
                  <button type="button" role="row" key={j.jour} onClick={() => ouvrirJour(j.jour)} className={j.encaisse === 0 && j.depenses === 0 ? "vide" : ""}>
                    <span role="cell">{dateDeJourISO(j.jour).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })}</span>
                    <span role="cell">{j.encaisse ? francs(j.encaisse) : "—"}</span>
                    <span role="cell">{j.depenses ? francs(j.depenses) : "—"}</span>
                    <span role="cell" className={!clo ? "ej-doux" : ec === 0 ? "ej-vert" : "ej-rouge"}>
                      {!clo ? (j.encaisse ? "🔓" : "") : ec === 0 ? "✓" : (ec > 0 ? "+" : "") + francs(ec)}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="ej-petit ej-doux" style={{ marginTop: 6 }}>
              🔓 = journée pas clôturée. Touchez un jour pour voir le détail.
            </p>
          </Section>
        </div>
      </div>

      {cloture && <FeuilleClotureMois mois={mois} resume={r} existante={cloMois} onFermer={() => setCloture(false)} />}
    </>
  );
}

// Clôture du mois : même collection que l'ancien écran (historique gardé).
function FeuilleClotureMois({ mois, resume, existante, onFermer }) {
  const { upsertClotureMensuelle, actions, notifier } = useEspace();
  const [compte, setCompte] = useState(existante ? String(existante.montantCompte || "") : "");
  const [note, setNote] = useState(existante?.note || "");
  const attendu = resume.reste;
  const ecart = (parseInt(compte, 10) || 0) - attendu;
  const enCours = mois === moisDe();

  function valider() {
    const now = Date.now();
    upsertClotureMensuelle({
      ...(existante || {}),
      id: "clotmois_" + mois,
      moisISO: mois,
      labelMois: labelMois(mois),
      encaisse: resume.encaisse,
      depenses: resume.depenses,
      beneficeNet: resume.reste,
      montantCompte: parseInt(compte, 10) || 0,
      nbCommandes: resume.nbCommandes,
      note: note.trim(),
      dateCloture: new Date(now).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
      ts: now,
    }).catch(console.error);
    actions.journal("cloture", `Mois de ${labelMois(mois)} ${existante ? "re-clôturé" : "clôturé"} · compté ${francs(parseInt(compte, 10) || 0)} · écart ${francs(ecart)}`);
    notifier("🔒 Mois clôturé");
    onFermer();
  }

  return (
    <Feuille titre={`Clôturer ${labelMois(mois)}`} onFermer={onFermer}>
      {enCours && (
        <Carte className="attention">
          <p className="ej-petit ej-gras">⚠️ Le mois n'est pas terminé. Les jours qui restent ne seront pas comptés.</p>
        </Carte>
      )}
      <Carte>
        <Ligne g="Encaissé" d={francs(resume.encaisse)} />
        <Ligne g="− Dépenses" d={francs(resume.depenses)} />
        <Ligne g="= Argent qui doit rester" d={francs(attendu)} className="total" />
        <p className="ej-doux ej-petit">Espèces + Flooz + T-Money, une fois les dépenses payées.</p>
      </Carte>
      <Champ label="Montant réellement compté (F)" inputMode="numeric" value={compte} onChange={(e) => setCompte(e.target.value.replace(/\D/g, ""))} placeholder="Ex : 185000" />
      {compte !== "" && (
        <Carte className={ecart === 0 ? "ok" : "alerte"}>
          <p className="ej-gras">{ecart === 0 ? "✅ Le compte est juste" : ecart > 0 ? `${francs(ecart)} de plus que prévu` : `Il manque ${francs(-ecart)}`}</p>
        </Carte>
      )}
      <Champ label="Note (facultatif)" multiligne value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : explication d'un écart, argent mis de côté…" />
      <Bouton disabled={compte === ""} onClick={valider}>
        🔒 {existante ? "Mettre à jour" : "Clôturer le mois"}
      </Bouton>
    </Feuille>
  );
}
