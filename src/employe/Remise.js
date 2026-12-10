// Remise du linge au client : retrouver la commande, liste de contrôle, encaisser, remettre.
import { useState } from "react";
import { useEspace, Bouton, Carte, Coche, Titre, Vide, Ligne, Champ, Section } from "./ui";
import CarteCommande, { remarquesDe } from "./CarteCommande";
import { PaiementForm } from "./FicheCommande";
import { etapeDe, estEnCours } from "../metier/etapes";
import { resteAPayer, dejaPaye } from "../metier/paiements";
import { clientDeCommande } from "../metier/commandes";
import { recompensesDisponibles } from "../metier/calculs";
import { ouvrirWhatsApp, messageMerci } from "../metier/messages";
import { francs, chiffres } from "../metier/format";

export default function Remise({ commandeInitiale }) {
  const { commandes, aller } = useEspace();
  const [recherche, setRecherche] = useState("");
  const [choisie, setChoisie] = useState(commandeInitiale || null);

  const c = choisie ? commandes.find((x) => x.id === choisie) : null;
  if (c) return <ControleRemise c={c} onRetour={() => setChoisie(null)} onFini={() => aller("accueil")} />;

  const q = recherche.trim().toLowerCase();
  const correspond = (x) =>
    !q || String(x.id).toLowerCase().includes(q) || String(x.client || "").toLowerCase().includes(q) || (chiffres(q).length >= 3 && chiffres(x.tel).includes(chiffres(q)));
  const prets = commandes.filter((x) => etapeDe(x) === "pret" && correspond(x)).sort((a, b) => String(a.client).localeCompare(String(b.client)));
  const pasPrets = q ? commandes.filter((x) => estEnCours(x) && correspond(x)) : [];

  return (
    <>
      <Titre>Remettre au client</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <div className="ej-champ ej-recherche">
          <label htmlFor="rech-remise">Numéro de ticket, nom ou téléphone</label>
          <input id="rech-remise" autoFocus placeholder="Ex : JK-012, Ama, 90…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        </div>
        <Section titre={`Prêts à rendre (${prets.length})`}>
          {prets.length === 0 && <Vide icone="🧺">{q ? "Aucun linge prêt ne correspond." : "Aucun linge prêt pour le moment."}</Vide>}
          {prets.map((x) => (
            <CarteCommande key={x.id} c={x} compacte onOuvrir={() => setChoisie(x.id)}>
              <Bouton variante="vert" onClick={() => setChoisie(x.id)}>
                🤝 Remettre ce linge
              </Bouton>
            </CarteCommande>
          ))}
        </Section>
        {pasPrets.length > 0 && (
          <Section titre="Pas encore prêts">
            {pasPrets.map((x) => (
              <CarteCommande key={x.id} c={x} compacte onOuvrir={() => setChoisie(x.id)} />
            ))}
          </Section>
        )}
      </div>
    </>
  );
}

