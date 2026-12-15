export type Dictionary = Record<string, string>;

function normalizeQuotes(s: string): string {
  return s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
}

function lookup(dict: Dictionary, key: string): string | undefined {
  if (dict[key] !== undefined) return dict[key];
  const norm = normalizeQuotes(key);
  if (norm !== key && dict[norm] !== undefined) return dict[norm];
  return undefined;
}

function lookupCaseAware(dict: Dictionary, key: string): string | undefined {
  const direct = lookup(dict, key);
  if (direct !== undefined) return direct;
  // Try Title Case / capitalized form for ALL CAPS or lowercase badges/statuses
  if (key.length > 1 && key.length <= 40) {
    const cap = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
    const hit = lookup(dict, cap);
    if (hit !== undefined) {
      if (key === key.toUpperCase()) return hit.toUpperCase();
      if (key === key.toLowerCase()) return hit.toLowerCase();
      return hit;
    }
  }
  return undefined;
}

const PLURAL_NOUNS_FR: Record<string, [string, string]> = {
  patient: ["patient", "patients"],
  invoice: ["facture", "factures"],
  payment: ["paiement", "paiements"],
  unpaid: ["impayée", "impayées"],
  paid: ["payée", "payées"],
  item: ["article", "articles"],
  result: ["résultat", "résultats"],
  record: ["dossier", "dossiers"],
  order: ["commande", "commandes"],
  request: ["demande", "demandes"],
  test: ["examen", "examens"],
  prescription: ["ordonnance", "ordonnances"],
  drug: ["médicament", "médicaments"],
  product: ["produit", "produits"],
  bed: ["lit", "lits"],
  ward: ["service", "services"],
  room: ["salle", "salles"],
  visit: ["visite", "visites"],
  appointment: ["rendez-vous", "rendez-vous"],
  consultation: ["consultation", "consultations"],
  admission: ["admission", "admissions"],
  discharge: ["sortie", "sorties"],
  task: ["tâche", "tâches"],
  note: ["note", "notes"],
  alert: ["alerte", "alertes"],
  notification: ["notification", "notifications"],
  ticket: ["ticket", "tickets"],
  message: ["message", "messages"],
  member: ["membre", "membres"],
  staff: ["personnel", "personnels"],
  doctor: ["médecin", "médecins"],
  nurse: ["infirmier", "infirmiers"],
  department: ["service", "services"],
  facility: ["établissement", "établissements"],
  hospital: ["hôpital", "hôpitaux"],
  branch: ["succursale", "succursales"],
  tenant: ["locataire", "locataires"],
  store: ["boutique", "boutiques"],
  supplier: ["fournisseur", "fournisseurs"],
  rule: ["règle", "règles"],
  discount: ["remise", "remises"],
  file: ["fichier", "fichiers"],
  attachment: ["pièce jointe", "pièces jointes"],
  entry: ["entrée", "entrées"],
  log: ["journal", "journaux"],
  day: ["jour", "jours"],
  hour: ["heure", "heures"],
  hr: ["h", "h"],
  minute: ["minute", "minutes"],
  min: ["min", "min"],
  second: ["seconde", "secondes"],
  sec: ["s", "s"],
  week: ["semaine", "semaines"],
  month: ["mois", "mois"],
  year: ["an", "ans"],
  open: ["ouvert", "ouverts"],
  active: ["actif", "actifs"],
  pending: ["en attente", "en attente"],
  completed: ["terminé", "terminés"],
  unread: ["non lu", "non lus"],
  selected: ["sélectionné", "sélectionnés"],
  available: ["disponible", "disponibles"],
  occupied: ["occupé", "occupés"],
  total: ["au total", "au total"],
  found: ["trouvé", "trouvés"],
  "low stock": ["stock faible", "stock faible"],
  "out of stock": ["en rupture de stock", "en rupture de stock"],
  expiring: ["expirant bientôt", "expirant bientôt"],
};

function pluralFr(nStr: string, singularEn: string): string | null {
  const key = singularEn.toLowerCase().replace(/ies$/, "y").replace(/s$/, "");
  const pair = PLURAL_NOUNS_FR[singularEn.toLowerCase()] ?? PLURAL_NOUNS_FR[key];
  if (!pair) return null;
  const n = Number(nStr.replace(/,/g, ""));
  return n === 1 ? pair[0] : pair[1];
}

