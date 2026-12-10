// Ticket : numéro unique et impression (58 mm ou 80 mm).
import { BOUTIQUE, labelMode, labelRemarque } from "./constantes";
import { fmt, quand } from "./format";
import { lignesDe, montantLigne, estAuKilo } from "./calculs";
import { dejaPaye, resteAPayer } from "./paiements";
import { compteurSuivant } from "../data/backend";
import { svgQR } from "./qr";

const pad = (n) => "JK-" + String(n).padStart(3, "0");

// Numéro de ticket unique : compteur central (transaction), pour que deux
// téléphones ne donnent jamais le même numéro. Hors connexion : numéro local
// suivi d'une lettre au hasard (même règle que l'ancien écran).
export async function prochainNumeroTicket(commandes = []) {
  const nums = (commandes || [])
    .map((c) => parseInt(String(c.id || "").replace("JK-", ""), 10))
    .filter((n) => !isNaN(n));
  const maxLocal = nums.length > 0 ? Math.max(...nums) : 0;
  try {
    const n = await Promise.race([
      compteurSuivant(maxLocal),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000)),
    ]);
    return pad(n);
  } catch (e) {
    let id;
    let essais = 0;
    do {
      id = pad(maxLocal + 1) + String.fromCharCode(65 + Math.floor(Math.random() * 26));
      essais++;
    } while ((commandes || []).some((c) => c.id === id) && essais < 30);
    return id;
  }
}

function echapper(s) {
  return String(s ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
}

const CSS = {
  "58mm":
    "*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Courier New',monospace;color:#111;width:58mm;padding:2mm 3mm;font-size:10px}.c{text-align:center}.t{font-size:13px;font-weight:900;letter-spacing:2px;margin:3px 0}.s{font-size:7px;color:#555}.sep{border:none;border-top:1px dashed #999;margin:4px 0}.r{display:flex;justify-content:space-between;gap:4px;padding:2px 0;font-size:9px}.r span:last-child{font-weight:700;text-align:right}.rq{font-size:8px;color:#b00020}.big{font-size:16px;font-weight:900;letter-spacing:1px}.f{font-size:8px;color:#666;margin-top:4px;text-align:center;line-height:1.5}",
  "80mm":
    "*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;color:#111;width:80mm;margin:0 auto;padding:6mm}.c{text-align:center}.t{font-size:18px;font-weight:900;letter-spacing:3px;margin:4px 0}.s{font-size:9px;color:#666}.sep{border:none;border-top:1px dashed #bbb;margin:8px 0}.r{display:flex;justify-content:space-between;gap:6px;padding:3px 0;font-size:11px;border-bottom:1px solid #f0f0f0}.r span:last-child{font-weight:700;text-align:right}.rq{font-size:10px;color:#b00020}.big{font-size:22px;font-weight:900;letter-spacing:2px;color:#1A3EBD}.f{font-size:9px;color:#888;margin-top:8px;text-align:center;line-height:1.6}",
};

// lien = lien personnel du client (voir suivi.js). Sans lien, le QR mène à l'appli client.
export function htmlTicket(c, format = "58mm", lien = null) {
  const lignes = lignesDe(c);
  const cible = lien || BOUTIQUE.appClient;
  const qr = format === "58mm" ? 90 : 110;
  const qrSvg = svgQR(cible, { taille: qr, couleur: format === "58mm" ? "#000" : "#1A3EBD" });
  const logo = format === "58mm" ? "" : `<img src="${window.location.origin}/icon-192.png" width="48" height="48" style="border-radius:50%"/>`;
  const r = (k, v, cls = "r") => `<div class="${cls}"><span>${echapper(k)}</span><span>${echapper(v)}</span></div>`;
  const reste = resteAPayer(c);
  const articles = lignes
    .map((l) => {
      const q = estAuKilo(l) ? `${l.poids || "?"} kg` : `${l.qte} pc`;
      const rq = (l.remarques || []).map(labelRemarque).concat(l.note ? [l.note] : []);
      return r(`${l.label} (${q})`, fmt(montantLigne(l)) + " F") + (rq.length ? `<div class="rq">⚠ ${echapper(rq.join(", "))}</div>` : "");
    })
    .join("");
  const frais = c.livraison ? c.livraisonFrais || c.fraisLiv || 0 : 0;
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/><title>Ticket ${echapper(c.id)}</title><style>${CSS[format]}</style></head><body>
<div class="c">${logo}<div class="t">JOKER LAVERIE</div><div class="s">${echapper(BOUTIQUE.adresse)}</div></div><hr class="sep"/>
<div class="c big">${echapper(c.id)}</div><hr class="sep"/>
${r("Date", c.date)}${r("Client", c.client)}${c.tel ? r("Tél", c.tel) : ""}${c.codeClient ? r("Parrainage", c.codeClient) : ""}
${c.nbPieces ? r("Pièces", c.nbPieces) : ""}<hr class="sep"/>
${articles}
${frais ? r("Livraison", "+" + fmt(frais) + " F") : ""}
${c.remise ? r(`Remise (${c.remise}%)`, "incluse") : ""}
<hr class="sep"/>${r("TOTAL", fmt(c.total) + " FCFA")}
${dejaPaye(c) > 0 ? r("Déjà payé", fmt(dejaPaye(c)) + " F") : ""}
${r(reste > 0 ? "Reste à payer" : "Paiement", reste > 0 ? fmt(reste) + " F" : "Payé (" + labelMode(c.paiement) + ")")}
${c.heureRetrait ? r("Prêt", quand(c.heureRetrait, new Date(c.createdAt || Date.now()))) : ""}
${typeof c.note === "string" && c.note ? `<div class="rq">📝 ${echapper(c.note)}</div>` : ""}
<hr class="sep"/><div class="c"><div style="width:${qr}px;margin:0 auto 3px">${qrSvg}</div><div class="s">${lien ? "Scannez pour suivre votre linge et vos points<br/>Lien personnel : ne le partagez pas" : "Scannez pour nos services"}</div></div>
<hr class="sep"/><div class="f">Merci de votre confiance !<br/>Présentez ce ticket pour récupérer votre linge.</div>
</body></html>`;
}

export function imprimerTicket(c, format = "58mm", lien = null) {
  const html = htmlTicket(c, format, lien);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (!ios) {
    const w = window.open("", "_blank", format === "58mm" ? "width=260,height=640" : "width=440,height=720");
    if (w) {
      w.document.write(html);
      w.document.close();
      w.onload = () => {
        w.focus();
        w.print();
      };
      return;
    }
  }
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  if (ios) {
    window.location.href = a.href;
  } else {
    a.download = `ticket-${c.id}.html`;
    a.click();
  }
}
