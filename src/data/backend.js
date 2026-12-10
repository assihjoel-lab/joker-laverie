// Porte d'entrée unique vers les données : la vraie base Firestore,
// ou la fausse base locale en mode démo. Le module Firebase n'est même pas
// chargé en démo.
/* eslint-disable global-require */
import { DEMO } from "./mode";

const impl = DEMO ? require("./demoBackend") : require("./firestoreBackend");

export const estDemo = DEMO;
export const ecouterCollection = impl.ecouterCollection;
export const ecouterDoc = impl.ecouterDoc;
export const ecrireDoc = impl.ecrireDoc;
export const supprimerDoc = impl.supprimerDoc;
export const creerDoc = impl.creerDoc;
export const compteurSuivant = impl.compteurSuivant;
export const reinitialiserDemo = impl.reinitialiserDemo;
