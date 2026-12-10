// Accès à la vraie base Firestore.
import { collection, doc, onSnapshot, setDoc, addDoc, deleteDoc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";

export function ecouterCollection(col, onData, onErr) {
  return onSnapshot(
    collection(db, col),
    (snap) => onData(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
    onErr
  );
}

export function ecouterDoc(col, id, onData, onErr) {
  return onSnapshot(doc(db, col, id), (snap) => onData(snap.exists() ? snap.data() : null), onErr);
}

export function ecrireDoc(col, id, data, merge = true) {
  return setDoc(doc(db, col, String(id)), data, { merge });
}

// Création seule (appli client) : "creeLe" = heure du serveur, exigée par les règles.
// Avec un id (avis = numéro de commande), un document qui existe déjà est refusé par les règles.
export async function creerDoc(col, id, data) {
  const d = { ...data, creeLe: serverTimestamp() };
  if (id) {
    await setDoc(doc(db, col, String(id)), d);
    return String(id);
  }
  const ref = await addDoc(collection(db, col), d);
  return ref.id;
}

export function supprimerDoc(col, id) {
  return deleteDoc(doc(db, col, String(id)));
}

// Compteur central des tickets (transaction : jamais deux fois le même numéro).
export function compteurSuivant(maxLocal) {
  const ref = doc(db, "config", "compteurTickets");
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? snap.data().n || 0 : 0;
    const next = Math.max(cur, maxLocal) + 1;
    tx.set(ref, { n: next });
    return next;
  });
}

export function reinitialiserDemo() {}
