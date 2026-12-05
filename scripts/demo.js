// Lance l'application en MODE DÉMO : données d'exemple gardées dans le navigateur,
// aucune lecture ni écriture dans la vraie base Firebase.
// Usage : npm run demo   →   http://localhost:3001 (ou l'adresse réseau affichée, pour tester sur un téléphone)
process.env.REACT_APP_DEMO = "1";
process.env.PORT = process.env.PORT || "3001";
process.env.BROWSER = "none";
require("react-scripts/scripts/start");
