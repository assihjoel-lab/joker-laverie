// Résumé d'une commande, réutilisé dans l'atelier, la remise et la caisse.
import { BadgeEtape, BadgePaiement } from "./ui";
import { etapeDe, estEnCours } from "../metier/etapes";
import { lignesDe, estAuKilo } from "../metier/calculs";
import { labelRemarque } from "../metier/constantes";
import { quand } from "../metier/format";

export function remarquesDe(c) {
  const r = [];
  lignesDe(c).forEach((l) => {
    (l.remarques || []).forEach((x) => r.push(`${labelRemarque(x)} (${l.label})`));
    if (l.note) r.push(l.note);
  });
  if (typeof c.note === "string" && c.note) r.push(c.note); // une note en nombre est l'avis du client
  return r;
}

export function resumeArticles(c) {
  return lignesDe(c)
    .map((l) => (estAuKilo(l) ? `${l.label} ${l.poids || "?"} kg` : `${l.qte} × ${l.label}`))
    .join(" · ");
}

export default function CarteCommande({ c, onOuvrir, children, compacte }) {
  const etape = etapeDe(c);
  const promis = c.heureRetrait ? new Date(c.heureRetrait) : null;
  const enRetard = promis && estEnCours(c) && promis.getTime() < Date.now();
  const remarques = remarquesDe(c);
  return (
    <div className={`ej-carte ${enRetard ? "alerte" : ""}`}>
      <button type="button" onClick={onOuvrir} style={{ all: "unset", display: "block", width: "100%", cursor: "pointer" }} aria-label={`Ouvrir la commande ${c.id} de ${c.client}`}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <p className="ej-ticket-num">{c.id}</p>
            <p className="ej-gras" style={{ fontSize: 17 }}>
              {c.client}
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
            <BadgeEtape etape={etape} />
            <BadgePaiement c={c} />
          </div>
        </div>
        {!compacte && (
          <p className="ej-doux ej-petit" style={{ marginTop: 6 }}>
            {c.nbPieces ? <b style={{ color: "var(--texte)" }}>{c.nbPieces} pièces · </b> : null}
            {resumeArticles(c)}
          </p>
        )}
        {!compacte && remarques.length > 0 && (
          <div>
            {remarques.map((r, i) => (
              <span className="ej-remarque" key={i}>
                ⚠ {r}
              </span>
            ))}
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {promis && estEnCours(c) && <span className={`ej-badge ${enRetard ? "retard" : "recu"}`}>⏱ {enRetard ? "En retard — promis " : "Promis "}{quand(promis)}</span>}
          {etape === "pret" && c.emplacement && <span className="ej-badge pret">📍 {c.emplacement}</span>}
          {c.livraison && <span className="ej-badge sechage">🛵 Livraison</span>}
          {c.poidsStatut === "estimated" && <span className="ej-badge reste">⚖️ Poids à confirmer</span>}
        </div>
      </button>
      {children && <div style={{ marginTop: 12 }}>{children}</div>}
    </div>
  );
}
