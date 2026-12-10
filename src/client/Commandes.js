// « Mon linge » : commandes en cours (étape, heure promise, reste à payer, livraison)
// et commandes rendues (avis). Tout vient de la fiche de suivi du client.
import { useState } from "react";
import { Bouton, Carte, Section, Feuille, Champ, Ligne, Vide } from "../employe/ui";
import { ETAPES_ATELIER, infoEtape } from "../metier/etapes";
import { francs, quand, dateDeJourISO, dateCourte } from "../metier/format";
import { FRAIS_LIVRAISON_DEFAUT } from "../metier/constantes";
import { demandeLivraison, manqueDemande } from "../metier/demandes";
import { useClient, InviteLien, ecrireBoutique, Etoiles } from "./commun";
import { mesEnvois, noterEnvoi, mesInfos, garderMesInfos, envoyer, messageErreur } from "./donnees";
import { BoutonPosition } from "./Ramassage";

const TEXTE_ETAPE = {
  recu: "Reçu à la boutique",
  lavage: "Au lavage",
  sechage: "Au séchage",
  repassage: "Au repassage et pliage",
  pret: "Prêt ! Vous pouvez venir le chercher",
};

const TEXTE_LIVRAISON = {
  depot: "Ramassage chez vous",
  recuperation: "Livraison chez vous",
  "les-deux": "Ramassage et livraison chez vous",
};

// Un avis se demande sur le linge rendu ces 30 derniers jours, pas sur les vieux tickets.
const JOURS_AVIS = 30;
function avisPossible(c) {
  if (!c.remisLe) return false;
  return Date.now() - dateDeJourISO(c.remisLe).getTime() < JOURS_AVIS * 86400000;
}

function jourLisible(c) {
  return c.jour ? dateCourte(dateDeJourISO(c.jour)) : c.date || "";
}

export default function Commandes() {
  const { fiche } = useClient();
  const [envois, setEnvois] = useState(mesEnvois);
  const [payer, setPayer] = useState(null);
  const [livrer, setLivrer] = useState(null);
  const [noter, setNoter] = useState(null);

  if (!fiche) return <InviteLien />;

  const enCours = (fiche.commandes || []).filter((c) => c.etape !== "remis");
  const rendues = (fiche.commandes || []).filter((c) => c.etape === "remis");
  const rafraichir = () => setEnvois(mesEnvois());

  return (
    <>
      <Section titre="En cours">
        {enCours.length === 0 && <Vide icone="🧺">Pas de linge en cours chez nous.</Vide>}
        {enCours.map((c) => (
          <CarteEnCours
            key={c.id}
            c={c}
            livraisonDemandee={!!envois.livraisons?.[c.id]}
            onPayer={() => setPayer(c)}
            onLivrer={() => setLivrer(c)}
          />
        ))}
      </Section>

      {rendues.length > 0 && (
        <Section titre="Déjà rendu">
          {rendues.map((c) => {
            const avisFait = c.avisDonne || !!envois.avis?.[c.id];
            return (
              <Carte key={c.id}>
                <div className="jc-entre">
                  <p className="ej-gras">Ticket {c.id}</p>
                  <span className="ej-petit ej-doux">{jourLisible(c)}</span>
                </div>
                <p className="ej-petit">{c.articles}</p>
                <p className="ej-petit">
                  {francs(c.total)}
                  {c.points ? ` · +${c.points} points` : ""}
                  {c.reste > 0 ? <b className="ej-orange"> · reste {francs(c.reste)}</b> : ""}
                </p>
                {avisFait ? (
                  <p className="ej-petit ej-vert" style={{ marginTop: 6 }}>
                    ✓ Merci pour votre avis
                  </p>
                ) : !avisPossible(c) ? null : (
                  <Bouton variante="secondaire" petit style={{ marginTop: 8 }} onClick={() => setNoter(c)}>
                    ⭐ Donner mon avis
                  </Bouton>
                )}
              </Carte>
            );
          })}
        </Section>
      )}

      {payer && <FeuillePaiement c={payer} onFermer={() => setPayer(null)} />}
      {livrer && (
        <FeuilleLivraison
          c={livrer}
          onFermer={() => setLivrer(null)}
          onEnvoye={() => {
            rafraichir();
            setLivrer(null);
          }}
        />
      )}
      {noter && (
        <FeuilleAvis
          c={noter}
          onFermer={() => setNoter(null)}
          onEnvoye={() => {
            rafraichir();
            setNoter(null);
          }}
        />
      )}
    </>
  );
}

