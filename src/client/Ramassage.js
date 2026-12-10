// « Faire ramasser mon linge » : le client choisit ses services, donne son adresse,
// et envoie une demande. La boutique l'appelle, puis crée la commande après la pesée.
import { useState } from "react";
import { Bouton, Carte, Feuille, Champ, Ligne, Compteur, Puce, Coche } from "../employe/ui";
import { SOURCES_CLIENT, FRAIS_LIVRAISON_DEFAUT } from "../metier/constantes";
import { francs } from "../metier/format";
import { montantLigne } from "../metier/calculs";
import { demandeRamassage, manqueDemande, panierPropre, panierDemande, rangerTarifs } from "../metier/demandes";
import { useClient, ecrireBoutique, BoutonDeroulant } from "./commun";
import { mesInfos, garderMesInfos, envoyer, messageErreur } from "./donnees";

// Bouton « Envoyer ma position » : met un lien Google Maps dans l'adresse.
export function BoutonPosition({ onPosition }) {
  const [etat, setEtat] = useState("");
  function localiser() {
    if (!navigator.geolocation) {
      setEtat("Votre téléphone ne donne pas sa position : écrivez l'adresse.");
      return;
    }
    setEtat("Recherche de votre position…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const lat = p.coords.latitude.toFixed(5);
        const lng = p.coords.longitude.toFixed(5);
        onPosition(`https://maps.google.com/?q=${lat},${lng} (±${Math.round(p.coords.accuracy)}m)`);
        setEtat("✓ Position ajoutée. Vous pouvez ajouter un repère à la suite.");
      },
      () => setEtat("Position refusée ou introuvable : écrivez l'adresse."),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }
  return (
    <>
      <Bouton variante="secondaire" petit onClick={localiser}>
        📍 Envoyer ma position
      </Bouton>
      {etat && <p className="ej-petit ej-doux" style={{ marginTop: 6 }}>{etat}</p>}
    </>
  );
}

