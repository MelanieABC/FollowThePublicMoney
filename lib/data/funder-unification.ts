// Funder unification — Single Source of Truth ("one legal body, one row").
//
// The data.gov.il foreign-donations feed carries 3,500+ distinct donor spellings
// for what is, in reality, a few hundred funders. Germany alone appears as
// ממשלת גרמניה, גרמניה, משרד הפנים הגרמני, משרד החוץ הגרמני and שגרירות גרמניה.
//
// WHAT A RULE MAY AND MAY NOT MERGE — the governing distinction:
//   A rule unifies SPELLINGS OF ONE BODY. It never merges two bodies because
//   they happen to share a country. "ממשלת גרמניה" and "גרמניה" are the same
//   legal person and are unified. The Heinrich Böll Stiftung and Bread for the
//   World are both German-linked and are NOT unified — one is a party
//   foundation, the other a Protestant church agency.
//
//   So: the entity is the unit. `country` is an attribute of the entity, usable
//   for filtering and for a country-level view, never as the merge key.
//
// ORDERING INVARIANT (enforced by tests/funder-unification.test.mjs):
//   1. Independent non-state bodies first (party foundations, faith-based
//      agencies, independent foreign NGOs, private foundations, restitution) so
//      broad state patterns never swallow legally independent organizations
//      (e.g. "כנסיית שוודיה" or "ארגון דיאקוניא השוודי" must never match se-state).
//   2. Specific state organs & supranational agencies next (ministries,
//      embassies, USAID, UNDP, UNHCR, ERC) so they beat their parent state rule.
//   3. General sovereign states & parent supranational bodies last.
//
// METHOD, and its limits:
//   - Zero-donation statutory filings ("אין תרומות", "לא התקבלו תרומות") are
//     separated before any donor matching.
//   - Every rule is a literal regex pattern over the normalized reported name,
//     backed by real `evidence` strings from the feed.
//   - Anything unmatched stays unmatched and is reported as such in audit views.

export type FunderKind =
  | "state" // a foreign government or its organs
  | "supranational" // EU, UN and their agencies
  | "party-foundation" // state-funded political foundations (German Stiftungen)
  | "faith-based" // church-linked development agencies
  | "ngo" // foreign NGOs regranting into Israel
  | "private" // private foundations and individuals

