// Atelier : le linge rangé par étape, un gros bouton pour passer à l'étape suivante.
import { useMemo, useState } from "react";
import { useEspace, Bouton, Titre, Vide, Feuille, Puce, Coche, Champ } from "./ui";
import CarteCommande from "./CarteCommande";
import { ETAPES_ATELIER, etapeDe, etapeSuivante, infoEtape } from "../metier/etapes";
import { ouvrirWhatsApp, messagePret } from "../metier/messages";
import { chiffres } from "../metier/format";

export default function Atelier({ etapeInitiale }) {
  const { commandes, actions, ouvrirFiche, aller } = useEspace();
  const [onglet, setOnglet] = useState(ETAPES_ATELIER.some((e) => e.id === etapeInitiale) ? etapeInitiale : "recu");
  const [recherche, setRecherche] = useState("");
  const [pourPret, setPourPret] = useState(null);

  const parEtape = useMemo(() => {
    const m = {};
    ETAPES_ATELIER.forEach((e) => (m[e.id] = []));
    commandes.forEach((c) => {
      const e = etapeDe(c);
      if (m[e]) m[e].push(c);
    });
    Object.values(m).forEach((l) => l.sort((a, b) => new Date(a.heureRetrait || a.createdAt || 0) - new Date(b.heureRetrait || b.createdAt || 0)));
    return m;
  }, [commandes]);

  const q = recherche.trim().toLowerCase();
  const liste = q
    ? commandes.filter(
        (c) =>
          etapeDe(c) !== "remis" &&
          (String(c.id).toLowerCase().includes(q) || String(c.client || "").toLowerCase().includes(q) || (chiffres(q).length >= 3 && chiffres(c.tel).includes(chiffres(q))))
      )
    : parEtape[onglet];

  function avancer(c) {
    const suivante = etapeSuivante(etapeDe(c));
    if (suivante === "pret") setPourPret(c);
    else if (suivante === "remis") aller("remise", { commandeId: c.id });
    else if (suivante) actions.avancer(c, suivante);
  }

  return (
    <>
      <Titre>Atelier</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        <div className="ej-champ ej-recherche">
          <input placeholder="Chercher un ticket, un nom…" value={recherche} onChange={(e) => setRecherche(e.target.value)} aria-label="Chercher une commande" />
        </div>
        {!q && (
          <div className="ej-onglets" role="tablist">
            {ETAPES_ATELIER.map((e) => (
              <button type="button" role="tab" aria-selected={onglet === e.id} key={e.id} className={`ej-onglet ${onglet === e.id ? "on" : ""}`} onClick={() => setOnglet(e.id)}>
                {e.icone} {e.label}
                <span className="nb">{parEtape[e.id].length}</span>
              </button>
            ))}
          </div>
        )}
        {!q && infoEtape(onglet).consigne && <p className="ej-doux ej-petit" style={{ marginBottom: 12 }}>👉 {infoEtape(onglet).consigne}</p>}

        {liste.length === 0 && <Vide>{q ? "Aucune commande trouvée." : `Rien à l'étape « ${infoEtape(onglet).label} ».`}</Vide>}
        {liste.map((c) => {
          const suivante = etapeSuivante(etapeDe(c));
          return (
            <CarteCommande key={c.id} c={c} onOuvrir={() => ouvrirFiche(c.id)}>
              {suivante && (
                <Bouton variante={suivante === "pret" || suivante === "remis" ? "vert" : "primaire"} onClick={() => avancer(c)}>
                  {suivante === "remis" ? "🤝 Remettre au client" : `→ ${infoEtape(suivante).icone} ${infoEtape(suivante).label}`}
                </Bouton>
              )}
            </CarteCommande>
          );
        })}
      </div>

      {pourPret && <FeuillePret c={pourPret} onFermer={() => setPourPret(null)} />}
    </>
  );
}

// Passage à « Prêt » : où le sac est rangé, et prévenir le client.
export function FeuillePret({ c, onFermer }) {
  const { commandes, actions, notifier } = useEspace();
  const recents = [...new Set(commandes.filter((x) => x.emplacement).map((x) => x.emplacement))].slice(0, 6);
  const [emplacement, setEmplacement] = useState(c.emplacement || "");
  const [prevenir, setPrevenir] = useState(!!c.tel);
  const [verifie, setVerifie] = useState(false);

  function valider() {
    const maj = actions.avancer(c, "pret", { emplacement: emplacement.trim() });
    if (prevenir && c.tel) ouvrirWhatsApp(c.tel, messagePret(maj, actions.lienPour(maj)));
    notifier(`✅ ${c.id} est prêt`);
    onFermer();
  }

  return (
    <Feuille titre={`${c.id} est prêt ?`} onFermer={onFermer}>
      <Coche on={verifie} onClick={() => setVerifie(!verifie)}>
        J'ai vérifié : propre, sec, repassé, plié, et il y a bien {c.nbPieces || "toutes les"} pièce{c.nbPieces > 1 ? "s" : ""} dans le sac.
      </Coche>
      <Champ label="Où ranges-tu le sac ?" value={emplacement} onChange={(e) => setEmplacement(e.target.value)} placeholder="Ex : Étagère B, Casier 3" />
      {recents.length > 0 && (
        <div className="ej-puces" style={{ marginTop: -6, marginBottom: 14 }}>
          {recents.map((r) => (
            <Puce key={r} on={emplacement === r} onClick={() => setEmplacement(r)}>
              {r}
            </Puce>
          ))}
        </div>
      )}
      {c.tel && (
        <Coche on={prevenir} onClick={() => setPrevenir(!prevenir)}>
          Prévenir le client sur WhatsApp que c'est prêt
        </Coche>
      )}
      <Bouton variante="vert" disabled={!verifie || emplacement.trim().length < 1} onClick={valider}>
        ✅ Marquer prêt
      </Bouton>
    </Feuille>
  );
}
