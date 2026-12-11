// Petits composants communs de l'interface employé.
import { createContext, forwardRef, useContext, useEffect } from "react";
import { infoEtape, etapeDe } from "../metier/etapes";
import { resteAPayer } from "../metier/paiements";
import { francs } from "../metier/format";

export const EspaceContext = createContext(null);
export function useEspace() {
  return useContext(EspaceContext);
}

export function Bouton({ children, variante = "primaire", petit, className = "", ...props }) {
  return (
    <button type="button" className={`ej-btn ${variante} ${petit ? "petit" : ""} ${className}`} {...props}>
      {children}
    </button>
  );
}

export const Carte = forwardRef(function Carte({ children, onClick, className = "", ...props }, ref) {
  if (onClick) {
    return (
      <button type="button" ref={ref} className={`ej-carte cliquable ${className}`} onClick={onClick} {...props}>
        {children}
      </button>
    );
  }
  return (
    <div ref={ref} className={`ej-carte ${className}`} {...props}>
      {children}
    </div>
  );
});

export function Champ({ label, aide, multiligne, id, ...props }) {
  const cle = id || "c_" + String(label || "").replace(/\W+/g, "_");
  return (
    <div className="ej-champ">
      {label && <label htmlFor={cle}>{label}</label>}
      {multiligne ? <textarea id={cle} {...props} /> : <input id={cle} {...props} />}
      {aide && <p className="aide">{aide}</p>}
    </div>
  );
}

export function Puce({ on, alerte, children, ...props }) {
  return (
    <button type="button" className={`ej-puce ${on ? "on" : ""} ${alerte ? "alerte" : ""}`} aria-pressed={!!on} {...props}>
      {children}
    </button>
  );
}

export function Coche({ on, children, ...props }) {
  return (
    <button type="button" className={`ej-coche ${on ? "on" : ""}`} aria-pressed={!!on} {...props}>
      <span className="case">{on ? "✓" : ""}</span>
      <span>{children}</span>
    </button>
  );
}

// Titre d'une liste qui s'ouvre et se ferme (ex : « Pressing » dans les prix).
export function BoutonDeroulant({ ouvert, onClick, children }) {
  return (
    <button type="button" className="ej-deroulant" onClick={onClick} aria-expanded={!!ouvert}>
      <span>{children}</span>
      <span aria-hidden="true">{ouvert ? "▲" : "▼"}</span>
    </button>
  );
}

export function Compteur({ valeur, onChange, min = 0, pas = 1, decimal = false, label }) {
  const v = decimal ? parseFloat(valeur) || 0 : parseInt(valeur, 10) || 0;
  const arrondi = (x) => (decimal ? Math.round(x * 10) / 10 : x);
  return (
    <div className="ej-compteur">
      <button type="button" aria-label={"Moins " + (label || "")} onClick={() => onChange(String(Math.max(min, arrondi(v - pas))))}>
        −
      </button>
      <input
        inputMode={decimal ? "decimal" : "numeric"}
        aria-label={label}
        value={valeur}
        onChange={(e) => onChange(e.target.value.replace(",", "."))}
        onFocus={(e) => e.target.select()}
      />
      <button type="button" aria-label={"Plus " + (label || "")} onClick={() => onChange(String(arrondi(v + pas)))}>
        +
      </button>
    </div>
  );
}

export function Feuille({ titre, onFermer, children }) {
  useEffect(() => {
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = avant;
    };
  }, []);
  return (
    <div className="ej-voile" onClick={onFermer} role="dialog" aria-modal="true" aria-label={typeof titre === "string" ? titre : undefined}>
      <div className="ej-feuille" onClick={(e) => e.stopPropagation()}>
        <div className="ej-feuille-tete">
          <h2>{titre}</h2>
          <button type="button" className="ej-fermer" onClick={onFermer} aria-label="Fermer">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Section({ titre, action, children }) {
  return (
    <>
      <div className="ej-section">
        <h2>{titre}</h2>
        {action}
      </div>
      {children}
    </>
  );
}

export function Ligne({ g, d, className = "" }) {
  return (
    <div className={`ej-ligne ${className}`}>
      <span>{g}</span>
      <span className="d">{d}</span>
    </div>
  );
}

export function BadgeEtape({ c, etape }) {
  const e = infoEtape(etape || etapeDe(c));
  return (
    <span className={`ej-badge ${e.id}`}>
      {e.icone} {e.label}
    </span>
  );
}

export function BadgePaiement({ c }) {
  const reste = resteAPayer(c);
  if (reste === 0) return <span className="ej-badge paye">✓ Payé</span>;
  return <span className="ej-badge reste">À payer {francs(reste)}</span>;
}

export function Vide({ icone = "🧺", children }) {
  return (
    <div className="ej-vide">
      <span className="ico">{icone}</span>
      {children}
    </div>
  );
}

export function Titre({ children, onRetour, action }) {
  return (
    <div className="ej-titre">
      {onRetour && (
        <button type="button" className="retour" onClick={onRetour} aria-label="Retour">
          ←
        </button>
      )}
      <h1 style={{ flex: 1 }}>{children}</h1>
      {action}
    </div>
  );
}
