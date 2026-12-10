// Avis clients (gérant) : les notes et commentaires laissés dans l'appli client.
import { useMemo, useState } from "react";
import { useEspace, Bouton, Carte, Puce, Titre, Vide } from "../employe/ui";
import { avisClients, resumeAvis } from "../metier/clientele";
import { ouvrirWhatsApp } from "../metier/messages";
import { telValide } from "../metier/format";

const etoiles = (n) => "★".repeat(n) + "☆".repeat(5 - n);

export default function Avis({ onRetour }) {
  const { commandes, ouvrirFiche } = useEspace();
  const [filtre, setFiltre] = useState("tous");
  const avis = useMemo(() => avisClients(commandes), [commandes]);
  const r = resumeAvis(avis);
  const liste = filtre === "faibles" ? avis.filter((a) => a.note <= 3) : filtre === "commentaires" ? avis.filter((a) => a.commentaire) : avis;
  const nbFaibles = avis.filter((a) => a.note <= 3).length;

  return (
    <>
      <Titre onRetour={onRetour}>Avis clients</Titre>
      <div className="ej-page" style={{ paddingTop: 8 }}>
        {avis.length === 0 ? (
          <Vide icone="⭐">Aucun avis pour le moment. Les clients notent leur commande dans l'appli client, après la remise.</Vide>
        ) : (
          <>
            <Carte>
              <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                <div style={{ textAlign: "center", minWidth: 90 }}>
                  <p style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>{String(r.moyenne).replace(".", ",")}</p>
                  <p className="ej-avis-etoiles" aria-label={`${r.moyenne} sur 5`}>
                    {etoiles(Math.round(r.moyenne))}
                  </p>
                  <p className="ej-petit ej-doux">{r.n} avis</p>
                </div>
                <div style={{ flex: 1 }}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <div key={n} className="ej-avis-barre">
                      <span>{n} ★</span>
                      <div className="ej-jauge" style={{ margin: 0, flex: 1 }}>
                        <span style={{ width: `${r.n ? Math.round((r.parNote[n] / r.n) * 100) : 0}%`, background: n <= 2 ? "var(--rouge)" : n === 3 ? "var(--orange)" : "var(--vert)" }} />
                      </div>
                      <span className="ej-petit ej-doux" style={{ minWidth: 22, textAlign: "right" }}>
                        {r.parNote[n]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Carte>

            <div className="ej-puces" style={{ margin: "12px 0" }}>
              <Puce on={filtre === "tous"} onClick={() => setFiltre("tous")}>
                Tous ({avis.length})
              </Puce>
              <Puce on={filtre === "faibles"} alerte={nbFaibles > 0} onClick={() => setFiltre("faibles")}>
                ⚠️ 3 étoiles ou moins ({nbFaibles})
              </Puce>
              <Puce on={filtre === "commentaires"} onClick={() => setFiltre("commentaires")}>
                💬 Avec un commentaire
              </Puce>
            </div>

            {liste.length === 0 && <Vide icone="🎉">Aucun avis dans cette liste.</Vide>}
            {liste.map((a) => (
              <Carte key={a.id} className={a.note <= 2 ? "alerte" : a.note === 3 ? "attention" : ""}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <button type="button" className="ej-lien-ligne" style={{ flex: 1, minWidth: 0 }} onClick={() => ouvrirFiche(a.id)}>
                    <p className="ej-gras">{a.client}</p>
                    <p className="ej-petit ej-doux">
                      {a.id} · {a.date}
                    </p>
                  </button>
                  <p className="ej-avis-etoiles" aria-label={`${a.note} sur 5`} style={{ whiteSpace: "nowrap" }}>
                    {etoiles(a.note)}
                  </p>
                </div>
                {a.commentaire && <p style={{ marginTop: 8, fontStyle: "italic" }}>« {a.commentaire} »</p>}
                {a.note <= 3 && telValide(a.tel) && (
                  <div style={{ marginTop: 10 }}>
                    <Bouton variante="wa" petit onClick={() => ouvrirWhatsApp(a.tel, `Bonjour ${a.client}, merci pour votre avis sur votre commande ${a.id}. Nous sommes désolés que tout ne vous ait pas plu. `)}>
                      💬 Lui répondre
                    </Bouton>
                  </div>
                )}
              </Carte>
            ))}
          </>
        )}
      </div>
    </>
  );
}
