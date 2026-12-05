// Formats et dates partagés par toute l'application.

export function fmt(n) {
  return Number(n || 0).toLocaleString("fr-FR");
}

export function francs(n) {
  return fmt(n) + " F"; // espace insécable : « F » ne passe jamais seul à la ligne
}

// Date courte utilisée depuis le début dans les commandes : "4 déc."
export function dateCourte(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return dt.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

// Jour au format "AAAA-MM-JJ" (heure locale).
export function jourISO(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const j = String(dt.getDate()).padStart(2, "0");
  return `${dt.getFullYear()}-${m}-${j}`;
}

// Convertit "AAAA-MM-JJ" en Date locale (minuit).
export function dateDeJourISO(iso) {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(a, m - 1, j);
}

export function heure(d) {
  if (d === undefined || d === null || d === "") return "";
  const dt = d instanceof Date ? d : new Date(d);
  if (isNaN(dt)) return "";
  return dt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export function dateLongue(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return dt.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

// "aujourd'hui 15:30", "demain 08:00", "lun. 7 déc. 08:00"
export function quand(d, maintenant = new Date()) {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  if (isNaN(dt)) return "";
  const j = jourISO(dt);
  if (j === jourISO(maintenant)) return "aujourd'hui " + heure(dt);
  const demain = new Date(maintenant);
  demain.setDate(demain.getDate() + 1);
  if (j === jourISO(demain)) return "demain " + heure(dt);
  const hier = new Date(maintenant);
  hier.setDate(hier.getDate() - 1);
  if (j === jourISO(hier)) return "hier " + heure(dt);
  return dt.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + " " + heure(dt);
}

// Nombre de jours pleins entre deux instants.
export function joursEntre(a, b) {
  return Math.floor((new Date(b) - new Date(a)) / 86400000);
}

// Ne garde que les chiffres d'un numéro de téléphone.
export function chiffres(tel) {
  return String(tel || "").replace(/\D/g, "");
}

// Numéro au format international pour WhatsApp (Togo : 228 + 8 chiffres).
export function telInternational(tel) {
  let n = chiffres(tel);
  if (n.startsWith("00")) n = n.slice(2);
  if (n.length === 8) n = "228" + n;
  return n;
}

export function telValide(tel) {
  const n = chiffres(tel);
  return n.length >= 8;
}
