// Guide de l'employé : tarifs du moment et façons de faire de la boutique.
// Le texte des consignes est un point de départ, à relire et adapter par le gérant.
import { useEspace, Feuille, Ligne, Carte } from "./ui";
import { francs } from "../metier/format";
import { BOUTIQUE } from "../metier/constantes";

export default function Guide({ onFermer }) {
  const { tarifs, paiementConfig } = useEspace();
  return (
    <Feuille titre="📖 Guide du comptoir" onFermer={onFermer}>
      <div className="ej-guide">
        <details open>
          <summary>💲 Tarifs du moment</summary>
          <Carte>
            {tarifs.map((t) => (
              <Ligne key={t.id} g={t.label} d={`${francs(t.prix)} / ${(t.type || "kg") === "kg" ? "kg" : "pièce"}`} />
            ))}
          </Carte>
          <p className="ej-doux ej-petit" style={{ marginBottom: 14 }}>
            Flooz : {paiementConfig?.flooz || "—"} · T-Money : {paiementConfig?.tmoney || "—"}
          </p>
        </details>

        <details>
          <summary>👋 Accueillir un client</summary>
          <ol>
            <li>Saluer le client, sourire, l'appeler par son nom s'il est déjà venu.</li>
            <li>Lui demander son numéro de téléphone : c'est comme ça qu'on le retrouve et qu'on le prévient.</li>
            <li>S'il dépose : bouton <b>Nouveau dépôt</b>. S'il récupère : bouton <b>Remettre au client</b>.</li>
            <li>Si tu ne sais pas répondre (prix spécial, réclamation) : note sa demande et appelle le gérant.</li>
          </ol>
        </details>

        <details>
          <summary>📥 Recevoir le linge (dépôt)</summary>
          <ol>
            <li>Vider et vérifier <b>toutes les poches</b> devant le client. Rendre ce qu'on trouve.</li>
            <li>Compter les pièces <b>devant le client</b> et noter le nombre exact.</li>
            <li>Regarder chaque vêtement : tache, trou, bouton manquant, couleur qui déteint, tissu fragile. Le noter dans l'appli et le <b>montrer au client</b>.</li>
            <li>Peser le linge au kilo sur la balance (sac vide retiré).</li>
            <li>Dire au client le prix total et l'heure à laquelle ce sera prêt.</li>
            <li>Écrire le numéro du ticket sur l'étiquette et l'accrocher au sac.</li>
            <li>Envoyer le ticket au client sur WhatsApp ou l'imprimer.</li>
          </ol>
        </details>

        <details>
          <summary>💧 Trier et laver</summary>
          <ul>
            <li>Toujours lire l'étiquette du vêtement. En cas de doute : lavage à froid ou à la main.</li>
            <li>Séparer : blancs, couleurs claires, couleurs foncées, délicats.</li>
            <li>Ce qui est marqué « déteint » : laver à part, à l'eau froide.</li>
            <li>Taches : traiter avant le lavage avec le détachant, sans frotter fort.</li>
            <li>Ne jamais mélanger le linge de deux tickets dans la même machine sans filet ou marque.</li>
            <li>Dans l'appli, passer la commande à l'étape suivante à chaque fois (Lavage, Séchage, Repassage).</li>
          </ul>
        </details>

        <details>
          <summary>♨️ Sécher, repasser, plier</summary>
          <ul>
            <li>Pas de sèche-linge pour les délicats, la laine et ce qui est marqué « délicat ».</li>
            <li>Repasser à la bonne température (voir l'étiquette), sur l'envers pour les foncés.</li>
            <li>Plier proprement, chemises sur cintre si possible.</li>
            <li>Recompter les pièces avant de fermer le sac.</li>
            <li>Marquer « Prêt » dans l'appli, noter où le sac est rangé et prévenir le client.</li>
          </ul>
        </details>

        <details>
          <summary>🤝 Remettre le linge</summary>
          <ol>
            <li>Demander le ticket (ou nom + téléphone) et retrouver la commande.</li>
            <li>Aller chercher le sac à l'emplacement indiqué.</li>
            <li>Recompter les pièces devant le client et lui rappeler ce qui était noté au dépôt (taches, trous…).</li>
            <li>Encaisser le reste à payer. Flooz / T-Money : attendre le message de confirmation sur le téléphone de la boutique.</li>
            <li>Si le client a assez de points, lui proposer son cadeau.</li>
            <li>Toucher « Linge remis » et le remercier.</li>
          </ol>
        </details>

        <details>
          <summary>🔒 Fin de journée</summary>
          <ol>
            <li>Ajouter les dépenses payées avec l'argent de la caisse (avec le reçu).</li>
            <li>Ouvrir <b>Caisse</b> → <b>Clôturer la journée</b>.</li>
            <li>Compter les espèces deux fois. Saisir le montant.</li>
            <li>Vérifier les Flooz et T-Money reçus sur le téléphone.</li>
            <li>S'il y a un écart, l'expliquer honnêtement : le gérant préfère une explication à un silence.</li>
          </ol>
        </details>

        <details>
          <summary>⚠️ Problèmes fréquents</summary>
          <ul>
            <li><b>Client mécontent :</b> écouter sans s'énerver, noter le problème dans la fiche, appeler le gérant.</li>
            <li><b>Vêtement abîmé ou perdu :</b> ne rien promettre, prévenir le gérant tout de suite.</li>
            <li><b>Le client ne peut pas payer :</b> ne pas rendre le linge sans l'accord du gérant ; si accord, l'écrire dans la remise.</li>
            <li><b>Plus d'internet :</b> l'appli continue de marcher, tout s'enregistre au retour du réseau. Ne pas fermer l'appli.</li>
          </ul>
        </details>

        <p className="ej-doux ej-petit" style={{ margin: "8px 0 16px", textAlign: "center" }}>
          {BOUTIQUE.nom} · {BOUTIQUE.adresse}
        </p>
      </div>
    </Feuille>
  );
}