function CarteEnCours({ c, livraisonDemandee, onPayer, onLivrer }) {
  const rang = ETAPES_ATELIER.findIndex((e) => e.id === c.etape);
  const pret = c.etape === "pret";
  return (
    <Carte className={pret ? "ok" : ""}>
      <div className="jc-entre">
        <p className="ej-gras">Ticket {c.id}</p>
        <span className="ej-petit ej-doux">déposé {jourLisible(c)}</span>
      </div>
      <p className="ej-petit">{c.articles}</p>

      <div className="jc-etapes" aria-hidden="true">
        {ETAPES_ATELIER.map((e, i) => (
          <div key={e.id} className={i < rang ? "fait" : i === rang ? "ici" : ""}>
            <span>{e.icone}</span>
          </div>
        ))}
      </div>
      <p className="ej-gras" style={{ fontSize: 17 }}>
        {infoEtape(c.etape).icone} {TEXTE_ETAPE[c.etape] || infoEtape(c.etape).label}
      </p>
      {!pret && c.heurePromise && <p className="ej-petit">⏱️ Prévu {quand(c.heurePromise)}</p>}

      <div style={{ marginTop: 8 }}>
        <Ligne g={c.poidsEstime ? "Total estimé" : "Total"} d={francs(c.total)} />
        {c.poidsEstime && <p className="ej-petit ej-doux">Le prix exact sera connu après la pesée à la boutique.</p>}
        <Ligne g="Reste à payer" d={c.reste > 0 ? <span className="ej-orange">{francs(c.reste)}</span> : <span className="ej-vert">Payé ✓</span>} />
      </div>

      {c.livraison && (
        <p className="ej-petit" style={{ marginTop: 6 }}>
          🛵 {TEXTE_LIVRAISON[c.livraison.type] || "Livraison"}
          {c.livraison.statut === "pending" ? " · nous vous appelons pour l'heure" : ""}
        </p>
      )}

      <div className="ej-pile" style={{ marginTop: 10 }}>
        {c.reste > 0 && !c.poidsEstime && (
          <Bouton variante="secondaire" onClick={onPayer}>
            📲 Payer par Flooz ou T-Money
          </Bouton>
        )}
        {pret && !c.livraison && !livraisonDemandee && (
          <Bouton variante="secondaire" onClick={onLivrer}>
            🛵 Me le faire livrer (+{francs(FRAIS_LIVRAISON_DEFAUT)})
          </Bouton>
        )}
        {livraisonDemandee && !c.livraison && <p className="ej-petit ej-vert">✓ Livraison demandée : nous vous appelons.</p>}
      </div>
    </Carte>
  );
}

function FeuillePaiement({ c, onFermer }) {
  const { fiche, notifier } = useClient();
  const numeros = [
    { id: "flooz", label: "Flooz (Moov)", numero: fiche?.paiement?.flooz },
    { id: "tmoney", label: "T-Money (Yas)", numero: fiche?.paiement?.tmoney },
  ].filter((m) => m.numero);

  function copier(n) {
    if (navigator.clipboard) navigator.clipboard.writeText(n).then(() => notifier("Numéro copié"), () => {});
  }

  return (
    <Feuille titre={`Payer le ticket ${c.id}`} onFermer={onFermer}>
      <Carte>
        <Ligne g="Montant à envoyer" d={francs(c.reste)} className="total" />
      </Carte>
      {numeros.map((m) => (
        <Carte key={m.id}>
          <p className="ej-gras">{m.label}</p>
          <p style={{ fontSize: 22, fontWeight: 800, letterSpacing: 1, margin: "4px 0 8px" }}>{m.numero}</p>
          <Bouton variante="secondaire" petit onClick={() => copier(m.numero)}>
            📋 Copier le numéro
          </Bouton>
        </Carte>
      ))}
      <p className="ej-petit" style={{ margin: "4px 0 12px" }}>
        Après l'envoi, envoyez-nous la capture du message de confirmation : nous validons votre paiement.
      </p>
      <Bouton variante="wa" onClick={() => ecrireBoutique(`Bonjour JOKER, je viens de payer ${francs(c.reste)} pour le ticket ${c.id}. Voici la capture :`)}>
        💬 Envoyer la capture sur WhatsApp
      </Bouton>
    </Feuille>
  );
}

