import { useState, useEffect } from "react";
import { ecouterCollection, ecouterDoc, ecrireDoc, supprimerDoc } from "./data/backend";
import { surChangementAuth } from "./data/auth";

// ── Compte connecté ──
// Les règles de la base donnent des droits différents selon le compte (gérant,
// comptoir, personne). Quand le compte change, chaque écoute est relancée : une
// écoute refusée avant la connexion ne repart jamais d'elle-même.
// undefined = pas encore connu, null = personne n'est connecté.
let uidCourant;
const abonnes = new Set();
surChangementAuth((u) => {
  uidCourant = u ? u.uid : null;
  abonnes.forEach((f) => f(uidCourant));
});

export function useUidCourant() {
  const [uid, setUid] = useState(uidCourant);
  useEffect(() => {
    abonnes.add(setUid);
    setUid(uidCourant);
    return () => abonnes.delete(setUid);
  }, []);
  return uid;
}

// Hook pour une collection (liste de documents), mise à jour en direct.
export function useFireCollection(colName, initVal = []) {
  const uid = useUidCourant();
  const [data, setData] = useState(initVal);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (uid === undefined) return undefined; // on attend de savoir qui est connecté
    setReady(false); // nouveau compte : on attend ses données
    const unsub = ecouterCollection(
      colName,
      (docs) => {
        setData(docs.length > 0 ? docs : initVal);
        setReady(true);
      },
      (err) => {
        // Accès refusé pour ce compte : on n'affiche rien plutôt que d'anciennes données.
        console.warn(colName, err?.code || err);
        setData(initVal);
        setReady(true);
      }
    );
    return () => unsub();
    // initVal est une valeur de départ, volontairement hors des dépendances.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colName, uid]);

  async function upsert(item) {
    const id = String(item.id || Date.now());
    await ecrireDoc(colName, id, { ...item, id }, true);
  }
  async function remove(id) {
    await supprimerDoc(colName, String(id));
  }

  return [data, upsert, remove, ready];
}

// Hook pour un document unique (réglage) stocké sous la forme { value: ... }.
export function useFireDoc(colName, docId, initVal) {
  const uid = useUidCourant();
  const [val, setVal] = useState(initVal);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (uid === undefined) return undefined;
    setReady(false);
    const unsub = ecouterDoc(
      colName,
      docId,
      (d) => {
        setVal(d ? d.value ?? initVal : initVal);
        setReady(true);
      },
      (err) => {
        console.warn(colName, docId, err?.code || err);
        setVal(initVal);
        setReady(true);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colName, docId, uid]);

  async function save(newVal) {
    setVal(newVal);
    await ecrireDoc(colName, docId, { value: newVal }, true);
  }

  return [val, save, ready];
}

// Rôle du compte connecté, lu dans roles/{uid} : "gerant", "comptoir", ou null (aucun droit).
// Les rôles se donnent à la main dans la console Firebase (voir SECURITE.md).
// actif = false : rien n'est lu (connexion par rôle pas encore activée).
export function useRole(actif = true) {
  const uid = useUidCourant();
  const [etat, setEtat] = useState({ uid: undefined, role: null });

  useEffect(() => {
    if (!actif || !uid) return undefined;
    const unsub = ecouterDoc(
      "roles",
      uid,
      (d) => setEtat({ uid, role: d && typeof d.role === "string" ? d.role : null }),
      (err) => {
        console.warn("roles", err?.code || err);
        setEtat({ uid, role: null });
      }
    );
    return () => unsub();
  }, [uid, actif]);

  // Tant que le rôle lu ne correspond pas au compte actuel, il n'est pas encore connu.
  const pret = !!uid && etat.uid === uid;
  return { uid, role: pret ? etat.role : null, pret };
}
