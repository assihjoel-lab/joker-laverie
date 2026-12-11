// Nouveau dépôt, guidé en 4 étapes : client → articles → délai → paiement, puis ticket.
import { useEffect, useMemo, useRef, useState } from "react";
import { useEspace, Bouton, Carte, Champ, Puce, Coche, Compteur, Ligne, Titre, Section, BoutonDeroulant } from "./ui";
import { chercherClients, trouverClient, niveau, remiseAuto, promoActive, calculerTotal, montantLigne, estAuKilo, recompensesDisponibles } from "../metier/calculs";
import { construireCommande, clientApresDepot, parrainApresDepot, codeClientPour, heurePromise } from "../metier/commandes";
import { prochainNumeroTicket, imprimerTicket } from "../metier/tickets";
import { ouvrirWhatsApp, messageDepot, messageInstructionsPaiement } from "../metier/messages";
import { resteAPayer } from "../metier/paiements";
import { DELAIS, LIVRAISONS, MODES_PAIEMENT, REMARQUES, SOURCES_CLIENT, FRAIS_LIVRAISON_DEFAUT, FLOOZ_DEFAUT, TMONEY_DEFAUT, labelMode } from "../metier/constantes";
import { fmt, francs, quand, telValide, chiffres } from "../metier/format";
import { depuisDemande, rangerTarifs } from "../metier/demandes";
import { avecJeton, lienSuivi } from "../metier/suivi";

const ETAPES_DEPOT = ["Client", "Articles", "Délai", "Paiement"];

