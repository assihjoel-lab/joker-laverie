// QR code fabriqué dans l'appli, sans service extérieur : le lien secret du client
// ne quitte jamais le téléphone de la boutique (et le ticket s'imprime même sans internet).
import qrcode from "qrcode-generator";

// Image SVG (texte) du QR code, carrée, à la taille demandée en pixels.
export function svgQR(texte, { taille = 140, couleur = "#1A3EBD", marge = 2 } = {}) {
  const qr = qrcode(0, "M");
  qr.addData(String(texte));
  qr.make();
  const n = qr.getModuleCount();
  const cote = n + marge * 2;
  let chemin = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.isDark(y, x)) chemin += `M${x + marge} ${y + marge}h1v1h-1z`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 ${cote} ${cote}" shape-rendering="crispEdges">` +
    `<rect width="${cote}" height="${cote}" fill="#fff"/><path d="${chemin}" fill="${couleur}"/></svg>`
  );
}

// Même image, utilisable dans <img src=…>.
export function imageQR(texte, options) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgQR(texte, options));
}
