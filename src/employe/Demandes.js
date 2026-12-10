// Section « Demandes » de l'accueil (employé et gérant) : ramassages et livraisons
// demandés depuis l'appli client. L'équipe appelle le client, puis crée la commande.
import { useEspace, Bouton, Carte, Section } from "./ui";
import { lienCarte, TYPES_DEMANDE } from "../metier/demandes";
import { msDe } from "../metier/suivi";
import { francs, heure, telValide, telInternational } from "../metier/format";
import { estAuKilo } from "../metier/calculs";
import { labelLivraison } from "../metier/constantes";
import { ouvrirWhatsApp } from "../metier/messages";

function resumePanier(d) {
  return (d.panier || []).map((l) => (estAuKilo(l) ? `${l.label}${l.poids ? ` (~${l.poids} kg)` : ""}` : `${l.label} ×${l.qte || 1}`)).join(", ");
}

function bonjour(d) {
  const prenom = String(d.nom || "").split(" ")[0];
  return d.type === "livraison"
    ? `Bonjour ${prenom}, ici JOKER LAVERIE. Nous avons bien reçu votre demande de livraison pour le ticket ${d.commandeId}. `
    : `Bonjour ${prenom}, ici JOKER LAVERIE. Nous avons bien reçu votre demande de ramassage (${d.numero || ""}). `;
}

export default function Demandes() {
  const { demandesAFaire, commandes, aller, actions, ouvrirFiche } = useEspace();
  if (!demandesAFaire || demandesAFaire.length === 0) return null;

  return (
    <Section titre={`📲 Demandes des clients (${demandesAFaire.length})`}>
      {demandesAFaire.map((d) => {
        const carte = lienCarte(d.adresse);
        const quand = msDe(d.creeLe);
        const cmd = d.type === "livraison" ? commandes.find((c) => String(c.id) === String(d.commandeId)) : null;
        return (
          <Carte key={d.id} className="attention">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
              <p className="ej-gras">
                {d.type === "livraison" ? "🛵" : "🧺"} {TYPES_DEMANDE[d.type] || "Demande"} · {d.nom}
              </p>
              <span className="ej-petit ej-doux">{quand ? heure(quand) : ""}</span>
            </div>
            {d.type === "livraison" ? (
              <p className="ej-petit">
                Ticket <b>{d.commandeId}</b> · {labelLivraison(d.livraison)}
                {!cmd && <span className="ej-rouge"> · ticket introuvable</span>}
              </p>
            ) : (
              <p className="ej-petit">
                {resumePanier(d) || "Services à préciser"}
                {d.totalEstime ? ` · environ ${francs(d.totalEstime)}` : ""}
              </p>
            )}
            <p className="ej-petit ej-doux" style={{ wordBreak: "break-word" }}>
              📍 {carte ? <a href={carte} target="_blank" rel="noopener noreferrer">Position GPS (carte)</a> : d.adresse || "Adresse à demander"}
              {d.codeParrain ? ` · parrain ${d.codeParrain}` : ""}
            </p>
            {d.type === "livraison" ? (
              cmd && (
                <Bouton
                  style={{ marginTop: 10 }}
                  onClick={() => {
                    if (actions.organiserLivraison(d)) ouvrirFiche(cmd.id);
                  }}
                >
                  🛵 Organiser la livraison
                </Bouton>
              )
            ) : (
              <Bouton style={{ marginTop: 10 }} onClick={() => aller("depot", { demande: d })}>
                ➕ Créer la commande
              </Bouton>
            )}
            <div className="ej-rangee" style={{ marginTop: 8 }}>
              {telValide(d.tel) && (
                <a className="ej-btn secondaire petit" href={`tel:+${telInternational(d.tel)}`} style={{ textDecoration: "none" }}>
                  📞 Appeler
                </a>
              )}
              {telValide(d.tel) && (
                <Bouton variante="wa" petit onClick={() => ouvrirWhatsApp(d.tel, bonjour(d))}>
                  💬 WhatsApp
                </Bouton>
              )}
              <Bouton variante="discret" petit onClick={() => window.confirm(`Retirer la demande de ${d.nom} ? Pense à prévenir le client.`) && actions.refuserDemande(d, "")}>
                Retirer
              </Bouton>
            </div>
          </Carte>
        );
      })}
    </Section>
  );
}
