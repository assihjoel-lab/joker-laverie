// Fidélité (points, niveau, cadeaux, parrainage) et Friperie (articles à vendre).
import { Bouton, Carte, Section, Vide } from "../employe/ui";
import { niveau } from "../metier/calculs";
import { francs } from "../metier/format";
import { BOUTIQUE, NIVEAUX } from "../metier/constantes";
import { useClient, InviteLien, ecrireBoutique } from "./commun";

const ICONES_NIVEAU = { Bronze: "🥉", Silver: "🥈", Gold: "🥇", Platinum: "💎" };

export default function Fidelite() {
  const { fiche, rewards, notifier } = useClient();
  const points = fiche?.points || 0;
  const n = niveau(points);
  const suivant = NIVEAUX.find((x) => x.min > points);
  const debut = n.min;
  const fin = suivant ? suivant.min : n.min;
  const pct = suivant ? Math.round(((points - debut) / (fin - debut)) * 100) : 100;
  const code = fiche?.codeParrainage || "";

  function partager() {
    const texte = `Je fais laver mon linge chez ${BOUTIQUE.nom} (Agoè-Cacavéli). Donne mon code ${code} à ton premier dépôt : tu as −10 % ! 🧺`;
    if (navigator.share) {
      navigator.share({ text: texte }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(texte)}`, "_blank");
    }
  }

  function copier() {
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => notifier("Code copié"), () => {});
  }

  return (
    <>
      {fiche ? (
        <Carte className="jc-points">
          <p className="ej-petit">Mes points</p>
          <p className="jc-gros-chiffre">{points}</p>
          <p className="ej-gras">
            {ICONES_NIVEAU[n.label]} Niveau {n.label}
            {n.remise ? ` · −${n.remise} % sur chaque dépôt` : ""}
          </p>
          {suivant && (
            <>
              <div className="jc-barre" aria-hidden="true">
                <span style={{ width: `${Math.max(4, pct)}%` }} />
              </div>
              <p className="ej-petit">
                Encore {suivant.min - points} points pour {ICONES_NIVEAU[suivant.label]} {suivant.label} (−{suivant.remise} %)
              </p>
            </>
          )}
        </Carte>
      ) : (
        <InviteLien />
      )}

      <Section titre="Mes cadeaux">
        {rewards.length === 0 && <Vide icone="🎁">Les cadeaux arrivent bientôt.</Vide>}
        {rewards.map((r) => {
          const ok = fiche && points >= (r.pts || 0);
          return (
            <Carte key={r.id} className={ok ? "ok" : ""}>
              <div className="jc-entre">
                <p className="ej-gras">
                  {r.emoji || "🎁"} {r.label}
                </p>
                <span className={ok ? "ej-vert ej-gras" : "ej-doux ej-gras"}>{r.pts} pts</span>
              </div>
              {r.desc && <p className="ej-petit ej-doux">{r.desc}</p>}
              {ok && <p className="ej-petit ej-vert ej-gras">✓ Disponible : demandez-le à la boutique</p>}
            </Carte>
          );
        })}
        <p className="ej-petit ej-doux">1 point pour chaque 100 F dépensés. Le cadeau se donne quand vous récupérez votre linge.</p>
      </Section>

      {code && (
        <Section titre="Parrainage">
          <Carte>
            <p className="ej-petit">Votre code à donner à vos proches :</p>
            <p className="jc-code">{code}</p>
            <p className="ej-petit" style={{ marginBottom: 10 }}>
              À leur premier dépôt, ils ont −10 %, et vous gagnez 20 points.
            </p>
            <div className="ej-rangee">
              <Bouton variante="wa" onClick={partager}>
                📤 Partager
              </Bouton>
              <Bouton variante="secondaire" onClick={copier}>
                📋 Copier
              </Bouton>
            </div>
          </Carte>
        </Section>
      )}
    </>
  );
}

export function Friperie() {
  const { friperie } = useClient();
  if (friperie.length === 0) return <Vide icone="👗">Notre sélection de vêtements arrive bientôt.</Vide>;
  return (
    <>
      <p className="ej-petit ej-doux" style={{ marginBottom: 10 }}>
        Vêtements de seconde main, lavés et repassés chez nous.
      </p>
      {friperie.map((a) => (
        <Carte key={a.id} className="jc-article">
          <div className="photo">{a.photo ? <img src={a.photo} alt={a.nom} loading="lazy" /> : <span>{a.emoji || "👕"}</span>}</div>
          <div style={{ padding: "10px 2px 0" }}>
            <p className="ej-gras">{a.nom}</p>
            <p className="ej-petit ej-doux">
              {[a.taille && `Taille ${a.taille}`, a.etat].filter(Boolean).join(" · ")}
            </p>
            <p className="ej-gras" style={{ fontSize: 19, margin: "4px 0 8px", color: "var(--bleu)" }}>
              {francs(a.prix || 0)}
            </p>
            <Bouton
              variante="wa"
              onClick={() => ecrireBoutique(`Bonjour JOKER 👋 Je suis intéressé(e) par : ${a.nom}${a.taille ? ` (taille ${a.taille})` : ""}, ${francs(a.prix || 0)}. Est-il encore disponible ?`)}
            >
              💬 Je le veux
            </Bouton>
          </div>
        </Carte>
      ))}
    </>
  );
}
