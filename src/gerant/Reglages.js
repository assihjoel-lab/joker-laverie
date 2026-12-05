// Réglages (gérant) : numéros Mobile Money, boutique fermée, objectif, ancien tableau de bord.
import { useState } from "react";
import { useEspace, Bouton, Carte, Champ, Coche, Feuille, Ligne, Section, Titre } from "../employe/ui";
import { objectifEnNombre } from "../metier/gestion";
import { FLOOZ_DEFAUT, TMONEY_DEFAUT, FRAIS_LIVRAISON_DEFAUT } from "../metier/constantes";
import { francs, chiffres } from "../metier/format";

export default function Reglages({ onRetour }) {
  const { paiementConfig, statutLaverie, saveStatutLaverie, objectifJour, onAncienEcran, onDeconnexion, actions, notifier } = useEspace();
  const [mobile, setMobile] = useState(false);
  const [objectif, setObjectif] = useState(false);
  const [message, setMessage] = useState(statutLaverie?.message || "");
  const ouvert = !statutLaverie || statutLaverie.ouvert !== false;

  function changerBoutique(o) {
    saveStatutLaverie({ ...(statutLaverie || {}), ouvert: o, message: message.trim() }).catch(console.error);
    actions.journal("reglage", o ? "Boutique indiquée ouverte" : "Boutique indiquée fermée" + (message.trim() ? " · " + message.trim() : ""));
    notifier(o ? "🔓 Boutique indiquée ouverte" : "🔒 Boutique indiquée fermée");
  }

  return (
    <>
      <Titre onRetour={onRetour}>Réglages</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <Section titre="📲 Mobile Money">
          <Carte>
            <Ligne g="🟢 Flooz" d={paiementConfig?.flooz || FLOOZ_DEFAUT} />
            <Ligne g="🔴 T-Money" d={paiementConfig?.tmoney || TMONEY_DEFAUT} />
            <Ligne g="🛵 Frais de livraison par défaut" d={francs(paiementConfig?.livraisonFrais || FRAIS_LIVRAISON_DEFAUT)} />
            <Bouton variante="secondaire" petit style={{ marginTop: 10 }} onClick={() => setMobile(true)}>
              ✏️ Modifier
            </Bouton>
          </Carte>
        </Section>

        <Section titre="🏪 Boutique">
          <Carte className={ouvert ? "ok" : "alerte"}>
            <p className="ej-gras" style={{ marginBottom: 8 }}>
              {ouvert ? "🔓 Indiquée ouverte dans l'appli client" : "🔒 Indiquée fermée dans l'appli client"}
            </p>
            <Champ label="Message affiché quand c'est fermé" multiligne value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex : Fermé pour la fête, réouverture lundi 8 h." />
            <Bouton variante={ouvert ? "danger" : "vert"} onClick={() => changerBoutique(!ouvert)}>
              {ouvert ? "🔒 Indiquer fermée" : "🔓 Indiquer ouverte"}
            </Bouton>
          </Carte>
        </Section>

        <Section titre="🎯 Objectif du jour">
          <Carte>
            <Ligne g="Objectif d'encaissement par jour" d={francs(objectifEnNombre(objectifJour))} />
            <Bouton variante="secondaire" petit style={{ marginTop: 10 }} onClick={() => setObjectif(true)}>
              ✏️ Modifier
            </Bouton>
          </Carte>
        </Section>

        {onAncienEcran && (
          <Section titre="🕰️ Ancien tableau de bord">
            <Carte>
              <p className="ej-petit ej-doux" style={{ marginBottom: 10 }}>
                Toujours disponible pendant la transition, si une fonction manque ici.
              </p>
              <Bouton variante="secondaire" petit onClick={() => onAncienEcran("home")}>
                Ouvrir l'ancien tableau de bord
              </Bouton>
            </Carte>
          </Section>
        )}

        <div style={{ marginTop: 24 }}>
          <Bouton variante="discret" onClick={onDeconnexion}>
            🚪 Se déconnecter
          </Bouton>
        </div>
      </div>
      {mobile && <FeuilleMobile onFermer={() => setMobile(false)} />}
      {objectif && <FeuilleObjectif onFermer={() => setObjectif(false)} />}
    </>
  );
}