export default function Depot() {
  const { clients, commandes, tarifs, promos, rewards, employe, paiementConfig, upsertCmd, upsertClient, actions, aller, notifier, cible } = useEspace();
  // Dépôt ouvert depuis une demande de ramassage de l'appli client : tout est pré-rempli.
  const demande = cible?.demande || null;
  const [pre] = useState(() => (demande ? depuisDemande(demande, { clients, tarifs }) : null));
  const [etape, setEtape] = useState(0);
  // Client
  const [recherche, setRecherche] = useState("");
  const [existant, setExistant] = useState(pre?.existant || null);
  const [nouveau, setNouveau] = useState(!!pre && !pre.existant);
  const [nom, setNom] = useState(pre?.nom || "");
  const [tel, setTel] = useState(pre?.tel || "");
  const [source, setSource] = useState(pre?.source || "");
  const [codeParrain, setCodeParrain] = useState(pre?.codeParrain || "");
  // Articles
  const [lignes, setLignes] = useState(pre?.lignes || []);
  const [nbPieces, setNbPieces] = useState("0");
  const [poches, setPoches] = useState(false);
  const [note, setNote] = useState("");
  const [voirPressing, setVoirPressing] = useState(false);
  // Délai et livraison
  const [delai, setDelai] = useState("4h");
  const [livraison, setLivraison] = useState(pre ? pre.livraison : null);
  const [adresse, setAdresse] = useState(pre?.adresse || "");
  const [fraisLiv, setFraisLiv] = useState(pre?.fraisLiv || String(FRAIS_LIVRAISON_DEFAUT));
  // Paiement
  const [typePaiement, setTypePaiement] = useState("retrait");
  const [mode, setMode] = useState("cash");
  const [acompte, setAcompte] = useState("");
  const [paiementVu, setPaiementVu] = useState(false);
  // Fin
  const [creation, setCreation] = useState(false);
  const [cree, setCree] = useState(null);
  const [lien, setLien] = useState(null);
  const haut = useRef(null);
  const derniereLigne = useRef(null);
  const nbLignesAvant = useRef(0);

  // Quand un service est ajouté, on fait défiler jusqu'à lui pour saisir le poids.
  useEffect(() => {
    if (lignes.length > nbLignesAvant.current && derniereLigne.current) {
      derniereLigne.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    nbLignesAvant.current = lignes.length;
  }, [lignes.length]);

  const suggestions = useMemo(() => (existant || nouveau ? [] : chercherClients(clients, recherche)), [clients, recherche, existant, nouveau]);
  const doublon = nouveau && telValide(tel) ? trouverClient(clients, { nom: "", tel }) : null;
  const parrain = codeParrain.trim() ? (clients || []).find((c) => c.codeClient === codeParrain.trim().toUpperCase()) || null : null;
  const parrainage = !existant && !!parrain;
  const remisePct = remiseAuto(existant, promos);
  const promo = promoActive(promos);
  const frais = livraison ? parseInt(fraisLiv, 10) || 0 : 0;
  const calc = calculerTotal({ lignes, frais, remisePct, parrainage });
  const derniere = existant
    ? (commandes || [])
        .filter((c) => (existant.codeClient && c.codeClient === existant.codeClient) || (existant.tel && chiffres(c.tel).slice(-8) === chiffres(existant.tel).slice(-8)))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0]
    : null;
  // Services au kilo (et Service Xpress) en tuiles ; articles à la pièce dans la liste « Pressing ».
  const { pressing } = rangerTarifs(tarifs);
  const principaux = (tarifs || []).filter((t) => !pressing.includes(t));
  const pressingOuvert = voirPressing || principaux.length === 0;
  const numeroMobile = mode === "flooz" ? paiementConfig?.flooz || FLOOZ_DEFAUT : paiementConfig?.tmoney || TMONEY_DEFAUT;
  const montantPaye = typePaiement === "maintenant" ? calc.total : typePaiement === "acompte" ? Math.min(calc.total, parseInt(acompte, 10) || 0) : 0;

  function haut0() {
    window.scrollTo(0, 0);
  }
  function suivant() {
    setEtape((e) => e + 1);
    haut0();
  }
  function precedent() {
    setEtape((e) => Math.max(0, e - 1));
    haut0();
  }

  function choisirClient(c) {
    setExistant(c);
    setNom(c.nom);
    setTel(c.tel && c.tel !== "—" ? c.tel : "");
    setNouveau(false);
    setRecherche("");
  }
  function commencerNouveau() {
    setExistant(null);
    setNouveau(true);
    const q = recherche.trim();
    if (q) {
      if (chiffres(q).length >= 6) setTel(q);
      else setNom(q);
    }
  }
  function changerClient() {
    setExistant(null);
    setNouveau(false);
    setNom("");
    setTel("");
    setCodeParrain("");
    setSource("");
  }

  function ajouterLigne(t) {
    setLignes((ls) => [...ls, { tarifId: t.id, label: t.label, prix: t.prix, type: t.type || "kg", poids: "", qte: "1", remarques: [], note: "" }]);
  }
  function tuile(t) {
    return (
      <button type="button" key={t.id} className="ej-tuile" onClick={() => ajouterLigne(t)}>
        <b>{t.label}</b>
        <span>
          {fmt(t.prix)} F / {(t.type || "kg") === "kg" ? "kg" : "pièce"}
        </span>
      </button>
    );
  }
  function majLigne(i, champ, val) {
    setLignes((ls) => ls.map((l, k) => (k === i ? { ...l, [champ]: val } : l)));
  }
  function basculerRemarque(i, r) {
    setLignes((ls) => ls.map((l, k) => (k === i ? { ...l, remarques: l.remarques.includes(r) ? l.remarques.filter((x) => x !== r) : [...l.remarques, r] } : l)));
  }
  function reprendreDerniere() {
    if (!derniere) return;
    const ls = (derniere.panier || [])
      .map((l) => {
        const t = tarifs.find((x) => x.id === l.tarifId);
        if (!t) return null;
        return { tarifId: t.id, label: t.label, prix: t.prix, type: t.type || "kg", poids: "", qte: String(l.type === "unite" ? l.qte || 1 : 1), remarques: [], note: "" };
      })
      .filter(Boolean);
    setLignes(ls);
  }

  const lignesOk = lignes.length > 0 && lignes.every((l) => (estAuKilo(l) ? parseFloat(l.poids) > 0 : parseInt(l.qte, 10) > 0));
  const piecesOk = parseInt(nbPieces, 10) > 0;
  const clientOk = nom.trim().length >= 2;
  const livraisonOk = !livraison || adresse.trim().length >= 3;
  const mobile = typePaiement !== "retrait" && mode !== "cash";
  const paiementOk = typePaiement === "retrait" || ((typePaiement === "maintenant" || montantPaye > 0) && (!mobile || paiementVu));

  async function creer() {
    if (creation) return;
    setCreation(true);
    try {
      const id = await prochainNumeroTicket(commandes);
      const code = codeClientPour(existant, nom, tel);
      const c = construireCommande({
        id,
        client: { nom, tel, codeClient: code },
        lignes,
        nbPieces,
        pochesVerifiees: poches,
        note,
        delai,
        livraison,
        adresse,
        fraisLiv: frais,
        remisePct,
        parrainage,
        parrainCode: parrain?.codeClient,
        paiement: { type: typePaiement, mode, montant: montantPaye },
        employe,
      });
      await upsertCmd(c);
      // La fiche reçoit son lien personnel (jeton) dès le premier dépôt.
      const fiche = avecJeton(clientApresDepot(existant, c, { nom, tel, source: parrainage ? "parrainage" : source }));
      upsertClient(fiche).catch(console.error);
      setLien(lienSuivi(fiche.jeton));
      if (demande) actions.demandeTraitee(demande, c.id);
      if (parrainage) upsertClient(parrainApresDepot(parrain, nom.trim(), c.date)).catch(console.error);
      actions.journal("commande", `${c.client} · ${c.id} · ${fmt(c.total)} F`);
      if (montantPaye > 0) actions.journal("paiement", `${c.client} · ${c.id} · ${fmt(montantPaye)} F · ${labelMode(mode)}${typePaiement === "acompte" ? " (acompte)" : ""}`);
      setCree(c);
      haut0();
    } catch (e) {
      console.error(e);
      notifier("⚠️ Le ticket n'a pas pu être créé. Réessaie.");
    } finally {
      setCreation(false);
    }
  }

  // ── Ticket créé ──
  if (cree) {
    const reste = resteAPayer(cree);
    return (
      <div className="ej-page" ref={haut}>
        <div className="ej-ticket">
          <p className="ej-doux ej-gras">Ticket créé ✅</p>
          <p className="num">{cree.id}</p>
          <p className="ej-gras" style={{ fontSize: 18 }}>
            {cree.client}
          </p>
          <p className="ej-doux">
            {cree.nbPieces} pièces · prêt {quand(cree.heureRetrait)}
          </p>
          <p style={{ marginTop: 8, fontSize: 18 }}>
            Total <b>{francs(cree.total)}</b> · {reste > 0 ? <b className="ej-orange">reste {francs(reste)}</b> : <b className="ej-vert">payé</b>}
          </p>
        </div>
        <Carte className="attention">
          <p className="ej-gras">🏷️ Écris « {cree.id} » sur l'étiquette du sac</p>
          <p className="ej-petit">Accroche-la au sac avant de le poser à l'atelier. Sans étiquette, le linge peut être mélangé.</p>
        </Carte>
        <div className="ej-pile">
          {cree.tel && (
            <Bouton variante="wa" onClick={() => ouvrirWhatsApp(cree.tel, messageDepot(cree, lien))}>
              💬 Envoyer le ticket sur WhatsApp
            </Bouton>
          )}
          <div className="ej-rangee">
            <Bouton variante="secondaire" onClick={() => imprimerTicket(cree, "58mm", lien)}>
              🖨️ Ticket 58 mm
            </Bouton>
            <Bouton variante="secondaire" onClick={() => imprimerTicket(cree, "80mm", lien)}>
              🖨️ Ticket 80 mm
            </Bouton>
          </div>
          <Bouton onClick={() => aller("accueil")}>Terminé</Bouton>
        </div>
      </div>
    );
  }

  return (
    <>
      <Titre onRetour={etape > 0 ? precedent : () => aller("accueil")}>Nouveau dépôt</Titre>
      <div className="ej-page" style={{ paddingTop: 4 }}>
        <div className="ej-progression" aria-hidden="true">
          {ETAPES_DEPOT.map((e, i) => (
            <span key={e} className={i <= etape ? "fait" : ""} />
          ))}
        </div>
        <p className="ej-doux ej-petit ej-gras" style={{ marginBottom: 14 }}>
          Étape {etape + 1} sur 4 : {ETAPES_DEPOT[etape]}
        </p>
        {demande && (
          <Carte className="attention">
            <p className="ej-gras">📲 Demande de ramassage {demande.numero || ""}</p>
            <p className="ej-petit">
              Tout est rempli avec ce que le client a envoyé. Vérifie, puis pèse le linge : les poids du client ne sont qu'une estimation.
            </p>
          </Carte>
        )}

        {/* ── 1. CLIENT ── */}
        {etape === 0 && (
          <>
            {!existant && !nouveau && (
              <>
                <div className="ej-champ ej-recherche">
                  <label htmlFor="rech-client">Qui dépose le linge ?</label>
                  <input id="rech-client" autoFocus placeholder="Téléphone ou nom du client" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
                </div>
                {suggestions.map((c) => (
                  <Carte key={c.id} onClick={() => choisirClient(c)}>
                    <p className="ej-gras" style={{ fontSize: 17 }}>
                      {c.nom}
                    </p>
                    <p className="ej-doux ej-petit">
                      {c.tel} · {niveau(c.points || 0).label} · {c.points || 0} pts
                    </p>
                  </Carte>
                ))}
                {recherche.trim().length >= 2 && suggestions.length === 0 && <p className="ej-doux" style={{ margin: "4px 0 12px" }}>Aucun client trouvé avec « {recherche} ».</p>}
                <Bouton variante="secondaire" onClick={commencerNouveau}>
                  ➕ Nouveau client
                </Bouton>
              </>
            )}

            {existant && (
              <>
                <Carte className="ok">
                  <p className="ej-gras" style={{ fontSize: 19 }}>
                    {existant.nom}
                  </p>
                  <p className="ej-doux">{existant.tel}</p>
                  <p style={{ marginTop: 6 }}>
                    🏅 {niveau(existant.points || 0).label} · <b>{existant.points || 0} points</b>
                    {niveau(existant.points || 0).remise > 0 && <> · remise {niveau(existant.points || 0).remise} %</>}
                  </p>
                  {recompensesDisponibles(existant, rewards).length > 0 && (
                    <p className="ej-petit" style={{ marginTop: 6 }}>
                      🎁 <b>Cadeau disponible</b> ({recompensesDisponibles(existant, rewards).map((r) => r.label).join(", ")}) — tu pourras le donner à la remise.
                    </p>
                  )}
                </Carte>
                {!telValide(tel) && (
                  <Champ label="Téléphone du client (pour WhatsApp)" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="90 00 00 00" />
                )}
                <Bouton variante="discret" onClick={changerClient}>
                  Ce n'est pas le bon client
                </Bouton>
              </>
            )}

            {nouveau && (
              <>
                <Champ label="Nom du client *" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex : Ama Koffi" autoFocus />
                <Champ label="Téléphone (WhatsApp)" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="90 00 00 00" aide={!telValide(tel) ? "Sans téléphone, on ne pourra pas prévenir le client quand c'est prêt." : null} />
                {doublon && (
                  <Carte className="attention">
                    <p>
                      Ce numéro est déjà celui de <b>{doublon.nom}</b>.
                    </p>
                    <Bouton variante="secondaire" petit style={{ marginTop: 8 }} onClick={() => choisirClient(doublon)}>
                      C'est lui / elle
                    </Bouton>
                  </Carte>
                )}
                <div className="ej-champ">
                  <label>Comment nous a-t-il connus ?</label>
                  <div className="ej-puces">
                    {SOURCES_CLIENT.map((s) => (
                      <Puce key={s.id} on={source === s.id} onClick={() => setSource(source === s.id ? "" : s.id)}>
                        {s.icone} {s.label}
                      </Puce>
                    ))}
                  </div>
                </div>
                <Champ
                  label="Code de parrainage (si un client l'envoie)"
                  value={codeParrain}
                  onChange={(e) => setCodeParrain(e.target.value)}
                  placeholder="CLI-XXX0000"
                  aide={codeParrain.trim() ? (parrain ? `✅ Parrain : ${parrain.nom} — 10 % de réduction pour ce client, +20 points pour le parrain` : "❌ Code inconnu") : null}
                />
                <Bouton variante="discret" onClick={changerClient}>
                  ← Chercher un client existant
                </Bouton>
              </>
            )}

            {(existant || nouveau) && (
              <Bouton style={{ marginTop: 12 }} disabled={!clientOk} onClick={suivant}>
                Continuer → Articles
              </Bouton>
            )}
          </>
        )}

        {/* ── 2. ARTICLES ── */}
        {etape === 1 && (
          <>
            {lignes.length === 0 && derniere && (
              <Bouton variante="secondaire" style={{ marginBottom: 12 }} onClick={reprendreDerniere}>
                ↺ Mêmes services que la dernière fois ({derniere.id})
              </Bouton>
            )}
            <p className="ej-gras" style={{ marginBottom: 8 }}>
              Touchez un service pour l'ajouter :
            </p>
            {principaux.length > 0 && <div className="ej-tuiles">{principaux.map(tuile)}</div>}
            {pressing.length > 0 && (
              <>
                <BoutonDeroulant ouvert={pressingOuvert} onClick={() => setVoirPressing(!pressingOuvert)}>
                  👔 Pressing
                </BoutonDeroulant>
                {pressingOuvert && <div className="ej-tuiles">{pressing.map(tuile)}</div>}
              </>
            )}

            {lignes.map((l, i) => (
              <Carte key={i} style={{ marginTop: 12 }} ref={i === lignes.length - 1 ? derniereLigne : undefined}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <p className="ej-gras">{l.label}</p>
                  <button type="button" onClick={() => setLignes((ls) => ls.filter((_, k) => k !== i))} style={{ border: "none", background: "none", color: "var(--rouge)", fontWeight: 700, minHeight: 44 }}>
                    ✕ Retirer
                  </button>
                </div>
                <label className="ej-petit ej-gras">{estAuKilo(l) ? "Poids (kg)" : "Nombre de pièces"}</label>
                {estAuKilo(l) ? (
                  <Compteur decimal pas={0.5} min={0} label="Poids en kilos" valeur={l.poids} onChange={(v) => majLigne(i, "poids", v)} />
                ) : (
                  <Compteur pas={1} min={1} label="Quantité" valeur={l.qte} onChange={(v) => majLigne(i, "qte", v)} />
                )}
                <p className="ej-doux ej-petit" style={{ margin: "6px 0 10px" }}>
                  = <b>{francs(montantLigne(l))}</b>
                </p>
                <label className="ej-petit ej-gras">État noté au dépôt (à montrer au client)</label>
                <div className="ej-puces" style={{ marginTop: 6 }}>
                  {REMARQUES.map((r) => (
                    <Puce key={r.id} alerte on={l.remarques.includes(r.id)} onClick={() => basculerRemarque(i, r.id)}>
                      {r.label}
                    </Puce>
                  ))}
                </div>
                <input style={{ marginTop: 10 }} placeholder="Précision (ex : tache sur le col de la chemise blanche)" value={l.note} onChange={(e) => majLigne(i, "note", e.target.value)} aria-label={"Précision " + l.label} />
              </Carte>
            ))}

            {lignes.length > 0 && (
              <>
                <Section titre="Nombre total de pièces">
                  <Compteur pas={1} min={0} label="Nombre total de pièces" valeur={nbPieces} onChange={setNbPieces} />
                  <p className="ej-doux ej-petit" style={{ margin: "6px 0 12px" }}>
                    Compte chaque vêtement devant le client. On recomptera à la remise.
                  </p>
                </Section>
                <Coche on={poches} onClick={() => setPoches(!poches)}>
                  J'ai vidé et vérifié toutes les poches (argent, stylo, téléphone, papiers…)
                </Coche>
                <Champ label="Note pour l'atelier (facultatif)" multiligne value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : ne pas mettre au sèche-linge, client pressé…" />
                <Ligne g="Sous-total" d={francs(calc.sousTotal)} className="total" />
              </>
            )}

            <Bouton style={{ marginTop: 12 }} disabled={!lignesOk || !piecesOk || !poches} onClick={suivant}>
              Continuer → Délai
            </Bouton>
            {lignes.length > 0 && (!lignesOk || !piecesOk || !poches) && (
              <p className="ej-doux ej-petit" style={{ marginTop: 8, textAlign: "center" }}>
                {!lignesOk ? "Indique le poids ou la quantité de chaque service." : !piecesOk ? "Indique le nombre total de pièces." : "Coche la vérification des poches."}
              </p>
            )}
          </>
        )}

        {/* ── 3. DÉLAI ET LIVRAISON ── */}
        {etape === 2 && (
          <>
            <div className="ej-champ">
              <label>Pour quand le client veut-il son linge ?</label>
              <div className="ej-pile">
                {DELAIS.map((d) => (
                  <Puce key={d.id} on={delai === d.id} onClick={() => setDelai(d.id)}>
                    {d.label} — prêt {quand(heurePromise(d.id))}
                  </Puce>
                ))}
              </div>
            </div>
            <div className="ej-champ">
              <label>Livraison</label>
              <div className="ej-pile">
                {LIVRAISONS.map((l) => (
                  <Puce key={String(l.id)} on={livraison === l.id} onClick={() => setLivraison(l.id)}>
                    {l.id ? "🛵 " : "🏠 "}
                    {l.label}
                  </Puce>
                ))}
              </div>
            </div>
            {livraison && (
              <>
                <Champ label="Adresse / repère *" multiligne value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="Quartier, rue, repère (ex : derrière la pharmacie…)" />
                <div className="ej-champ">
                  <label>Frais de livraison (F)</label>
                  <Compteur pas={100} min={0} label="Frais de livraison" valeur={fraisLiv} onChange={setFraisLiv} />
                </div>
                {(livraison === "depot" || livraison === "les-deux") && (
                  <p className="ej-doux ej-petit">⚖️ Le linge n'est pas encore là : le poids saisi est une estimation. Il faudra le peser à l'arrivée.</p>
                )}
              </>
            )}
            {remisePct > 0 && (
              <Carte className="ok">
                🎁 Remise automatique de <b>{remisePct} %</b> {promo && (parseInt(promo.remise, 10) || 0) >= remisePct ? `(promo : ${promo.label || "promo du moment"})` : `(fidélité ${niveau(existant?.points || 0).label})`}
              </Carte>
            )}
            <Bouton style={{ marginTop: 8 }} disabled={!livraisonOk} onClick={suivant}>
              Continuer → Paiement
            </Bouton>
          </>
        )}

        {/* ── 4. RÉCAPITULATIF ET PAIEMENT ── */}
        {etape === 3 && (
          <>
            <Carte>
              <p className="ej-gras" style={{ fontSize: 18 }}>
                {nom}
              </p>
              <p className="ej-doux ej-petit" style={{ marginBottom: 8 }}>
                {nbPieces} pièces · prêt {quand(heurePromise(delai))}
              </p>
              {lignes.map((l, i) => (
                <Ligne key={i} g={`${l.label} (${estAuKilo(l) ? l.poids + " kg" : l.qte + " pc"})`} d={francs(montantLigne(l))} />
              ))}
              {frais > 0 && <Ligne g="🛵 Livraison" d={"+" + francs(frais)} />}
              {calc.remiseMontant > 0 && <Ligne g={`Remise ${remisePct} %`} d={"−" + francs(calc.remiseMontant)} />}
              {calc.remiseParrainage > 0 && <Ligne g="Parrainage 10 %" d={"−" + francs(calc.remiseParrainage)} />}
              <Ligne g="TOTAL" d={francs(calc.total)} className="total" />
              <p className="ej-doux ej-petit">🏅 Le client gagne {calc.points} points</p>
            </Carte>

            <div className="ej-champ">
              <label>Le client paie…</label>
              <div className="ej-pile">
                <Puce on={typePaiement === "maintenant"} onClick={() => setTypePaiement("maintenant")}>
                  ✅ Tout maintenant ({francs(calc.total)})
                </Puce>
                <Puce on={typePaiement === "acompte"} onClick={() => setTypePaiement("acompte")}>
                  ½ Une avance (acompte)
                </Puce>
                <Puce on={typePaiement === "retrait"} onClick={() => setTypePaiement("retrait")}>
                  ⏳ Au retrait du linge
                </Puce>
              </div>
            </div>

            {typePaiement !== "retrait" && (
              <>
                {typePaiement === "acompte" && (
                  <Champ label="Montant de l'avance (F)" inputMode="numeric" value={acompte} onChange={(e) => setAcompte(e.target.value.replace(/\D/g, ""))} placeholder="Ex : 2000" aide={montantPaye > 0 ? `Reste à payer au retrait : ${francs(calc.total - montantPaye)}` : null} />
                )}
                <div className="ej-champ">
                  <label>Moyen de paiement</label>
                  <div className="ej-puces">
                    {MODES_PAIEMENT.map((m) => (
                      <Puce
                        key={m.id}
                        on={mode === m.id}
                        onClick={() => {
                          setMode(m.id);
                          setPaiementVu(false);
                        }}
                      >
                        {m.icone} {m.label}
                      </Puce>
                    ))}
                  </div>
                </div>
                {mobile && (
                  <Carte className="attention">
                    <p>
                      Le client envoie <b>{francs(montantPaye || calc.total)}</b> au <b>{numeroMobile}</b> ({labelMode(mode)}).
                    </p>
                    {telValide(tel) && (
                      <Bouton variante="wa" petit style={{ marginTop: 10 }} onClick={() => ouvrirWhatsApp(tel, messageInstructionsPaiement({ id: "(nouveau ticket)" }, mode, numeroMobile, montantPaye || calc.total))}>
                        💬 Envoyer le numéro au client
                      </Bouton>
                    )}
                    <div style={{ marginTop: 10 }}>
                      <Coche on={paiementVu} onClick={() => setPaiementVu(!paiementVu)}>
                        J'ai vu le message de confirmation {labelMode(mode)} sur le téléphone de la boutique
                      </Coche>
                    </div>
                  </Carte>
                )}
              </>
            )}

            <Bouton variante="vert" disabled={!paiementOk || creation} onClick={creer}>
              {creation ? "Création…" : "✅ Créer le ticket"}
            </Bouton>
          </>
        )}
      </div>
    </>
  );
}
