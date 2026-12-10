// Petits morceaux partagés par les écrans de l'appli client.
import { createContext, useContext } from "react";
import { Bouton, Carte } from "../employe/ui";
import { BOUTIQUE } from "../metier/constantes";
import { ouvrirWhatsApp } from "../metier/messages";

export const ClientContext = createContext(null);
export function useClient() {
  return useContext(ClientContext);
}

export function ecrireBoutique(message) {
  return ouvrirWhatsApp(BOUTIQUE.telWhatsApp, message);
}

// Message prêt à envoyer à la boutique. Avec un ancien QR code, on ajoute le code ou le ticket
// qu'il contenait : la boutique retrouve plus vite le client (elle vérifie avec son numéro).
export function demanderMonLien() {
  const q = new URLSearchParams(window.location.search);
  const propre = (v) => String(v || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 20);
  const code = propre(q.get("code"));
  const ticket = propre(q.get("ticket"));
  const repere = code ? `Mon ancien code : ${code}. ` : ticket ? `Mon ticket : ${ticket}. ` : "";
  ecrireBoutique(`Bonjour JOKER 👋 Je voudrais recevoir mon lien personnel pour suivre mon linge. ${repere}Mon nom : `);
}

// Carte affichée à la place des infos privées quand il n'y a pas (ou plus) de lien valable.
export function InviteLien() {
  const { jeton, suivi, ancien, oublierLien } = useClient();
  if (jeton && suivi === undefined) {
    return (
      <Carte>
        <p className="ej-doux">Chargement de votre suivi…</p>
      </Carte>
    );
  }
  if (jeton && suivi === "erreur") {
    return (
      <Carte className="attention">
        <p className="ej-gras">Votre suivi ne s'affiche pas pour le moment.</p>
        <p className="ej-petit" style={{ margin: "4px 0 10px" }}>
          Vérifiez votre connexion internet. Si cela continue, écrivez-nous.
        </p>
        <Bouton variante="wa" onClick={() => ecrireBoutique("Bonjour JOKER, je n'arrive pas à voir le suivi de mon linge. Mon nom : ")}>
          💬 Nous écrire sur WhatsApp
        </Bouton>
      </Carte>
    );
  }
  if (jeton && suivi === null) {
    return (
      <Carte className="attention">
        <p className="ej-gras">🔗 Ce lien ne marche plus</p>
        <p className="ej-petit" style={{ margin: "4px 0 10px" }}>
          Si vous venez de déposer votre linge, attendez une minute. Sinon, votre lien a changé : demandez-nous le nouveau.
        </p>
        <div className="ej-pile">
          <Bouton variante="wa" onClick={demanderMonLien}>
            📲 Recevoir mon lien
          </Bouton>
          <Bouton variante="discret" onClick={oublierLien}>
            Oublier ce lien
          </Bouton>
        </div>
      </Carte>
    );
  }
  return (
    <Carte className={ancien ? "attention" : ""}>
      <p className="ej-gras">{ancien ? "🔗 Votre lien a changé" : "📱 Suivez votre linge en direct"}</p>
      <p className="ej-petit" style={{ margin: "4px 0 10px" }}>
        {ancien
          ? "Pour protéger vos informations, chaque client a maintenant son lien personnel. Scannez le QR code de votre dernier ticket, ou demandez-nous votre lien."
          : "Scannez le QR code de votre ticket, ou ouvrez le lien reçu sur WhatsApp. Vous verrez où en est votre linge, vos points et vos cadeaux."}
      </p>
      <Bouton variante="wa" onClick={demanderMonLien}>
        📲 Recevoir mon lien
      </Bouton>
    </Carte>
  );
}

// Titre d'une liste qui s'ouvre et se ferme (ex : « Pressing » dans les prix).
export function BoutonDeroulant({ ouvert, onClick, children }) {
  return (
    <button type="button" className="jc-deroulant" onClick={onClick} aria-expanded={!!ouvert}>
      <span>{children}</span>
      <span aria-hidden="true">{ouvert ? "▲" : "▼"}</span>
    </button>
  );
}

export function Etoiles({ note, taille = 22 }) {
  return (
    <span className="jc-etoiles" style={{ fontSize: taille }} aria-label={`${note} sur 5`}>
      {"★".repeat(note)}
      <span className="vide">{"★".repeat(Math.max(0, 5 - note))}</span>
    </span>
  );
}