export interface FunderRule {
  /** Identifies ONE legal body. Two rules never describe the same legal person. */
  id: string
  nameHe: string
  nameEn: string
  kind: FunderKind
  /** ISO-2 country code (or "EU", "UN", "INT"). An ATTRIBUTE, never a merge key. */
  country: string
  /** Matched against the normalized reported name. First match wins. */
  pattern: RegExp
  /** For an organ of a state, which arm of it. Empty for independent bodies. */
  agency?: string
  /** If this body is an organ of a state rather than merely based there, the id
   *  of the parent entity. Party foundations, church agencies, and independent
   *  NGOs deliberately have NO parentId. */
  parentId?: string
  /** Real spellings from the feed that motivated this rule. */
  evidence: string[]
  /** Why this body is classified as it is, where that is not self-evident.
   *  Rendered on the methodology page. */
  note?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// NORMALIZATION & STATUTORY ZERO-DONATION DETECTION
// ─────────────────────────────────────────────────────────────────────────────

/** Repairs the publisher's tilde encoding and folds Hebrew quotation marks.
 *  Between two Hebrew letters the tilde stands for a gershayim; elsewhere it
 *  stands for a comma. Verified across all 13,804 rows — the amount column
 *  itself is named "סכום התרומה בש~ח". */
export function normalizeFunderName(raw: string): string {
  return String(raw ?? "")
    .replace(/(?<=[א-ת])~(?=[א-ת])/g, '"')
    .replace(/~/g, ",")
    .replace(/\u05F4/g, '"')
    .replace(/\u05F3/g, "'")
    .replace(/\s+/g, " ")
    .trim()
}

/** Strips the Hebrew gershayim mark between two Hebrew letters for a secondary
 *  acronym-insensitive matching pass (e.g. `ארה"ב` ↔ `ארהב`, `או"ם` ↔ `אום`). */
function foldHebrewAcronymMark(text: string): string {
  return text.replace(/(?<=[א-ת])["\u05F4](?=[א-ת])/g, "")
}

export const NO_DONATION_PATTERNS: RegExp[] = [
  /^$/,
  /^אין$/i,
  /^אין תרומה$/i,
  /^אין תרומות$/i,
  /^לא קבלנו תרומות$/i,
  /^לא קיבלנו$/i,
  /^לא קיבלנו תרומה$/i,
  /^לא קיבלנו תרומות$/i,
  /^לא קיבלנו תרומה מישות זרה$/i,
  /^לא קיבלנו תרומות מישות זרה$/i,
  /^לא קיבלנו תרומה מישות מדינית זרה$/i,
  /^לא קיבלנו תרומות מישות מדינית זרה$/i,
  /^לא התקבלו תרומות$/i,
  /^לא התקבלו תרומות מישות זרה$/i,
  /^לא התקבלו תרומות מישות מדינית זרה$/i,
  /^-$/,
  /^0$/,
]

export function isNoDonation(rawName: string): boolean {
  const normalized = normalizeFunderName(rawName)
  return NO_DONATION_PATTERNS.some((pattern) => pattern.test(normalized))
}

// ─────────────────────────────────────────────────────────────────────────────
// CANONICAL FUNDER RULES (Single Source of Truth)
// Order is strictly enforced:
//   1. Independent non-state bodies (party-foundation, faith-based, ngo, private)
//   2. Specific state organs & supranational agencies (with parentId)
//   3. General sovereign states & parent supranational bodies
// ─────────────────────────────────────────────────────────────────────────────

export const FUNDER_RULES: FunderRule[] = [
  // ══ 1. INDEPENDENT NON-STATE BODIES ════════════════════════════════════════

  // ── German party foundations (Stiftungen) ──────────────────────────────────
  // Legally independent associations affiliated with Bundestag parties and
  // funded largely from the federal budget. Deliberately given NO parentId so
  // they are never silently rolled into the German government.
  {
    id: "de-adenauer",
    nameHe: "קרן קונרד אדנאואר",
    nameEn: "Konrad Adenauer Stiftung",
    kind: "party-foundation",
    country: "DE",
    agency: "CDU-affiliated",
    note: "עמותה עצמאית הקשורה למפלגת CDU, ממומנת ברובה מתקציב המדינה הגרמני. אינה אורגן של הממשלה.",
    pattern: /אדנאואר|Adenauer|KONARD ADENAUER/i,
    evidence: ["KONARD ADENAUER STIFTUNG", "קרן קונראד אדנאואר", "קרן אדנאואר"],
  },
  {
    id: "de-ebert",
    nameHe: "קרן פרידריך אברט",
    nameEn: "Friedrich Ebert Stiftung",
    kind: "party-foundation",
    country: "DE",
    agency: "SPD-affiliated",
    note: "עמותה עצמאית הקשורה למפלגת SPD הגרמנית. אינה אורגן של הממשלה.",
    pattern: /אברט|Ebert/i,
    evidence: ["קרן פרידריך אברט", "קרן אברט"],
  },
  {
    id: "de-boell",
    nameHe: "קרן היינריך בל",
    nameEn: "Heinrich Böll Stiftung",
    kind: "party-foundation",
    country: "DE",
    agency: "Green-affiliated",
    note: "עמותה עצמאית הקשורה למפלגת הירוקים הגרמנית. אינה אורגן של הממשלה.",
    pattern: /היינריך בל|הינריך בל|Boell|Böll|Boel/i,
    evidence: ["Heinrich Boell Stiftung", "Heinrich-Boell-Stiftung E.V", "קרן הינריך בל - תל אביב"],
  },
  {
    id: "de-luxemburg",
    nameHe: "קרן רוזה לוקסמבורג",
    nameEn: "Rosa Luxemburg Stiftung",
    kind: "party-foundation",
    country: "DE",
    agency: "Die Linke-affiliated",
    note: "עמותה עצמאית הקשורה למפלגת השמאל (Die Linke) בגרמניה. אינה אורגן של הממשלה.",
    pattern: /רוזה לוקסמבורג|רוזה לוקסבורג|קרן רוזה|Luxemburg Stiftung|Rosa Luxemburg/i,
    evidence: ["קרן רוזה לוקסמבורג", "קרן רוזה גרמניה"],
  },
  {
    id: "de-naumann",
    nameHe: "קרן פרידריך נאומן",
    nameEn: "Friedrich Naumann Foundation",
    kind: "party-foundation",
    country: "DE",
    agency: "FDP-affiliated",
    note: "עמותה עצמאית הקשורה למפלגה הליברלית (FDP) בגרמניה. אינה אורגן של הממשלה.",
    pattern: /נאומן|Naumann|Nauman/i,
    evidence: ["קרן פרידריך נאומן לקידום החירויות", "Friedrich Nauman Foundation for Liberty"],
  },
  {
    id: "de-seidel",
    nameHe: "קרן הנס זיידל",
    nameEn: "Hanns Seidel Stiftung",
    kind: "party-foundation",
    country: "DE",
    agency: "CSU-affiliated",
    note: "עמותה עצמאית הקשורה למפלגת CSU הבווארית. אינה אורגן של הממשלה.",
    pattern: /זידל|זיידל|Seidel/i,
    evidence: ["קרן הנס זידל מינכן", "קרן זיידל"],
  },

  // ── Faith-based development agencies (legally independent of states) ───────
  {
    id: "faith-bread",
    nameHe: "Bread for the World",
    nameEn: "Bread for the World",
    kind: "faith-based",
    country: "DE",
    note: "סוכנות פיתוח פרוטסטנטית גרמנית עצמאית. אינה חלק מממשלת גרמניה.",
    pattern: /Bread for the World|Brot für die Welt|Brot fuer die Welt|\bBftW\b/i,
    evidence: ["Bread for the World", "Bread For The World", "BftW", "BFTW"],
  },
  {
    id: "faith-caritas",
    nameHe: "קריטאס (Caritas)",
    nameEn: "Caritas / Deutscher Caritasverband",
    kind: "faith-based",
    country: "INT",
    note: "רשת ארגוני סיוע ורווחה קתוליים עצמאית; נפרדת מממשלות.",
    pattern: /CARITAS|Carits Verban|קריטאס/i,
    evidence: ["CARITAS VERBAND", "Deutscher Carits Verban Germany", "CARITAS"],
  },
  {
    id: "faith-crs",
    nameHe: "Catholic Relief Services",
    nameEn: "Catholic Relief Services (CRS)",
    kind: "faith-based",
    country: "US",
    note: "סוכנות סיוע הומניטרי קתולית אמריקאית עצמאית.",
    pattern: /Catholic Relief Services/i,
    evidence: ["Catholic Relief Services"],
  },
  {
    id: "faith-cku",
    nameHe: "CKU — המרכז הדני לשיתוף פעולה כנסייתי",
    nameEn: "CKU (Center for Church-Based Development)",
    kind: "faith-based",
    country: "DK",
    note: "ארגון פיתוח כנסייתי דני עצמאי; נפרד מממשלת דנמרק.",
    pattern: /\bCKU\b|Center for Kirkeligt Udviklingssamarbejde/i,
    evidence: ["CKU"],
  },
  {
    id: "faith-umcor",
    nameHe: "UMCOR",
    nameEn: "United Methodist Committee on Relief (UMCOR)",
    kind: "faith-based",
    country: "US",
    note: "ארגון סיוע הומניטרי של הכנסייה המתודיסטית בארה״ב.",
    pattern: /\bUMCOR\b|United Methodist Committee on Relief/i,
    evidence: ["UMCOR"],
  },
  {
    id: "faith-misereor",
    nameHe: "מיסראור",
    nameEn: "Misereor",
    kind: "faith-based",
    country: "DE",
    note: "סוכנות סיוע קתולית גרמנית עצמאית.",
    pattern: /Misereor|מיסראור/i,
    evidence: ["Misereor", "BISCHOEFLICHES HILFSWERK MISEREOR"],
  },
  {
    id: "faith-diakonia",
    nameHe: "דיאקוניה",
    nameEn: "Diakonia",
    kind: "faith-based",
    country: "SE",
    note: "ארגון פיתוח כנסייתי שוודי עצמאי; נפרד מממשלת שוודיה.",
    pattern: /דיאקוני|Diakonia/i,
    evidence: ["דיאקוניה", "DIAKONIA ארגון דיאקוניא השוודי"],
  },
  {
    id: "faith-church-of-sweden",
    nameHe: "כנסיית שוודיה",
    nameEn: "Church of Sweden",
    kind: "faith-based",
    country: "SE",
    note: "כנסייה וארגון סיוע עצמאי בשוודיה; נפרד משפטית מממשלת שוודיה (SIDA).",
    pattern: /Church of Sweden|Svenska kyrkan|כנסיית שוודיה|כנסיית שבדיה/i,
    evidence: ["Church of Sweden", "כנסיית שוודיה"],
  },
  {
    id: "faith-trocaire",
    nameHe: "Trocaire",
    nameEn: "Trocaire",
    kind: "faith-based",
    country: "IE",
    note: "סוכנות הפיתוח של הכנסייה הקתולית באירלנד.",
    pattern: /Trocaire|Trócaire/i,
    evidence: ["Trocaire"],
  },
  {
    id: "faith-christian-aid",
    nameHe: "Christian Aid",
    nameEn: "Christian Aid",
    kind: "faith-based",
    country: "GB",
    note: "סוכנות סיוע כנסייתית בריטית עצמאית.",
    pattern: /Christian Aid|כריסטיאן אייד/i,
    evidence: ["Christian Aid", "כריסטיאן אייד"],
  },
  {
    id: "ngo-broederlijk",
    nameHe: "Broederlijk Delen",
    nameEn: "Broederlijk Delen",
    kind: "faith-based",
    country: "BE",
    pattern: /Broederlijk/i,
    evidence: ["Broederlijk Delen"],
    note: "ארגון פיתוח קתולי בלגי עצמאי; נפרד מממשלת בלגיה.",
  },
  {
    id: "faith-heks",
    nameHe: "HEKS / EPER",
    nameEn: "HEKS/EPER (Swiss Church Aid)",
    kind: "faith-based",
    country: "CH",
    note: "סוכנות הסיוע של הכנסיות הפרוטסטנטיות בשווייץ.",
    pattern: /\bHEKS\b|\bEPER\b|Swiss Church Aid/i,
    evidence: ["HEKS", "HEKS/EPER"],
  },
  {
    id: "faith-dan-church-aid",
    nameHe: "DanChurchAid",
    nameEn: "DanChurchAid",
    kind: "faith-based",
    country: "DK",
    note: "ארגון סיוע כנסייתי דני עצמאי; נפרד מממשלת דנמרק.",
    pattern: /DanChurchAid|Dan Church Aid|Folkekirkens Nødhjælp/i,
    evidence: ["DanChurchAid"],
  },
  {
    id: "faith-icco",
    nameHe: "ICCO",
    nameEn: "ICCO Cooperation",
    kind: "faith-based",
    country: "NL",
    note: "ארגון פיתוח כנסייתי הולנדי עצמאי.",
    pattern: /\bICCO\b/i,
    evidence: ["ICCO"],
  },
  {
    id: "faith-cordaid",
    nameHe: "Cordaid",
    nameEn: "Cordaid",
    kind: "faith-based",
    country: "NL",
    note: "ארגון פיתוח קתולי הולנדי עצמאי.",
    pattern: /\bCordaid\b/i,
    evidence: ["Cordaid"],
  },

  // ── Foreign NGOs & independent democracy endowments ────────────────────────
  {
    id: "ngo-galilee",
    nameHe: "Galilee Foundation",
    nameEn: "Galilee Foundation",
    kind: "ngo",
    country: "GB",
    note: "קרן פילנתרופית רשומה בבריטניה התומכת בחינוך ומלגות.",
    pattern: /Galilee Foundation|The galilee fund/i,
    evidence: ["GALILEE FOUNDATION", "The galilee fund"],
  },
  {
    id: "ngo-taawon",
    nameHe: "Taawon (Welfare Association)",
    nameEn: "Taawon (Welfare Association)",
    kind: "ngo",
    country: "INT",
    pattern: /\bTAAWON\b/i,
    evidence: ["TAAWON"],
  },
  {
    id: "ngo-save-the-children",
    nameHe: "Save the Children",
    nameEn: "Save the Children",
    kind: "ngo",
    country: "INT",
    pattern: /Save the Children/i,
    evidence: ["ארגון SAVE THE CHILDREN"],
  },
  {
    id: "ngo-boeckler",
    nameHe: "קרן הנס בקלר",
    nameEn: "Hans-Böckler-Stiftung",
    kind: "ngo",
    country: "DE",
    note: "קרן מחקר ומלגות של איגוד העובדים הגרמני (DGB); עצמאית מממשלת גרמניה.",
    pattern: /הנס בוקלר|הנס בקלר|Hans[- ]B[oö]ckler/i,
    evidence: ["קרן הנס בוקלר"],
  },
  {
    id: "ngo-hr-ihl",
    nameHe: "מזכירות HR-IHL",
    nameEn: "HR-IHL Secretariat",
    kind: "ngo",
    country: "INT",
    note: "מזכירות מימון משותפת של תורמות אירופיות (שוודיה, שווייץ, דנמרק, הולנד).",
    pattern: /HR[- ]IHL Secret[ea]riat|Human Rights and International Humanitarian Law Secretariat/i,
    evidence: ["HR-IHL Secretariat", "HR-IHL Secreteriat", "HR IHL Secretariat"],
  },
  {
    id: "ngo-nrc",
    nameHe: "המועצה הנורווגית לפליטים",
    nameEn: "Norwegian Refugee Council",
    kind: "ngo",
    country: "NO",
    note: "ארגון הומניטרי נורווגי עצמאי; נפרד מממשלת נורווגיה.",
    pattern: /Norwegian Ref[ui]gee Council|המועצה הנורווגית לפליטים|המועצה הנורבגית לפליטים|\bNRC\b/i,
    evidence: ["Norwegian Refugee Council", "Norwegian Refigee Council", "NRC"],
  },
  {
    id: "ngo-oxfam",
    nameHe: "אוקספאם",
    nameEn: "Oxfam",
    kind: "ngo",
    country: "INT",
    pattern: /Oxfam|אוקספאם/i,
    evidence: ["Oxfam Novib"],
  },
  {
    id: "ngo-ndc",
    nameHe: "NDC — מרכז לפיתוח ארגונים",
    nameEn: "NGO Development Center",
    kind: "ngo",
    country: "INT",
    pattern: /NGO Development Cent|^NDC\b/i,
    evidence: ["NDC - NGO Development Center", "NGO Development Center"],
  },
  {
    id: "ngo-eed",
    nameHe: "הקרן האירופית לדמוקרטיה (EED)",
    nameEn: "European Endowment for Democracy (EED)",
    kind: "ngo",
    country: "BE",
    note: "קרן עצמאית הרשומה בבלגיה בעלת ממשל נפרד; אינה חלק ממוסדות האיחוד האירופי.",
    pattern: /European Endowment for Democracy|\bEED\b/i,
    evidence: ["European Endowment for Democracy", "EED"],
  },
  {
    id: "ngo-ned",
    nameHe: "הקרן הלאומית לדמוקרטיה (NED)",
    nameEn: "National Endowment for Democracy (NED)",
    kind: "ngo",
    country: "US",
    note: "תאגיד ללא כוונת רווח עצמאי הממומן במענקי הקונגרס האמריקאי, עם מועצת מנהלים לא-ממשלתית.",
    pattern: /National Endowment for Democracy|\bNED\b|הקרן הלאומית לדמוקרטיה/i,
    evidence: ["National Endowment for Democracy", "NED"],
  },
  {
    id: "ngo-nif",
    nameHe: "הקרן החדשה לישראל (NIF)",
    nameEn: "New Israel Fund (NIF)",
    kind: "ngo",
    country: "US",
    note: "ארגון פילנתרופי עצמאי רשום בארה״ב; מופיע לעיתים בדיווחי רשם העמותות לצד גופים מדיניים.",
    pattern: /New Israel Fund|הקרן החדשה לישראל|\bNIF\b/i,
    evidence: ["New Israel Fund", "הקרן החדשה לישראל"],
  },
  {
    id: "ngo-medecins",
    nameHe: "רופאים ללא גבולות (MSF)",
    nameEn: "Médecins Sans Frontières (MSF)",
    kind: "ngo",
    country: "INT",
    pattern: /Medecins Sans Frontieres|Médecins Sans Frontières|רופאים ללא גבולות/i,
    evidence: ["Medecins Sans Frontieres"],
  },

  // ── Private foundations & philanthropic conduits ───────────────────────────
  {
    id: "priv-ford",
    nameHe: "קרן פורד",
    nameEn: "Ford Foundation",
    kind: "private",
    country: "US",
    note: "קרן פילנתרופית אמריקאית פרטית ועצמאית.",
    pattern: /Ford Foundation|קרן פורד/i,
    evidence: ["Ford Foundation"],
  },
  {
    id: "priv-rockefeller",
    nameHe: "קרן רוקפלר",
    nameEn: "Rockefeller Foundation / Brothers Fund",
    kind: "private",
    country: "US",
    note: "קרנות רוקפלר — פילנתרופיה אמריקאית פרטית ועצמאית.",
    pattern: /Rockefeller|רוקפלר/i,
    evidence: ["Rockefeller Brothers Fund", "Rockefeller Foundation"],
  },
  {
    id: "priv-osf",
    nameHe: "קרנות החברה הפתוחה (OSF)",
    nameEn: "Open Society Foundations",
    kind: "private",
    country: "US",
    note: "רשת קרנות פילנתרופיות פרטיות ועצמאיות.",
    pattern: /Open Society|OSF\b|החברה הפתוחה/i,
    evidence: ["Open Society Foundations", "Open Society Institute"],
  },
  {
    id: "priv-pef",
    nameHe: "קרן PEF",
    nameEn: "PEF Israel Endowment Funds",
    kind: "private",
    country: "US",
    note: "קרן נאמנות אמריקאית (501(c)(3)) לניתוב תרומות פילנתרופיות פרטיות לישראל.",
    pattern: /\bPEF\b|P\.E\.F\.|Israel Endowment Funds/i,
    evidence: ["PEF Israel Endowment Funds", "PEF"],
  },

  // ── Restitution ────────────────────────────────────────────────────────────
  {
    id: "claims-conference",
    nameHe: "ועידת התביעות",
    nameEn: "Claims Conference",
    kind: "ngo",
    country: "INT",
    note: "ועידת התביעות החומריות של יהודים נגד גרמניה — פיצויי שואה המוחרגים מברירת המחדל של חברה אזרחית.",
    pattern: /ועידת התביעות|Claims Conference|Jewish Material Claims/i,
    evidence: ["ועידת התביעות"],
  },

  // ══ 2. SPECIFIC STATE ORGANS & SUPRANATIONAL AGENCIES ══════════════════════

  // ── Germany organs ─────────────────────────────────────────────────────────
  {
    id: "de-interior",
    nameHe: "משרד הפנים הגרמני",
    nameEn: "German Federal Ministry of the Interior",
    kind: "state",
    country: "DE",
    agency: "Ministry of the Interior",
    parentId: "de-state",
    pattern: /משרד הפנים הגרמני|Bundesministerium des Innern/i,
    evidence: ["משרד הפנים הגרמני"],
  },
  {
    id: "de-foreign",
    nameHe: "משרד החוץ הגרמני",
    nameEn: "German Federal Foreign Office",
    kind: "state",
    country: "DE",
    agency: "Federal Foreign Office",
    parentId: "de-state",
    pattern: /משרד החוץ (הגרמני|של גרמניה)|Auswärtiges Amt|German Federal Foreign/i,
    evidence: ["משרד החוץ הגרמני", "משרד החוץ של גרמניה"],
  },
  {
    id: "de-embassy",
    nameHe: "שגרירות גרמניה",
    nameEn: "German Embassy",
    kind: "state",
    country: "DE",
    agency: "Embassy",
    parentId: "de-state",
    pattern: /שגרירות גרמניה|German Embassy|Embassy of German/i,
    evidence: ["שגרירות גרמניה", "שגרירות גרמניה בישראל"],
  },
  {
    id: "de-giz",
    nameHe: "GIZ — סוכנות הפיתוח הגרמנית",
    nameEn: "GIZ (German development agency)",
    kind: "state",
    country: "DE",
    agency: "GIZ",
    parentId: "de-state",
    pattern: /\bGIZ\b|Gesellschaft für Internationale|ארגון GIZ/i,
    evidence: ["GIZ", "ארגון GIZ"],
  },
  {
    id: "de-zivik",
    nameHe: "ZIVIK — תוכנית משרד החוץ הגרמני (ifa)",
    nameEn: "ifa / ZIVIK (German Foreign Office program)",
    kind: "state",
    country: "DE",
    agency: "ZIVIK",
    parentId: "de-state",
    pattern: /\bZIVIK\b/i,
    evidence: ["ZIVIK"],
    note: "תוכנית מימון של משרד החוץ הגרמני המופעלת באמצעות המכון ליחסי חוץ (ifa).",
  },

  // ── United States organs (MUST precede us-state) ───────────────────────────
  {
    id: "us-aid",
    nameHe: "USAID",
    nameEn: "USAID",
    kind: "state",
    country: "US",
    agency: "USAID",
    parentId: "us-state",
    pattern:
      /USAID|US AID|U\.?S\.? ?Government ?A\.?I\.?D|Agency for International Development|הסוכנות האמריק/i,
    evidence: ["USAID", "U.S Government A.I.D", "הסוכנות האמריקאית לפיתוח בינלאומי"],
  },
  {
    id: "us-drl",
    nameHe: 'DRL — הלשכה לדמוקרטיה וזכויות אדם (ארה"ב)',
    nameEn: "US Bureau of Democracy, Human Rights and Labor",
    kind: "state",
    country: "US",
    agency: "DRL",
    parentId: "us-state",
    pattern: /\bDRL\b|Democracy,? Human Rights,? and Labor/i,
    evidence: ["DRL"],
    note: "לשכה בתוך מחלקת המדינה האמריקאית.",
  },
  {
    id: "us-mepi",
    nameHe: "יוזמת השותפות למזרח התיכון (MEPI)",
    nameEn: "Middle East Partnership Initiative (MEPI)",
    kind: "state",
    country: "US",
    agency: "MEPI",
    parentId: "us-state",
    pattern: /\bMEPI\b|Middle East Partnership Initiative/i,
    evidence: ["MEPI"],
    note: "תוכנית בתוך מחלקת המדינה האמריקאית.",
  },
  {
    id: "us-usip",
    nameHe: "המכון האמריקאי לשלום (USIP)",
    nameEn: "U.S. Institute of Peace (USIP)",
    kind: "state",
    country: "US",
    agency: "USIP",
    parentId: "us-state",
    pattern: /\bUSIP\b|United States Institute of Peace/i,
    evidence: ["USIP", "United States Institute of Peace"],
    note: "מוסד פדרלי עצמאי שהוקם וממומן על ידי הקונגרס האמריקאי.",
  },
  {
    id: "us-state-dept",
    nameHe: "מחלקת המדינה האמריקאית",
    nameEn: "US Department of State",
    kind: "state",
    country: "US",
    agency: "Department of State",
    parentId: "us-state",
    pattern:
      /USA? STATE DEPARTMENT|U\.?S\.? Department of State|Department of State|Near Eastern Affairs|מחלקת המדינה/i,
    evidence: [
      "USA STATE DEPARTMENT",
      "U.S. Department of State",
      "Near Eastern Affairs Asssistance coordination offi",
    ],
  },
  {
    id: "us-embassy",
    nameHe: 'שגרירות ארה"ב',
    nameEn: "US Embassy",
    kind: "state",
    country: "US",
    agency: "Embassy",
    // AMERICAN EMBBASY is a source misspelling carrying 56,359,359 ILS in a
    // single row. Without this alternative it is invisible to any search.
    parentId: "us-state",
    pattern:
      /שגרירות ארה|שגרירות ארצות הברית|American Emb?bas?sy|U\.?S\.? Embassy|US Disbursing/i,
    evidence: [
      'שגרירות ארה"ב',
      "שגרירות ארצות הברית",
      "AMERICAN EMBBASY",
      "US Disbursing Officer- American Embassy",
      "US Disbursing OFC Symbol 8768",
    ],
  },

  // ── European Union organs (MUST precede eu) ────────────────────────────────
  {
    id: "eu-erc",
    nameHe: "המועצה האירופית למחקר (ERC)",
    nameEn: "European Research Council",
    kind: "supranational",
    country: "EU",
    agency: "ERC",
    parentId: "eu",
    pattern: /European Research Council|\bERC\b/i,
    evidence: ["European Research Council"],
  },

  // ── UN system agencies (MUST precede un-system) ────────────────────────────
  {
    id: "un-undp",
    nameHe: 'UNDP — תוכנית הפיתוח של האו"ם',
    nameEn: "UNDP",
    kind: "supranational",
    country: "UN",
    agency: "UNDP",
    parentId: "un-system",
    pattern: /\bU\.?N\.?D\.?P\b|תוכנית הפיתוח של האו/i,
    evidence: ["UNDP", "U.N.D.P", 'ארגון UNDP של האו"ם'],
  },
  {
    id: "un-unhcr",
    nameHe: 'נציבות האו"ם לפליטים',
    nameEn: "UNHCR",
    kind: "supranational",
    country: "UN",
    agency: "UNHCR",
    // The acronym mark appears as ", ״, ~ or is omitted entirely; the bare
    // spelling "האום" alone carries ~31M ILS.
    parentId: "un-system",
    pattern: /UNHCR|נציבות האו.?ם|נציבות האום|נציבות הפליטים/i,
    evidence: ["UNHCR", 'נציבות האו"ם לפליטים', "נציבות האום לפליטים", "נציבות האום"],
  },
  {
    id: "un-other",
    nameHe: 'סוכנויות או"ם אחרות',
    nameEn: "Other UN agencies",
    kind: "supranational",
    country: "UN",
    parentId: "un-system",
    // A catch-all for named UN agencies without their own dedicated rule.
    // Deliberately does NOT match bare "האו״ם" — that belongs to un-system.
    pattern:
      /UNICEF|UNRWA|UNESCO|OCHA|UN ?Women|World Health Organization|\bWHO\b|UNIDO|ארגון האו.?ם/i,
    evidence: ["World Health Organization", 'ארגון האו"ם לפיתוח תעשייתי'],
  },

  // ══ 3. GENERAL SOVEREIGN STATES & SUPRANATIONAL PARENTS ════════════════════

  {
    id: "de-state",
    nameHe: "ממשלת גרמניה",
    nameEn: "Government of Germany",
    kind: "state",
    country: "DE",
    pattern: /ממשלת גרמניה|^גרמניה$|Federal Republic of Germany|German Government|Bundesrepublik|\bBMZ\b/i,
    evidence: ["ממשלת גרמניה", "גרמניה"],
  },
  {
    id: "de-munich",
    nameHe: "עיריית מינכן",
    nameEn: "City of Munich",
    kind: "state",
    country: "DE",
    note: "רשות מקומית בגרמניה; אינה חלק מהממשלה הפדרלית.",
    pattern: /עיריית מינכן|City of Munich|Landeshauptstadt München/i,
    evidence: ["עיריית מינכן"],
  },
  {
    id: "eu",
    nameHe: "האיחוד האירופי",
    nameEn: "European Union",
    kind: "supranational",
    country: "EU",
    // "האירופאי" / "האורופי" / "הארופי" / "Comission" are real misspellings in the feed.
    pattern:
      /האיחוד האירופ|איחוד אירופי|האיחוד האורופ|האיחוד הארופי|האחוד האירופ|הקהילי[הי] האירופ|European Union|European Comm?iss?ion|^EU$|EIDHR/i,
    evidence: [
      "האיחוד האירופי",
      "איחוד אירופי",
      "האיחוד האירופאי",
      "האיחוד האורופי",
      "האיחוד הארופי",
      "הקהיליה האירופאית",
      "The European Commission",
      "האיחוד האירופי European Comission",
      "EU",
    ],
  },
  {
    id: "us-state",
    nameHe: "ממשלת ארצות הברית",
    nameEn: "Government of the United States",
    kind: "state",
    country: "US",
    pattern:
      /ממשלת ארצות הברית|ממשלת ארה|^ארצות הברית$|^ארה"ב$|^ארהב$|United States Government|Government of the United States/i,
    evidence: ["ממשלת ארצות הברית", "ארצות הברית"],
  },
  {
    id: "un-system",
    nameHe: "האומות המאוחדות",
    nameEn: "United Nations",
    kind: "supranational",
    country: "UN",
    pattern: /^(האומות המאוחדות|United Nations|האו"ם|האום)$/i,
    evidence: ["האומות המאוחדות"],
  },
  {
    id: "qa-state",
    nameHe: "מדינת קטר",
    nameEn: "State of Qatar",
    kind: "state",
    country: "QA",
    // "מדית קטר" is a source typo; four spellings total ~22.9M ILS.
    pattern: /קטר|קטאר|Qatar/i,
    evidence: ["מדינת קטר", "נסיכות קטר", "משרד הספורט - מדינת קטר", "משרד הספורט - מדית קטר"],
  },
  {
    id: "dk-state",
    nameHe: "ממשלת דנמרק",
    nameEn: "Government of Denmark",
    kind: "state",
    country: "DK",
    pattern: /דנמרק|Danish|Denmark|\bDANIDA\b/i,
    evidence: ["דנמרק - משרד החוץ", "ממשלת דנמרק", "2. Danish Representative Office"],
  },
  {
    id: "no-state",
    nameHe: "ממשלת נורווגיה",
    nameEn: "Government of Norway",
    kind: "state",
    country: "NO",
    pattern: /נורווגי|נורבגי|Norwegian (Embassy|Ministry|Government|Representative)|Royal Norwegian|\bNORAD\b/i,
    evidence: ["שגרירות נורווגיה", "Royal Norwegian Embassy"],
  },
  {
    id: "se-state",
    nameHe: "ממשלת שוודיה",
    nameEn: "Government of Sweden",
    kind: "state",
    country: "SE",
    pattern: /שוודי|שבדי|\bSIDA\b|Swedish (Embassy|Ministry|International|Consulate)/i,
    evidence: ["SIDA"],
  },
  {
    id: "nl-state",
    nameHe: "ממשלת הולנד",
    nameEn: "Government of the Netherlands",
    kind: "state",
    country: "NL",
    pattern: /הולנד|Netherlands|Dutch (Ministry|Embassy|Representative)/i,
    evidence: [
      "משרד החוץ ההולנדי",
      "ממשלת הולנד, משרד הבריאות, הרווחה והספורט",
      "The State of the Netherlands",
    ],
  },
  {
    id: "ch-state",
    nameHe: "ממשלת שוויץ",
    nameEn: "Government of Switzerland",
    kind: "state",
    country: "CH",
    pattern:
      /שוויצ|שווייצ|שוייצ|שוויץ|שווייץ|שוייץ|Swiss (Agency|Embassy|Federal|Confederation|Foreign|FDFA|Development)|\bSDC\b|Federal Department of Foreign Affairs/i,
    evidence: [
      "משרד החוץ השוויצרי",
      "שוויץ",
      "שגרירות שוויץ",
      "Swiss Foreign Ministry",
      "Swiss FDFA",
      "Federal Department of Foreign Affairs, Switzerland",
    ],
  },
  {
    id: "gb-state",
    nameHe: "ממשלת בריטניה",
    nameEn: "Government of the United Kingdom",
    kind: "state",
    country: "GB",
    // "בריטני" alone misses the adjective form "הבריטי" (no nun), which carried
    // 22,270,318 ILS across 40 unmatched rows until this was caught.
    pattern:
      /בריטני|הבריטי|משרד החוץ האנגלי|שגרירות אנגליה|British (Embassy|Council|Consulate)|United Kingdom|\bDFID\b|\bFCDO\b|Foreign,? Commonwealth/i,
    evidence: [
      "British Embassy",
      "משרד החוץ הבריטי",
      "משרד החוץ האנגלי",
      "Foreign Commonwealth Office",
    ],
  },
  {
    id: "es-state",
    nameHe: "ממשלת ספרד",
    nameEn: "Government of Spain",
    kind: "state",
    country: "ES",
    pattern: /\bAECID\b|ספרד|Spanish (Embassy|Agency|Consulate)/i,
    evidence: ["AECID", "Spanish  Embassy"],
  },
  {
    id: "ae-state",
    nameHe: "איחוד האמירויות",
    nameEn: "United Arab Emirates",
    kind: "state",
    country: "AE",
    pattern: /אמירויות|Emirates|\bUAE\b/i,
    evidence: ["איחוד האמירויות הערביות"],
  },
  {
    id: "ca-state",
    nameHe: "ממשלת קנדה",
    nameEn: "Government of Canada",
    kind: "state",
    country: "CA",
    pattern:
      /ממשלת קנדה|שגרירות קנדה|Government of Canada|GVT\.?\s*CANADA|Canadian (Embassy|Fund)|Canada Fund/i,
    evidence: ["ממשלת קנדה", "GVT. CANADA", "The Canada Fund for Local Initiatives"],
  },
  {
    id: "be-state",
    nameHe: "ממשלת בלגיה",
    nameEn: "Government of Belgium",
    kind: "state",
    country: "BE",
    pattern: /בלגי|Belgian|Belgium|\bFPS Foreign Affairs\b/i,
    evidence: ["FPS Foreign Affairs, Forein Trade BELGIUM"],
  },
  {
    id: "fr-state",
    nameHe: "ממשלת צרפת",
    nameEn: "Government of France",
    kind: "state",
    country: "FR",
    pattern:
      /ממשלת צרפת|שגרירות צרפת|משרד החוץ הצרפתי|French (Embassy|Consulate|Ministry|Government)|Embassy of France|Expertise France|\bAFD\b/i,
    evidence: ["שגרירות צרפת", "French Embassy", "Expertise France"],
  },
  {
    id: "ie-state",
    nameHe: "ממשלת אירלנד",
    nameEn: "Government of Ireland",
    kind: "state",
    country: "IE",
    pattern:
      /ממשלת אירלנד|שגרירות אירלנד|Irish Aid|Embassy of Ireland|Government of Ireland|Foreign Affairs.*Ireland/i,
    evidence: ["Irish Aid", "Embassy of Ireland", "Dep. of Foreign Affairs Ireland"],
  },
  {
    id: "au-state",
    nameHe: "ממשלת אוסטרליה",
    nameEn: "Government of Australia",
    kind: "state",
    country: "AU",
    pattern: /ממשלת אוסטרליה|שגרירות אוסטרליה|Australian (Embassy|Government|Aid)|\bDFAT\b/i,
    evidence: ["Australian Embassy", "שגרירות אוסטרליה"],
  },
  {
    id: "nz-state",
    nameHe: "ממשלת ניו זילנד",
    nameEn: "Government of New Zealand",
    kind: "state",
    country: "NZ",
    pattern: /ניו זילנד|New Zealand/i,
    evidence: ["משרד החוץ, ניו זילנד"],
  },
  {
    id: "it-state",
    nameHe: "ממשלת איטליה",
    nameEn: "Government of Italy",
    kind: "state",
    country: "IT",
    pattern: /ממשלת איטליה|שגרירות איטליה|Italian (Embassy|Consulate|Agency for Development)|Embassy of Italy|\bAICS\b/i,
    evidence: ["שגרירות איטליה", "Italian Embassy"],
  },
  {
    id: "fi-state",
    nameHe: "ממשלת פינלנד",
    nameEn: "Government of Finland",
    kind: "state",
    country: "FI",
    pattern: /ממשלת פינלנד|שגרירות פינלנד|Ministry for Foreign Affairs of Finland|Embassy of Finland/i,
    evidence: ["Embassy of Finland", "שגרירות פינלנד"],
  },
  {
    id: "at-state",
    nameHe: "ממשלת אוסטריה",
    nameEn: "Government of Austria",
    kind: "state",
    country: "AT",
    pattern: /ממשלת אוסטריה|שגרירות אוסטריה|Austrian (Development Agency|Embassy)|Embassy of Austria/i,
    evidence: ["Austrian Development Agency", "שגרירות אוסטריה"],
  },
  {
    id: "jp-state",
    nameHe: "ממשלת יפן",
    nameEn: "Government of Japan",
    kind: "state",
    country: "JP",
    pattern: /ממשלת יפן|שגרירות יפן|Embassy of Japan|Government of Japan|\bJICA\b/i,
    evidence: ["Embassy of Japan", "שגרירות יפן"],
  },
  {
    id: "ba-srpska",
    nameHe: "רפובליקה סרפסקה",
    nameEn: "Republika Srpska",
    kind: "state",
    country: "BA",
    pattern: /רפובליקה סרפסקה|Republika Srpska/i,
    evidence: ["רפובליקה סרפסקה"],
  },
  {
    id: "om-state",
    nameHe: "סולטנות עומאן",
    nameEn: "Sultanate of Oman",
    kind: "state",
    country: "OM",
    pattern: /סולטנות עומאן|Sultanate of Oman/i,
    evidence: ["סולטנות עומאן"],
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// INDEXES & LEGACY ID COMPATIBILITY (Zero broken URLs)
// ─────────────────────────────────────────────────────────────────────────────

export const FUNDER_RULE_BY_ID: ReadonlyMap<string, FunderRule> = new Map(
  FUNDER_RULES.map((rule) => [rule.id, rule])
)

/** Maps retired donor IDs from legacy donor-canonicalization.ts / docs-data.ts
 *  to their canonical ID in FUNDER_RULES so shared links and bookmarks redirect
 *  cleanly instead of returning 404. */
export const LEGACY_DONOR_ID_ALIASES: Readonly<Record<string, string>> = {
  // US
  "usa-gov": "us-state",
  usaid: "us-aid",
  mepi: "us-mepi",
  usip: "us-usip",
  ned: "ngo-ned",
  "usa-democracy": "ngo-ned",
  // Germany
  "germany-gov": "de-state",
  giz: "de-giz",
  "german-foreign-ministry": "de-foreign",
  "german-embassy": "de-embassy",
  "german-interior-ministry": "de-interior",
  "konrad-adenauer": "de-adenauer",
  "friedrich-ebert": "de-ebert",
  "heinrich-boell": "de-boell",
  "rosa-luxemburg": "de-luxemburg",
  "friedrich-naumann": "de-naumann",
  "hanns-seidel": "de-seidel",
  // EU & UN
  "eu-gov": "eu",
  erc: "eu-erc",
  eed: "ngo-eed",
  un: "un-system",
  "un-org": "un-system",
  "un-additional": "un-other",
  undp: "un-undp",
  unhcr: "un-unhcr",
  // Other sovereign states
  "uk-gov": "gb-state",
  "uk-dev": "gb-state",
  "norway-gov": "no-state",
  "sweden-gov": "se-state",
  sida: "se-state",
  "netherlands-gov": "nl-state",
  "switzerland-gov": "ch-state",
  sdc: "ch-state",
  "denmark-gov": "dk-state",
  "spain-gov": "es-state",
  "canada-gov": "ca-state",
  "belgium-gov": "be-state",
  "france-gov": "fr-state",
  "ireland-gov": "ie-state",
  "italy-gov": "it-state",
  "australia-gov": "au-state",
  "japan-gov": "jp-state",
  "finland-gov": "fi-state",
  "austria-gov": "at-state",
  "qatar-gov": "qa-state",
  "uae-gov": "ae-state",
  // Faith-based & NGOs & Private
  "bread-for-the-world": "faith-bread",
  misereor: "faith-misereor",
  diakonia: "faith-diakonia",
  trocaire: "faith-trocaire",
  "christian-aid": "faith-christian-aid",
  "broederlijk-delen": "ngo-broederlijk",
  "church-of-sweden": "faith-church-of-sweden",
  heks: "faith-heks",
  danchurchaid: "faith-dan-church-aid",
  icco: "faith-icco",
  cordaid: "faith-cordaid",
  nrc: "ngo-nrc",
  oxfam: "ngo-oxfam",
  ndc: "ngo-ndc",
  "ford-foundation": "priv-ford",
  rockefeller: "priv-rockefeller",
  "osf-soros": "priv-osf",
  "open-society": "priv-osf",
  "nif-variants": "ngo-nif",
  "new-israel-fund": "ngo-nif",
  pef: "priv-pef",
}

/** Resolves a donor or parent ID, transparently rewriting retired legacy IDs
 *  to their canonical FUNDER_RULES ID. */
export function resolveCanonicalDonorId(id: string): string {
  const trimmed = String(id ?? "").trim()
  if (!trimmed) return ""
  return LEGACY_DONOR_ID_ALIASES[trimmed] ?? trimmed
}

export function getFunderRuleById(id: string): FunderRule | undefined {
  const canonicalId = resolveCanonicalDonorId(id)
  return FUNDER_RULE_BY_ID.get(canonicalId)
}

/** Maps ISO-2 / supranational country codes in FUNDER_RULES to the internal
 *  country keys used by lib/data/countries.ts (for flags & localized labels). */
const ISO_TO_COUNTRY_KEY: Record<string, string | null> = {
  US: "usa",
  DE: "germany",
  GB: "uk",
  NO: "norway",
  CH: "switzerland",
  NL: "netherlands",
  SE: "sweden",
  FR: "france",
  CA: "canada",
  EU: "eu",
  UN: "un",
  DK: "denmark",
  BE: "belgium",
  IE: "ireland",
  IT: "italy",
  ES: "spain",
  AU: "australia",
  JP: "japan",
  FI: "finland",
  AT: "austria",
  QA: "qatar",
  AE: "uae",
  INT: null,
}

export function isoCountryToLegacyKey(iso: string): string | null {
  return iso in ISO_TO_COUNTRY_KEY ? ISO_TO_COUNTRY_KEY[iso] : iso.toLowerCase()
}

// ─────────────────────────────────────────────────────────────────────────────
// MATCHING ENGINE
// ─────────────────────────────────────────────────────────────────────────────

export interface FunderMatch {
  rule: FunderRule | null
  /** The normalized reported name, always preserved for audit. */
  reportedName: string
  /** True when the reported text is a statutory zero-donation declaration. */
  isNoDonation: boolean
}

const FOLDED_PATTERNS: Array<{ rule: FunderRule; foldedRegex: RegExp }> = FUNDER_RULES.flatMap(
  (rule) => {
    const foldedSource = foldHebrewAcronymMark(rule.pattern.source)
    if (foldedSource === rule.pattern.source) return []
    return [{ rule, foldedRegex: new RegExp(foldedSource, rule.pattern.flags) }]
  }
)

export function matchFunder(rawName: string): FunderMatch {
  const reportedName = normalizeFunderName(rawName)
  if (!reportedName || isNoDonation(reportedName)) {
    return { rule: null, reportedName, isNoDonation: true }
  }

  // Pass 1: exact normalized match in strict specificity order
  for (const rule of FUNDER_RULES) {
    if (rule.pattern.test(reportedName)) {
      return { rule, reportedName, isNoDonation: false }
    }
  }

  // Pass 2: acronym-mark-insensitive fallback (e.g. `ארהב` ↔ `ארה"ב`, `אום` ↔ `או"ם`)
  const folded = foldHebrewAcronymMark(reportedName)
  for (const { rule, foldedRegex } of FOLDED_PATTERNS) {
    if (foldedRegex.test(folded)) {
      return { rule, reportedName, isNoDonation: false }
    }
  }

  return { rule: null, reportedName, isNoDonation: false }
}