function FeuilleLivraison({ c, onFermer, onEnvoye }) {
  const { fiche, notifier } = useClient();
  const infos = mesInfos();
  const [tel, setTel] = useState(infos.tel || "");
  const [adresse, setAdresse] = useState(infos.adresse || "");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  async function valider() {
    const nom = [infos.nom, fiche?.prenom].find((n) => n && n.trim().length >= 2) || "Client";
    const d = demandeLivraison({ commandeId: c.id, livraison: "recuperation", nom, tel, adresse, codeClient: fiche?.codeParrainage || "" });
    const manque = manqueDemande(d);
    if (manque) {
      setErreur(manque);
      return;
    }
    setEnvoi(true);
    setErreur("");
    garderMesInfos({ ...infos, tel, adresse });
    try {
      await envoyer("demandes", null, d);
      noterEnvoi("livraisons", c.id);
      notifier("✅ Demande de livraison envoyée");
      onEnvoye();
    } catch (e) {
      if (e?.code === "lent") {
        noterEnvoi("livraisons", c.id);
        onEnvoye();
      }
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  }

  return (
    <Feuille titre="Me faire livrer" onFermer={onFermer}>
      <p className="ej-petit" style={{ marginBottom: 12 }}>
        Nous vous rapportons le ticket <b>{c.id}</b> chez vous. Livraison : {francs(FRAIS_LIVRAISON_DEFAUT)}, à payer avec le linge. Nous vous appelons pour fixer l'heure.
      </p>
      <Champ label="Votre téléphone" type="tel" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="90 00 00 00" />
      <Champ label="Adresse de livraison" multiligne rows={3} value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="Quartier, rue, repère (église, pharmacie…)" />
      <BoutonPosition onPosition={setAdresse} />
      {erreur && (
        <p className="ej-rouge ej-petit ej-gras" style={{ margin: "10px 0" }}>
          {erreur}
        </p>
      )}
      <Bouton onClick={valider} disabled={envoi} style={{ marginTop: 12 }}>
        {envoi ? "Envoi…" : "Envoyer ma demande"}
      </Bouton>
    </Feuille>
  );
}

function FeuilleAvis({ c, onFermer, onEnvoye }) {
  const { jeton, notifier } = useClient();
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  async function valider() {
    setEnvoi(true);
    setErreur("");
    try {
      await envoyer("avis", c.id, { jeton, note, commentaire: commentaire.trim().slice(0, 500) });
      noterEnvoi("avis", c.id);
      notifier("🙏 Merci pour votre avis !");
      onEnvoye();
    } catch (e) {
      if (e?.code === "lent") {
        noterEnvoi("avis", c.id);
        onEnvoye();
        return;
      }
      setErreur(e?.code === "permission-denied" ? "Un avis a déjà été donné pour ce ticket." : messageErreur(e));
      setEnvoi(false);
    }
  }

  return (
    <Feuille titre={`Votre avis · ticket ${c.id}`} onFermer={onFermer}>
      <p className="ej-petit" style={{ marginBottom: 10 }}>
        Comment s'est passé ce lavage ?
      </p>
      <div className="jc-choix-etoiles" role="radiogroup" aria-label="Note">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} role="radio" aria-checked={note === n} aria-label={`${n} sur 5`} className={n <= note ? "on" : ""} onClick={() => setNote(n)}>
            ★
          </button>
        ))}
      </div>
      {note > 0 && (
        <p className="ej-petit ej-gras" style={{ textAlign: "center", marginBottom: 10 }}>
          <Etoiles note={note} taille={14} /> {["", "Pas content", "Bof", "Correct", "Bien", "Parfait !"][note]}
        </p>
      )}
      <Champ
        label="Un mot pour nous (facultatif)"
        multiligne
        rows={3}
        maxLength={500}
        value={commentaire}
        onChange={(e) => setCommentaire(e.target.value)}
        placeholder={note && note <= 3 ? "Qu'est-ce qui n'allait pas ?" : "Ce qui vous a plu…"}
      />
      {erreur && (
        <p className="ej-rouge ej-petit ej-gras" style={{ margin: "10px 0" }}>
          {erreur}
        </p>
      )}
      <Bouton onClick={valider} disabled={!note || envoi} style={{ marginTop: 12 }}>
        {envoi ? "Envoi…" : "Envoyer mon avis"}
      </Bouton>
    </Feuille>
  );
}