export default function Ramassage({ onFermer }) {
  const { fiche, tarifs, notifier } = useClient();
  const infos = mesInfos();
  const [quantites, setQuantites] = useState({});
  const [avecExpress, setAvecExpress] = useState(false);
  const [voirPressing, setVoirPressing] = useState(false);
  const [nom, setNom] = useState(infos.nom || "");
  const [tel, setTel] = useState(infos.tel || "");
  const [adresse, setAdresse] = useState(infos.adresse || "");
  const [codeParrain, setCodeParrain] = useState("");
  const [source, setSource] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoyee, setEnvoyee] = useState(null);
  // Un client avec son lien est déjà connu : pas de parrain ni de « comment nous avez-vous connus ».
  const nouveau = !fiche;

  const { lavage, express, pressing } = rangerTarifs(tarifs);
  const choix = panierDemande(quantites, tarifs, avecExpress);
  const panier = panierPropre(choix, tarifs);
  const kilosLavage = lavage.reduce((s, t) => s + (parseFloat(quantites[t.id]) || 0), 0);
  const pressingChoisi = pressing.some((t) => parseFloat(quantites[t.id]) > 0);
  // La liste « Pressing » reste ouverte si des articles y sont choisis, ou s'il n'y a pas de lavage au kilo.
  const pressingOuvert = voirPressing || pressingChoisi || lavage.length === 0;
  const sousTotal = panier.reduce((s, l) => s + montantLigne(l), 0);

  async function valider() {
    const d = demandeRamassage({ nom, tel, adresse, panier: choix, codeParrain: nouveau ? codeParrain : "", codeClient: fiche?.codeParrainage || "", source: nouveau ? source : "" }, tarifs);
    const manque = manqueDemande(d);
    if (manque) {
      setErreur(manque);
      return;
    }
    setErreur("");
    setEnvoi(true);
    garderMesInfos({ nom, tel, adresse });
    try {
      await envoyer("demandes", null, d);
      setEnvoyee(d);
      notifier("✅ Demande envoyée");
    } catch (e) {
      if (e?.code === "lent") setEnvoyee(d);
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  }

  if (envoyee) {
    return (
      <Feuille titre="Demande envoyée" onFermer={onFermer}>
        <Carte className="ok">
          <p className="ej-gras" style={{ fontSize: 18 }}>✅ C'est noté, {envoyee.nom.split(" ")[0]} !</p>
          <p style={{ marginTop: 6 }}>
            Votre demande <b>{envoyee.numero}</b> est arrivée à la boutique. Nous vous appelons au {envoyee.tel} pour fixer l'heure du ramassage.
          </p>
        </Carte>
        {erreur && <p className="ej-petit ej-orange" style={{ marginBottom: 10 }}>{erreur}</p>}
        <div className="ej-pile">
          <Bouton
            variante="wa"
            onClick={() =>
              ecrireBoutique(
                `Bonjour JOKER 👋 Je viens de demander un ramassage (${envoyee.numero}).\n${envoyee.panier.map((l) => `• ${l.label}`).join("\n")}\n📍 ${envoyee.adresse}`
              )
            }
          >
            💬 Vous prévenir aussi sur WhatsApp
          </Bouton>
          <Bouton variante="secondaire" onClick={onFermer}>
            Fermer
          </Bouton>
        </div>
      </Feuille>
    );
  }

  function carteService(t) {
    const kg = (t.type || "kg") === "kg";
    const v = quantites[t.id] || "0";
    return (
      <Carte key={t.id} className={parseFloat(v) > 0 ? "jc-choisi" : ""}>
        <div className="jc-entre" style={{ marginBottom: 8 }}>
          <p className="ej-gras">{t.label}</p>
          <span className="ej-petit ej-gras" style={{ whiteSpace: "nowrap" }}>
            {francs(t.prix)} {kg ? "/ kg" : "/ pièce"}
          </span>
        </div>
        <Compteur
          label={kg ? `kilos de ${t.label}` : `pièces de ${t.label}`}
          decimal={kg}
          pas={1}
          valeur={v}
          onChange={(x) => setQuantites((q) => ({ ...q, [t.id]: x }))}
        />
        <p className="ej-petit ej-doux" style={{ marginTop: 4 }}>{kg ? "kilos (environ)" : "pièces"}</p>
      </Carte>
    );
  }

  return (
    <Feuille titre="Faire ramasser mon linge" onFermer={onFermer}>
      <p className="ej-gras" style={{ marginBottom: 8 }}>1. Vos services</p>
      <p className="ej-petit ej-doux" style={{ marginBottom: 10 }}>
        Une estimation suffit : nous pesons le linge à la boutique.
      </p>
      {lavage.map(carteService)}

      {express && (
        <Carte className={avecExpress && kilosLavage > 0 ? "jc-choisi" : ""}>
          <Coche on={avecExpress && kilosLavage > 0} disabled={kilosLavage <= 0} onClick={() => setAvecExpress(!avecExpress)}>
            ⚡ Express : linge prêt plus vite (+{francs(express.prix)} / kg)
          </Coche>
          {kilosLavage <= 0 && <p className="ej-petit ej-doux" style={{ marginTop: 4 }}>En plus d'un lavage au kilo.</p>}
        </Carte>
      )}

      {pressing.length > 0 && (
        <>
          <BoutonDeroulant ouvert={pressingOuvert} onClick={() => setVoirPressing(!pressingOuvert)}>
            👔 Pressing
          </BoutonDeroulant>
          {pressingOuvert && pressing.map(carteService)}
        </>
      )}

      <p className="ej-gras" style={{ margin: "16px 0 8px" }}>2. Vos coordonnées</p>
      <Champ label="Votre nom" value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" />
      <Champ label="Votre téléphone" type="tel" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="90 00 00 00" autoComplete="tel" />
      <Champ label="Adresse du ramassage" multiligne rows={3} value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="Quartier, rue, repère (église, pharmacie…)" />
      <BoutonPosition onPosition={setAdresse} />

      {nouveau && (
        <>
          <p className="ej-gras" style={{ margin: "16px 0 8px" }}>3. Première fois chez nous ?</p>
          <Champ label="Code de parrainage (facultatif)" value={codeParrain} onChange={(e) => setCodeParrain(e.target.value.toUpperCase())} placeholder="CLI-…" aide="Donné par un proche : −10 % sur votre premier dépôt." />
          <p className="ej-petit ej-gras" style={{ margin: "6px 0" }}>Comment nous avez-vous connus ?</p>
          <div className="ej-puces">
            {SOURCES_CLIENT.map((s) => (
              <Puce key={s.id} on={source === s.id} onClick={() => setSource(source === s.id ? "" : s.id)}>
                {s.icone} {s.label}
              </Puce>
            ))}
          </div>
        </>
      )}

      <Carte style={{ marginTop: 16 }}>
        <Ligne g="Services (estimation)" d={francs(sousTotal)} />
        <Ligne g="Ramassage et livraison" d={francs(FRAIS_LIVRAISON_DEFAUT)} />
        <Ligne g="Total estimé" d={francs(sousTotal + FRAIS_LIVRAISON_DEFAUT)} className="total" />
        <p className="ej-petit ej-doux">Le prix exact est calculé après la pesée. Vous payez au retour du linge, ou par Flooz / T-Money.</p>
      </Carte>

      {erreur && (
        <p className="ej-rouge ej-petit ej-gras" style={{ margin: "10px 0" }}>
          {erreur}
        </p>
      )}
      <Bouton onClick={valider} disabled={envoi} style={{ marginTop: 6 }}>
        {envoi ? "Envoi…" : "Envoyer ma demande"}
      </Bouton>
    </Feuille>
  );
}