function ControleRemise({ c, onRetour, onFini }) {
  const { clients, rewards, actions, notifier } = useEspace();
  const etape = etapeDe(c);
  const remarques = remarquesDe(c);
  const reste = resteAPayer(c);
  const client = clientDeCommande(clients, c);
  const cadeaux = c.recompenseAppliquee ? [] : recompensesDisponibles(client, rewards);
  const [ticketOk, setTicketOk] = useState(false);
  const [piecesOk, setPiecesOk] = useState(false);
  const [remarquesOk, setRemarquesOk] = useState(remarques.length === 0);
  const [sansPaiement, setSansPaiement] = useState(false);
  const [raison, setRaison] = useState("");
  const [fini, setFini] = useState(null);

  if (fini) {
    return (
      <div className="ej-page">
        <div className="ej-ticket">
          <p className="num" style={{ fontSize: 48 }}>
            🤝
          </p>
          <p className="ej-gras" style={{ fontSize: 20 }}>
            {fini.id} remis à {fini.client}
          </p>
          <p className="ej-doux">Merci pour ton travail !</p>
        </div>
        <div className="ej-pile">
          {fini.tel && (
            <Bouton variante="wa" onClick={() => ouvrirWhatsApp(fini.tel, messageMerci(fini, client?.points, actions.lienPour(fini)))}>
              💬 Envoyer un merci sur WhatsApp
            </Bouton>
          )}
          <Bouton onClick={onFini}>Terminé</Bouton>
        </div>
      </div>
    );
  }

  if (etape === "remis") {
    return (
      <>
        <Titre onRetour={onRetour}>{c.id}</Titre>
        <div className="ej-page">
          <Carte className="ok">Ce linge a déjà été remis{c.remisPar ? ` par ${c.remisPar}` : ""}.</Carte>
        </div>
      </>
    );
  }

  const payeOk = reste === 0 || (sansPaiement && raison.trim().length >= 3);
  const peutRemettre = ticketOk && piecesOk && remarquesOk && payeOk;

  function remettre() {
    const maj = actions.remettre(c, reste > 0 ? raison.trim() : null);
    notifier(`🤝 ${c.id} remis à ${c.client}`);
    setFini(maj);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <Titre onRetour={onRetour}>Remise {c.id}</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <Carte>
          <p className="ej-gras" style={{ fontSize: 19 }}>
            {c.client}
          </p>
          <p className="ej-doux">{c.tel}</p>
          {c.emplacement && (
            <p style={{ marginTop: 8, fontSize: 18 }}>
              📍 Rangé : <b>{c.emplacement}</b>
            </p>
          )}
        </Carte>

        {etape !== "pret" && (
          <Carte className="attention">
            ⚠️ Cette commande n'est pas marquée « Prêt » (étape actuelle : {etape}). Vérifie que le linge est vraiment terminé avant de le rendre.
          </Carte>
        )}

        <Section titre="1. Vérifier avec le client">
          <Coche on={ticketOk} onClick={() => setTicketOk(!ticketOk)}>
            Le client a montré le ticket <b>{c.id}</b> (ou donné son nom et son téléphone)
          </Coche>
          <Coche on={piecesOk} onClick={() => setPiecesOk(!piecesOk)}>
            J'ai compté <b>{c.nbPieces ? `${c.nbPieces} pièces` : "les pièces"}</b> devant le client
          </Coche>
          {remarques.length > 0 && (
            <Coche on={remarquesOk} onClick={() => setRemarquesOk(!remarquesOk)}>
              J'ai rappelé ce qui était noté au dépôt :
              <span style={{ display: "block" }}>
                {remarques.map((r, i) => (
                  <span className="ej-remarque" key={i}>
                    ⚠ {r}
                  </span>
                ))}
              </span>
            </Coche>
          )}
        </Section>

        {cadeaux.length > 0 && (
          <Section titre="🎁 Cadeau fidélité disponible">
            <p className="ej-doux ej-petit" style={{ marginBottom: 8 }}>
              {c.client} a {client?.points || 0} points. Propose-lui un cadeau :
            </p>
            {cadeaux.map((r) => (
              <Carte key={r.id}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 26 }}>{r.emoji || "🎁"}</span>
                  <div style={{ flex: 1 }}>
                    <p className="ej-gras">{r.label}</p>
                    <p className="ej-doux ej-petit">
                      {r.desc} · {r.pts} points
                    </p>
                  </div>
                  <Bouton variante="secondaire" petit style={{ width: "auto" }} onClick={() => window.confirm(`Donner « ${r.label} » à ${c.client} ? (−${r.pts} points)`) && actions.donnerCadeau(c, r)}>
                    Donner
                  </Bouton>
                </div>
              </Carte>
            ))}
          </Section>
        )}

        <Section titre="2. Paiement">
          <Carte className={reste === 0 ? "ok" : ""}>
            <Ligne g="Total" d={francs(c.total)} />
            {dejaPaye(c) > 0 && <Ligne g="Déjà payé" d={francs(dejaPaye(c))} />}
            <Ligne g={reste > 0 ? "Reste à payer" : "Paiement"} d={reste > 0 ? francs(reste) : "✓ Tout est payé"} className="total" />
          </Carte>
          {reste > 0 && !sansPaiement && <PaiementForm key={reste} c={c} />}
          {reste > 0 && (
            <>
              <Bouton variante="discret" onClick={() => setSansPaiement(!sansPaiement)}>
                {sansPaiement ? "Annuler" : "Le client ne peut pas payer maintenant…"}
              </Bouton>
              {sansPaiement && (
                <Champ label="Pourquoi ? (le gérant verra ce message) *" multiligne value={raison} onChange={(e) => setRaison(e.target.value)} placeholder="Ex : client régulier, paiera demain — accord du gérant par téléphone" />
              )}
            </>
          )}
        </Section>

        <Section titre="3. Remettre">
          <Bouton variante="vert" disabled={!peutRemettre} onClick={remettre}>
            ✅ Linge remis au client
          </Bouton>
          {!peutRemettre && (
            <p className="ej-doux ej-petit" style={{ marginTop: 8, textAlign: "center" }}>
              {!ticketOk || !piecesOk || !remarquesOk ? "Coche toutes les vérifications ci-dessus." : "Encaisse le reste à payer d'abord."}
            </p>
          )}
        </Section>
      </div>
    </>
  );
}
