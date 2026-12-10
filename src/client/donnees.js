// Données de l'appli client. Elle ne lit que :
//   - sa fiche de suivi (suivi/{jeton}), grâce au lien personnel ;
//   - les infos publiques : prix, cadeaux, boutique ouverte, promotions, friperie.
// Elle n'écrit que des demandes (ramassage, livraison) et des avis.
import { useEffect, useState } from "react";
import { ecouterDoc, ecouterCollection, creerDoc } from "../data/backend";
import { estJeton } from "../metier/suivi";

const CLE_LIEN = "joker-mon-lien";
const CLE_INFOS = "joker-mes-infos";
const CLE_ENVOIS = "joker-mes-envois";

function lire(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v ? JSON.parse(v) : defaut;
  } catch (e) {
    return defaut;
  }
}
function ecrire(cle, v) {
  try {
    if (v === null) localStorage.removeItem(cle);
    else localStorage.setItem(cle, JSON.stringify(v));
  } catch (e) {
    // stockage bloqué : l'appli marche quand même, sans mémoire
  }
}

// ── Lien personnel ──
export function jetonDeAdresse() {
  const m = window.location.pathname.match(/^\/c\/([A-Za-z0-9]+)\/?$/);
  return m && estJeton(m[1]) ? m[1] : null;
}
export function lienGarde() {
  const j = lire(CLE_LIEN, null);
  return estJeton(j) ? j : null;
}
export function garderLien(jeton) {
  ecrire(CLE_LIEN, jeton);
}
// Ancien QR code ou ancien lien de joker-client (?code=… ou ?ticket=…).
export function ancienLien() {
  const q = new URLSearchParams(window.location.search);
  return q.has("code") || q.has("ticket");
}

// ── Ce que le client a déjà tapé (nom, téléphone, adresse), gardé sur son téléphone ──
export function mesInfos() {
  return lire(CLE_INFOS, { nom: "", tel: "", adresse: "" });
}
export function garderMesInfos(infos) {
  ecrire(CLE_INFOS, { nom: infos.nom || "", tel: infos.tel || "", adresse: infos.adresse || "" });
}

// ── Demandes et avis déjà envoyés depuis ce téléphone (pour ne pas les renvoyer) ──
export function mesEnvois() {
  return lire(CLE_ENVOIS, { livraisons: {}, avis: {} });
}
export function noterEnvoi(type, commandeId) {
  const e = mesEnvois();
  e[type] = { ...(e[type] || {}), [commandeId]: Date.now() };
  ecrire(CLE_ENVOIS, e);
}

// Envoi d'une demande ou d'un avis. Réseau lent : Firestore l'enverra dès que possible.
export async function envoyer(col, id, data) {
  const lent = new Promise((_, rej) =>
    setTimeout(() => {
      const err = new Error("Réseau lent");
      err.code = "lent";
      rej(err);
    }, 12000)
  );
  return Promise.race([creerDoc(col, id, data), lent]);
}

export function messageErreur(e) {
  if (e?.code === "lent") return "Réseau lent : votre envoi partira dès que la connexion revient. Pour être sûr, écrivez-nous aussi sur WhatsApp.";
  if (e?.code === "permission-denied") return "L'envoi a été refusé. Écrivez-nous sur WhatsApp, nous nous en occupons.";
  return "L'envoi n'a pas marché. Vérifiez votre connexion, ou écrivez-nous sur WhatsApp.";
}

// ── Lecture en direct ──
// Fiche de suivi : undefined = en cours de chargement, null = introuvable, "erreur" = lecture impossible.
export function useSuivi(jeton) {
  const [suivi, setSuivi] = useState(undefined);
  useEffect(() => {
    if (!jeton) {
      setSuivi(null);
      return undefined;
    }
    setSuivi(undefined);
    return ecouterDoc(
      "suivi",
      jeton,
      (d) => setSuivi(d || null),
      (err) => {
        console.warn("suivi", err?.code || err);
        setSuivi("erreur");
      }
    );
  }, [jeton]);
  return suivi;
}

// Réglage public stocké sous la forme { value: … } (config/tarifs, rewards, statut).
export function useReglage(id, defaut) {
  const [val, setVal] = useState(defaut);
  useEffect(
    () =>
      ecouterDoc(
        "config",
        id,
        (d) => setVal(d && d.value !== undefined ? d.value : defaut),
        (err) => console.warn(id, err?.code || err)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id]
  );
  return val;
}

export function useListePublique(col) {
  const [liste, setListe] = useState([]);
  useEffect(
    () =>
      ecouterCollection(
        col,
        (d) => setListe(d || []),
        (err) => console.warn(col, err?.code || err)
      ),
    [col]
  );
  return liste;
}
