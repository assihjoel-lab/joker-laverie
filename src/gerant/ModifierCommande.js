// Modifier une commande (réservé au gérant) : client, articles, livraison, remise.
// Les paiements déjà reçus sont gardés ; le reste à payer est recalculé.
import { useState } from "react";
import { useEspace, Bouton, Carte, Champ, Compteur, Feuille, Ligne, Puce, Section, BoutonDeroulant } from "../employe/ui";
import { rangerTarifs } from "../metier/demandes";
import { commandeModifiee } from "../metier/gestion";
import { lignesDe, montantLigne, estAuKilo } from "../metier/calculs";
import { dejaPaye } from "../metier/paiements";
import { LIVRAISONS, FRAIS_LIVRAISON_DEFAUT } from "../metier/constantes";
import { ouvrirWhatsApp, messageModification } from "../metier/messages";
import { francs, fmt, telValide } from "../metier/format";

export default function ModifierCommande({ c, onFermer }) {
  const { tarifs, actions } = useEspace();
  const [client, setClient] = useState(c.client || "");
  const [tel, setTel] = useState(c.tel || "");
  // Une note en nombre est l'avis laissé par le client (1 à 5) : on n'y touche pas.
  const avisClient = typeof c.note === "number";
  const [note, setNote] = useState(avisClient ? undefined : c.note || "");
  const [lignes, setLignes] = useState(() =>
    lignesDe(c).map((l) => ({ ...l, type: l.type || "kg", poids: String(l.poids ?? ""), qte: String(l.qte ?? 1), prix: String(l.prix ?? 0) }))
  );
  const [livraison, setLivraison] = useState(c.livraison || null);
  const [adresse, setAdresse] = useState(c.adresse || "");
  const [frais, setFrais] = useState(String(c.livraison ? c.livraisonFrais ?? c.fraisLiv ?? FRAIS_LIVRAISON_DEFAUT : FRAIS_LIVRAISON_DEFAUT));
  const [remisePct, setRemisePct] = useState(String(c.remise || 0));
  const [fini, setFini] = useState(null);
  const [voirPressing, setVoirPressing] = useState(false);

  // Services au kilo (et Service Xpress) en tuiles ; articles à la pièce dans la liste « Pressing ».
  const { pressing } = rangerTarifs(tarifs);
  const principaux = (tarifs || []).filter((t) => !pressing.includes(t));
  const pressingOuvert = voirPressing || principaux.length === 0;

  const champs = { client, tel, note, lignes, livraison, adresse, frais, remisePct };
  const apercu = commandeModifiee(c, champs, "").commande;
  const paye = dejaPaye(c);

  const lignesOk = lignes.length > 0 && lignes.every((l) => (estAuKilo(l) ? parseFloat(l.poids) > 0 : parseInt(l.qte, 10) >= 1) && Number(l.prix) >= 0);
  const ok = client.trim().length >= 2 && lignesOk && (!livraison || adresse.trim().length >= 3);

  function majLigne(i, champ, v) {
    setLignes((ls) => ls.map((l, k) => (k === i ? { ...l, [champ]: v } : l)));
  }

  function ajouter(t) {
    setLignes((ls) => [...ls, { tarifId: t.id, label: t.label, prix: String(t.prix), type: t.type || "kg", poids: "", qte: "1", remarques: [], note: "" }]);
  }
  function tuile(t) {
    return (
      <button type="button" key={t.id} className="ej-tuile" onClick={() => ajouter(t)}>
        <b>{t.label}</b>
        <span>
          {fmt(t.prix)} F / {(t.type || "kg") === "kg" ? "kg" : "pièce"}
        </span>
      </button>
    );
  }

  if (fini) {
    return (
      <Feuille titre="Commande modifiée" onFermer={onFermer}>
        <Carte className="ok">
          <p className="ej-gras">✅ {fini.id} est à jour.</p>
          <Ligne g="Nouveau total" d={francs(fini.total)} className="total" />
        </Carte>
        <div className="ej-pile">
          {telValide(fini.tel) && (
            <Bouton variante="wa" onClick={() => ouvrirWhatsApp(fini.tel, messageModification(fini, actions.lienPour(fini)))}>
              💬 Prévenir le client sur WhatsApp
            </Bouton>
          )}
          <Bouton variante="secondaire" onClick={onFermer}>
            Terminé
          </Bouton>
        </div>
      </Feuille>
    );
  }

  return (
    <Feuille titre={`Modifier ${c.id}`} onFermer={onFermer}>
      <Section titre="Client">
        <Champ label="Nom *" value={client} onChange={(e) => setClient(e.target.value)} />
        <Champ label="Téléphone" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} />
      </Section>

      <Section titre="Articles">
        {lignes.map((l, i) => (
          <Carte key={i}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <p className="ej-gras">{l.label}</p>
              <button type="button" className="ej-mini" onClick={() => setLignes((ls) => ls.filter((_, k) => k !== i))}>
                ✕ Retirer
              </button>
            </div>
            <label className="ej-petit ej-gras">{estAuKilo(l) ? "Poids (kg)" : "Quantité"}</label>
            {estAuKilo(l) ? (
              <Compteur decimal pas={0.5} min={0} label={"Poids " + l.label} valeur={l.poids} onChange={(v) => majLigne(i, "poids", v)} />
            ) : (
              <Compteur pas={1} min={1} label={"Quantité " + l.label} valeur={l.qte} onChange={(v) => majLigne(i, "qte", v)} />
            )}
            <div className="ej-champ" style={{ margin: "10px 0 0" }}>
              <label htmlFor={"prix" + i} className="ej-petit">
                Prix ({estAuKilo(l) ? "F par kilo" : "F par pièce"})
              </label>
              <input id={"prix" + i} inputMode="numeric" value={l.prix} onChange={(e) => majLigne(i, "prix", e.target.value.replace(/\D/g, ""))} />
            </div>
            <p className="ej-doux ej-petit" style={{ marginTop: 6 }}>
              = <b>{francs(montantLigne({ ...l, prix: Number(l.prix) || 0 }))}</b>
            </p>
          </Carte>
        ))}
        <p className="ej-gras ej-petit" style={{ margin: "4px 0 8px" }}>
          Ajouter un service :
        </p>
        {principaux.length > 0 && <div className="ej-tuiles">{principaux.map(tuile)}</div>}
        {pressing.length > 0 && (
          <>
            <BoutonDeroulant ouvert={pressingOuvert} onClick={() => setVoirPressing(!pressingOuvert)}>
              👔 Pressing
            </BoutonDeroulant>
            {pressingOuvert && <div className="ej-tuiles">{pressing.map(tuile)}</div>}
          </>
        )}
      </Section>

      <Section titre="Livraison">
        <div className="ej-pile" style={{ marginBottom: 12 }}>
          {LIVRAISONS.map((x) => (
            <Puce key={String(x.id)} on={livraison === x.id} onClick={() => setLivraison(x.id)}>
              {x.id ? "🛵 " : "🏠 "}
              {x.label}
            </Puce>
          ))}
        </div>
        {livraison && (
          <>
            <Champ label="Adresse / repère *" multiligne value={adresse} onChange={(e) => setAdresse(e.target.value)} />
            <div className="ej-champ">
              <label>Frais de livraison (F)</label>
              <Compteur pas={100} min={0} label="Frais de livraison" valeur={frais} onChange={setFrais} />
            </div>
          </>
        )}
      </Section>

      <Section titre={avisClient ? "Remise" : "Remise et note"}>
        <div className="ej-champ">
          <label>Remise (%)</label>
          <Compteur pas={5} min={0} label="Remise en pourcentage" valeur={remisePct} onChange={(v) => setRemisePct(String(Math.min(100, parseInt(v, 10) || 0)))} />
        </div>
        {!avisClient && <Champ label="Note pour l'atelier" multiligne value={note} onChange={(e) => setNote(e.target.value)} />}
      </Section>

      <Carte className="attention">
        <Ligne g="Ancien total" d={francs(c.total)} />
        <Ligne g="Nouveau total" d={francs(apercu.total)} className="total" />
        {paye > 0 && <Ligne g="Déjà payé (gardé)" d={francs(paye)} />}
        {paye > 0 && <Ligne g={paye > apercu.total ? "Trop payé, à rendre" : "Reste à payer"} d={francs(Math.abs(apercu.total - paye))} />}
      </Carte>

      <Bouton
        disabled={!ok}
        onClick={() => {
          setFini(actions.modifierCommande(c, champs));
        }}
      >
        💾 Enregistrer les changements
      </Bouton>
      {!ok && (
        <p className="ej-doux ej-petit" style={{ marginTop: 8, textAlign: "center" }}>
          {client.trim().length < 2 ? "Indique le nom du client." : !lignesOk ? "Chaque article doit avoir un poids ou une quantité." : "Indique l'adresse de livraison."}
        </p>
      )}
    </Feuille>
  );
}
