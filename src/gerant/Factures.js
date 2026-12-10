// Factures (gérant) : les commandes d'une période, recherche, ticket à réimprimer, reçu renvoyé sur WhatsApp.
import { useMemo, useState } from "react";
import { useEspace, BadgePaiement, Bouton, Carte, Puce, Titre, Vide } from "../employe/ui";
import { PERIODES_FACTURES, commandesDePeriode, chercherCommandes, totauxFactures } from "../metier/clientele";
import { resumeServices } from "../metier/commandes";
import { imprimerTicket } from "../metier/tickets";
import { ouvrirWhatsApp, messageFacture } from "../metier/messages";
import { francs, telValide } from "../metier/format";

const PAR_PAGE = 40;

export default function Factures({ onRetour }) {
  const { commandes, ouvrirFiche, actions } = useEspace();
  const [periode, setPeriode] = useState("jour");
  const [recherche, setRecherche] = useState("");
  const [nb, setNb] = useState(PAR_PAGE);
  const [ouverte, setOuverte] = useState(null);

  const dePeriode = useMemo(() => commandesDePeriode(commandes, recherche ? "tout" : periode), [commandes, periode, recherche]);
  const liste = chercherCommandes(dePeriode, recherche);
  const t = totauxFactures(liste);

  return (
    <>
      <Titre onRetour={onRetour}>Factures</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <div className="ej-champ ej-recherche">
          <label htmlFor="rech-factures">Nom, numéro de ticket, téléphone ou code</label>
          <input id="rech-factures" placeholder="Ex : JK-012, Ama, 90…" value={recherche} onChange={(e) => { setRecherche(e.target.value); setNb(PAR_PAGE); }} />
        </div>

        {!recherche && (
          <div className="ej-puces" style={{ marginBottom: 12 }}>
            {PERIODES_FACTURES.map((p) => (
              <Puce key={p.id} on={periode === p.id} onClick={() => { setPeriode(p.id); setNb(PAR_PAGE); }}>
                {p.label}
              </Puce>
            ))}
          </div>
        )}
        {recherche && <p className="ej-petit ej-doux" style={{ marginBottom: 10 }}>Recherche dans toutes les commandes.</p>}

        <div className="ej-chiffres" style={{ marginBottom: 14 }}>
          <div className="ej-chiffre">
            <b>{t.nb}</b>
            <span>Commandes</span>
          </div>
          <div className="ej-chiffre">
            <b style={{ fontSize: 18, lineHeight: "31px" }}>{francs(t.total)}</b>
            <span>Montant</span>
          </div>
          <div className="ej-chiffre">
            <b style={{ fontSize: 18, lineHeight: "31px" }} className={t.reste ? "ej-orange" : "ej-vert"}>
              {francs(t.reste)}
            </b>
            <span>Pas encore payé</span>
          </div>
        </div>

        {liste.length === 0 && <Vide icone="🧾">{recherche ? "Aucune commande ne correspond." : "Aucune commande sur cette période."}</Vide>}
        {liste.slice(0, nb).map((c) => (
          <Carte key={c.id}>
            <button type="button" className="ej-lien-ligne" onClick={() => setOuverte(ouverte === c.id ? null : c.id)} aria-expanded={ouverte === c.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <p className="ej-gras">
                    {c.id} · {c.client}
                  </p>
                  <p className="ej-petit ej-doux">
                    {c.date} · {resumeServices(c) || c.serviceLabel || "—"}
                  </p>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <p className="ej-gras">{francs(c.total)}</p>
                  <BadgePaiement c={c} />
                </div>
              </div>
            </button>
            {ouverte === c.id && (
              <div className="ej-pile" style={{ marginTop: 10 }}>
                <div className="ej-rangee">
                  <Bouton variante="secondaire" petit onClick={() => imprimerTicket(c, "58mm", actions.lienPour(c))}>
                    🖨️ Ticket 58 mm
                  </Bouton>
                  <Bouton variante="secondaire" petit onClick={() => imprimerTicket(c, "80mm", actions.lienPour(c))}>
                    🖨️ Ticket 80 mm
                  </Bouton>
                </div>
                {telValide(c.tel) ? (
                  <Bouton variante="wa" petit onClick={() => ouvrirWhatsApp(c.tel, messageFacture(c, actions.lienPour(c)))}>
                    💬 Renvoyer le reçu sur WhatsApp
                  </Bouton>
                ) : (
                  <p className="ej-petit ej-doux">Pas de numéro de téléphone pour envoyer le reçu.</p>
                )}
                <Bouton variante="discret" petit onClick={() => ouvrirFiche(c.id)}>
                  Ouvrir la fiche de la commande ›
                </Bouton>
              </div>
            )}
          </Carte>
        ))}
        {liste.length > nb && (
          <Bouton variante="secondaire" onClick={() => setNb((n) => n + PAR_PAGE)}>
            Voir plus ({liste.length - nb} autres)
          </Bouton>
        )}
      </div>
    </>
  );
}