function translatePattern(dict: Dictionary, core: string): string | undefined {
  // 1. Trailing required asterisk: "Reason *" -> "Motif *"
  if (core.endsWith(" *")) {
    const base = lookup(dict, core.slice(0, -2));
    if (base) return `${base} *`;
  }

  // 2. Trailing colon: "Status:" -> "Statut :"
  if (core.endsWith(":") && core.length > 2) {
    const base = lookup(dict, core.slice(0, -1));
    if (base) return `${base} :`;
  }

  // 3. Trailing ellipsis: "Loading..." or "Loading…"
  const ellMatch = core.match(/^(.+?)(\.{3}|…)$/);
  if (ellMatch) {
    const base = lookup(dict, ellMatch[1].trim());
    if (base) return `${base}…`;
  }

  // 4. Parenthesized count badge: "All (12)", "Pending (3)", "Active (0)"
  const countBadge = core.match(/^(.+?)\s*\((\d[\d,]*)\)$/);
  if (countBadge) {
    const base = lookupCaseAware(dict, countBadge[1].trim());
    if (base) return `${base} (${countBadge[2]})`;
  }

  // 5. Parenthesized day/period suffix: "Billed (30 days)" -> "Facturé (30 jours)"
  const periodMatch = core.match(/^(.+?)\s*\((\d+)\s+(days?|hours?|weeks?|months?|years?)\)$/i);
  if (periodMatch) {
    const base = lookupCaseAware(dict, periodMatch[1].trim());
    const unit = pluralFr(periodMatch[2], periodMatch[3]);
    if (base && unit) return `${base} (${periodMatch[2]} ${unit})`;
  }

  // 6. Pagination / Step indicators
  let m = core.match(/^Page\s+(\d+)\s+of\s+(\d+)$/i);
  if (m) return `Page ${m[1]} sur ${m[2]}`;

  m = core.match(/^Step\s+(\d+)\s+of\s+(\d+)$/i);
  if (m) return `Étape ${m[1]} sur ${m[2]}`;

  m = core.match(/^Showing\s+(\d[\d,]*)\s*[–-]\s*(\d[\d,]*)\s+of\s+(\d[\d,]*)(.*)$/i);
  if (m) {
    const tail = m[4].trim();
    const tailFr = tail ? (lookupCaseAware(dict, tail) ?? pluralFr(m[3], tail) ?? tail) : "";
    return `Affichage de ${m[1]}–${m[2]} sur ${m[3]}${tailFr ? " " + tailFr : ""}`;
  }

  // 7. Relative time: "5 minutes ago", "2 hours ago", "3 days ago"
  m = core.match(/^(\d+)\s+(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)\s+ago$/i);
  if (m) {
    const unit = pluralFr(m[1], m[2]);
    if (unit) return `il y a ${m[1]} ${unit}`;
  }

  // 8. Simple count + noun: "12 invoices", "3 unpaid", "5 patients", "24 hours"
  m = core.match(/^(\d[\d,]*)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)$/);
  if (m) {
    const unit = pluralFr(m[1], m[2]);
    if (unit) return `${m[1]} ${unit}`;
  }

  // 9. "Last 7 days", "Last 30 days", "Last 90 days"
  m = core.match(/^Last\s+(\d+)\s+(days?|hours?|weeks?|months?|years?)$/i);
  if (m) {
    const unit = pluralFr(m[1], m[2]);
    if (unit) return `${m[1]} derniers ${unit}`;
  }

  // 10. "All <noun>" when <noun> is in dict
  m = core.match(/^All\s+(.+)$/);
  if (m) {
    const rest = lookupCaseAware(dict, m[1].trim());
    if (rest) return `Tous : ${rest}`;
  }

  // 11. "No <noun> found" / "No <noun> yet"
  m = core.match(/^No\s+(.+?)\s+(found|yet)\.?$/i);
  if (m) {
    const rest = lookupCaseAware(dict, m[1].trim());
    if (rest) {
      return m[2].toLowerCase() === "yet"
        ? `Aucun(e) ${rest.toLowerCase()} pour le moment`
        : `Aucun(e) ${rest.toLowerCase()} trouvé(e)`;
    }
  }

  return undefined;
}

/**
 * Looks the English text up in the dictionary. If there is no translation
 * the English text is returned, so a missing key never breaks a page.
 */
export function translate(dict: Dictionary | undefined, text: string): string {
  if (!dict || !text) return text;
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!m) return text;
  const core = m[2].replace(/\s+/g, " ");
  if (!core) return text;
  const hit = lookupCaseAware(dict, core) ?? translatePattern(dict, core);
  return hit ? m[1] + hit + m[3] : text;
}