// Numéros Flooz / T-Money : sensible, les clients envoient l'argent à ces numéros.
function FeuilleMobile({ onFermer }) {
  const { paiementConfig, savePaiementConfig, actions, notifier } = useEspace();
  const [flooz, setFlooz] = useState(paiementConfig?.flooz || FLOOZ_DEFAUT);
  const [tmoney, setTmoney] = useState(paiementConfig?.tmoney || TMONEY_DEFAUT);
  const [frais, setFrais] = useState(String(paiementConfig?.livraisonFrais || FRAIS_LIVRAISON_DEFAUT));
  const [verifie, setVerifie] = useState(false);
  const floozAvant = paiementConfig?.flooz || FLOOZ_DEFAUT;
  const tmoneyAvant = paiementConfig?.tmoney || TMONEY_DEFAUT;
  const numerosChanges = chiffres(flooz) !== chiffres(floozAvant) || chiffres(tmoney) !== chiffres(tmoneyAvant);
  const ok = chiffres(flooz).length >= 8 && chiffres(tmoney).length >= 8 && parseInt(frais, 10) >= 0 && (!numerosChanges || verifie);

  function valider() {
    savePaiementConfig({ ...(paiementConfig || {}), flooz: flooz.trim(), tmoney: tmoney.trim(), livraisonFrais: parseInt(frais, 10) || 0 }).catch(console.error);
    const changes = [];
    if (chiffres(flooz) !== chiffres(floozAvant)) changes.push(`Flooz ${floozAvant} → ${flooz.trim()}`);
    if (chiffres(tmoney) !== chiffres(tmoneyAvant)) changes.push(`T-Money ${tmoneyAvant} → ${tmoney.trim()}`);
    if ((parseInt(frais, 10) || 0) !== (paiementConfig?.livraisonFrais || FRAIS_LIVRAISON_DEFAUT)) changes.push(`frais de livraison ${francs(parseInt(frais, 10) || 0)}`);
    actions.journal("reglage", "Mobile Money : " + (changes.join(", ") || "aucun changement"));
    notifier("✅ Réglages enregistrés");
    onFermer();
  }

  return (
    <Feuille titre="Mobile Money" onFermer={onFermer}>
      <Champ label="Numéro Flooz *" inputMode="tel" value={flooz} onChange={(e) => setFlooz(e.target.value)} />
      <Champ label="Numéro T-Money *" inputMode="tel" value={tmoney} onChange={(e) => setTmoney(e.target.value)} />
      <Champ label="Frais de livraison par défaut (F)" inputMode="numeric" value={frais} onChange={(e) => setFrais(e.target.value.replace(/\D/g, ""))} />
      {numerosChanges && (
        <Carte className="attention">
          <p className="ej-petit ej-gras" style={{ marginBottom: 8 }}>
            ⚠️ Les clients enverront leur argent à ces numéros. Une erreur d'un seul chiffre et l'argent part chez quelqu'un d'autre.
          </p>
          <Coche on={verifie} onClick={() => setVerifie(!verifie)}>
            J'ai vérifié chiffre par chiffre : {flooz.trim()} et {tmoney.trim()}
          </Coche>
        </Carte>
      )}
      <Bouton disabled={!ok} onClick={valider}>
        💾 Enregistrer
      </Bouton>
    </Feuille>
  );
}

// Objectif d'encaissement du jour, enregistré comme un nombre.
export function FeuilleObjectif({ onFermer }) {
  const { objectifJour, saveObjectifJour, actions, notifier } = useEspace();
  const avant = objectifEnNombre(objectifJour);
  const [montant, setMontant] = useState(String(avant));
  const ok = parseInt(montant, 10) > 0;
  return (
    <Feuille titre="Objectif du jour" onFermer={onFermer}>
      <Champ label="Combien voulez-vous encaisser par jour ? (F)" inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value.replace(/\D/g, ""))} autoFocus />
      <Bouton
        disabled={!ok}
        onClick={() => {
          const m = parseInt(montant, 10);
          saveObjectifJour(m).catch(console.error);
          actions.journal("reglage", `Objectif du jour : ${francs(avant)} → ${francs(m)}`);
          notifier("🎯 Objectif enregistré");
          onFermer();
        }}
      >
        💾 Enregistrer
      </Bouton>
    </Feuille>
  );
}
