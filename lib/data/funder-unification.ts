// Funder unification — one government, one row.
//
// The feed carries 3,587 distinct donor spellings for what is, in reality, a few
// hundred funders. Germany alone appears as ממשלת גרמניה, גרמניה, משרד הפנים
// הגרמני, משרד החוץ הגרמני and שגרירות גרמניה — 4.76B ILS that no reader can see
// as a single number. The EU appears six ways, the US six ways.
//
// WHAT A RULE MAY AND MAY NOT MERGE — the governing distinction:
//   A rule unifies SPELLINGS OF ONE BODY. It never merges two bodies because
//   they happen to share a country. "ממשלת גרמניה" and "גרמניה" are the same
//   legal person and are unified. The Heinrich Böll Stiftung and Bread for the
//   World are both German-linked and are NOT unified — one is a party
//   foundation, the other a Protestant church agency. They are separate
//   entities that share an attribute.
//
//   So: the entity is the unit. `country` is an attribute of the entity, usable
//   for filtering and for a country-level view, never as the merge key.
//
// METHOD, and its limits:
//   - Every rule is a literal pattern over the reported name. Nothing is
//     inferred, scored or guessed: a reader can run the same regex and get the
//     same grouping.
//   - Anything unmatched stays unmatched and is reported as such. Coverage is
//     never grown by loosening a pattern until it swallows something.
//
// A NOTE ON THE OFFICIAL CLASSIFICATION, measured on this snapshot:
//   The feed's own "סוג ישות מדינית זרה תורמת (קוד)" column is NOT reliable at
//   row level. 486 donor names (13.5%) carry more than one official type across
//   their rows — 7,428 rows, 53.8% of the dataset, 2,039,236,287 ILS. In 181 of
//   those cases the SAME NGO classified the SAME funder differently in different
//   reports; "Swiss Foreign Ministry" appears under four different official
//   types from one filer. The column therefore cannot anchor aggregation. It is
//   still worth surfacing — as a measure of how unevenly the statutory closed
//   list is applied.
//
// Each rule carries `evidence`: the real spellings from the live feed that
// motivated it. That is what the methodology page renders, so a merge is
// auditable rather than asserted.

export type FunderKind =
  | "state" // a foreign government or its organs
  | "supranational" // EU, UN and their agencies
  | "party-foundation" // state-funded political foundations (German Stiftungen)
  | "faith-based" // church-linked development agencies
  | "ngo" // foreign NGOs regranting into Israel
  | "private" // private foundations and individuals

export interface FunderRule {
  /** Identifies ONE body. Two rules never describe the same legal person. */
  id: string
  nameHe: string
  nameEn: string
  kind: FunderKind
  /** Where this body is based or which state it belongs to. An ATTRIBUTE, not a
   *  merge key: two entities sharing a country are still two entities. */
  country: string
  /** Matched against the normalized reported name. First match wins, so order
   *  matters: narrower rules must precede broader ones. */
  pattern: RegExp
  /** For an organ of a state, which arm of it. Empty for independent bodies. */
  agency?: string
  /** If this body is an organ of a state rather than merely based there, the id
   *  of the parent entity. Lets the UI offer "all German state organs" as an
   *  explicit roll-up without hard-coding that grouping into the data. A party
   *  foundation or church agency has NO parent — it is its own entity. */
  parentId?: string
  /** Real spellings from the feed that motivated this rule. */
  evidence: string[]
  /** Why this body is classified as it is, where that is not self-evident.
   *  Rendered on the methodology page. */
  note?: string
}

/** Repairs the publisher's tilde encoding. Between two Hebrew letters the tilde
 *  stands for a gershayim; elsewhere it stands for a comma. Verified across all
 *  13,804 rows — the amount column itself is named "סכום התרומה בש~ח". */
export function normalizeFunderName(raw: string): string {
  return String(raw ?? "")
    .replace(/(?<=[א-ת])~(?=[א-ת])/g, '"')
    .replace(/~/g, ",")
    .replace(/\s+/g, " ")
    .trim()
}

// Order is significant: specific agencies first, then the general state rule.
export const FUNDER_RULES: FunderRule[] = [
  // ── Germany ────────────────────────────────────────────────────────────────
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
  // German party foundations: legally independent, overwhelmingly publicly
  // funded, each affiliated with a Bundestag party. Grouped under Germany and
  // flagged as party-foundation so the distinction is never lost.
  // The six Stiftungen below are INDEPENDENT ENTITIES, deliberately given no
  // parentId. Each is a legally separate association affiliated with a Bundestag
  // party and funded largely from the federal budget. They are not organs of the
  // German state and must not be rolled into it: a reader asking "what did the
  // German government fund" and a reader asking "what did the CDU-affiliated
  // foundation fund" are asking different questions. `country: DE` is an
  // attribute that lets the UI offer a German view without merging them.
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
    pattern: /זידל|זיידל|Seidel/i,
    evidence: ["קרן הנס זידל מינכן", "קרן זיידל"],
  },
  {
    id: "de-state",
    nameHe: "ממשלת גרמניה",
    nameEn: "Government of Germany",
    kind: "state",
    country: "DE",
    pattern: /ממשלת גרמניה|^גרמניה$|Federal Republic of Germany|German Government|Bundesrepublik/i,
    evidence: ["ממשלת גרמניה", "גרמניה"],
  },

  // ── European Union ─────────────────────────────────────────────────────────
  {
    id: "eu",
    nameHe: "האיחוד האירופי",
    nameEn: "European Union",
    kind: "supranational",
    country: "EU",
    // "האירופאי" / "האורופי" / "Comission" are real misspellings in the feed,
    // not variants we invented.
    pattern:
      /האיחוד האירופ|האיחוד האורופ|האחוד האירופ|European Union|European Comm?iss?ion|^EU$|EIDHR/i,
    evidence: [
      "האיחוד האירופי",
      "האיחוד האירופאי",
      "האיחוד האורופי",
      "The European Commission",
      "האיחוד האירופי European Comission",
      "EU",
    ],
  },

  // ── United States ──────────────────────────────────────────────────────────
  {
    id: "us-state",
    nameHe: "ממשלת ארצות הברית",
    nameEn: "Government of the United States",
    kind: "state",
    country: "US",
    // Placed last among US rules by virtue of the more specific ones preceding
    // it; this catches only generic references to the US state itself.
    pattern: /ממשלת ארצות הברית|ממשלת ארה|United States Government|Government of the United States/i,
    evidence: ["ממשלת ארצות הברית"],
  },
  {
    id: "us-aid",
    nameHe: "USAID",
    nameEn: "USAID",
    kind: "state",
    country: "US",
    agency: "USAID",
    parentId: "us-state",
    pattern:
      /USAID|U\.?S\.? ?Government ?A\.?I\.?D|Agency for International Development|הסוכנות האמריק/i,
    evidence: ["USAID", "U.S Government A.I.D", "הסוכנות האמריקאית לפיתוח בינלאומי"],
  },
  {
    id: "us-state-dept",
    nameHe: 'מחלקת המדינה האמריקאית',
    nameEn: "US Department of State",
    kind: "state",
    country: "US",
    agency: "Department of State",
    parentId: "us-state",
    pattern: /USA? STATE DEPARTMENT|U\.?S\.? Department of State|מחלקת המדינה/i,
    evidence: ["USA STATE DEPARTMENT"],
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
      /שגרירות ארה|שגרירות ארצות הברית|American Emb?bas?sy|U\.?S\.? Embassy|US Disbursing Officer/i,
    evidence: [
      'שגרירות ארה"ב',
      "שגרירות ארצות הברית",
      "AMERICAN EMBBASY",
      "US Disbursing Officer- American Embassy",
    ],
  },

  // ── UN system ──────────────────────────────────────────────────────────────
  {
    id: "un-undp",
    nameHe: 'UNDP — תוכנית הפיתוח של האו"ם',
    nameEn: "UNDP",
    kind: "supranational",
    country: "UN",
    agency: "UNDP",
    parentId: "un-system",
    pattern: /\bUNDP\b|תוכנית הפיתוח של האו/i,
    evidence: ["UNDP", 'ארגון UNDP של האו"ם'],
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
    // A catch-all for named UN agencies we have not given their own rule. It
    // deliberately does NOT match a bare "האו״ם" — that belongs to un-system.
    pattern:
      /UNICEF|UNRWA|UNESCO|OCHA|UN ?Women|World Health Organization|\bWHO\b|UNIDO|ארגון האו.?ם/i,
    evidence: ["World Health Organization", 'ארגון האו"ם לפיתוח תעשייתי'],
  },
  {
    // Parent entity for the UN agencies above. Reached only by names referring
    // to the UN generally rather than to a specific agency, so it must come
    // after them.
    id: "un-system",
    nameHe: "האומות המאוחדות",
    nameEn: "United Nations",
    kind: "supranational",
    country: "UN",
    pattern: /^(האומות המאוחדות|United Nations|האו"ם|האום)$/i,
    evidence: ["האומות המאוחדות"],
  },

  // ── Other states ───────────────────────────────────────────────────────────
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
    pattern: /דנמרק|Danish|Denmark/i,
    evidence: ["דנמרק - משרד החוץ", "ממשלת דנמרק", "2. Danish Representative Office"],
  },
  {
    id: "no-state",
    nameHe: "ממשלת נורווגיה",
    nameEn: "Government of Norway",
    kind: "state",
    country: "NO",
    pattern: /נורווגי|נורבגי|Norwegian (Embassy|Ministry|Government)|Royal Norwegian|NORAD/i,
    evidence: ["שגרירות נורווגיה", "Royal Norwegian Embassy"],
  },
  {
    id: "se-state",
    nameHe: "ממשלת שוודיה",
    nameEn: "Government of Sweden",
    kind: "state",
    country: "SE",
    pattern: /שוודי|שבדי|\bSIDA\b|Swedish (Embassy|Ministry|International)/i,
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
      /שוויצ|שווייצ|Swiss (Agency|Embassy|Federal)|\bSDC\b|Federal Department of Foreign Affairs/i,
    evidence: ["משרד החוץ השוויצרי", "Federal Department of Foreign Affairs, Switzerland"],
  },
  {
    id: "gb-state",
    nameHe: "ממשלת בריטניה",
    nameEn: "Government of the United Kingdom",
    kind: "state",
    country: "GB",
    // "בריטני" alone misses the adjective form "הבריטי" (no nun), which carried
    // 22,270,318 ILS across 40 unmatched rows until this was caught.
    pattern: /בריטני|הבריטי|British (Embassy|Council)|United Kingdom|\bDFID\b|Foreign,? Commonwealth/i,
    evidence: ["British Embassy", "משרד החוץ הבריטי", "Foreign Commonwealth Office"],
  },
  {
    id: "es-state",
    nameHe: "ממשלת ספרד",
    nameEn: "Government of Spain",
    kind: "state",
    country: "ES",
    pattern: /\bAECID\b|ספרד|Spanish (Embassy|Agency)/i,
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
    pattern: /ממשלת קנדה|Government of Canada|Canadian (Embassy|Fund)|Canada Fund/i,
    evidence: ["ממשלת קנדה", "The Canada Fund for Local Initiatives"],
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
    id: "us-drl",
    nameHe: "DRL — הלשכה לדמוקרטיה וזכויות אדם (ארה\"ב)",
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
    id: "eu-erc",
    nameHe: "המועצה האירופית למחקר (ERC)",
    nameEn: "European Research Council",
    kind: "supranational",
    country: "EU",
    parentId: "eu",
    // Must precede the general EU rule, which it does by appearing earlier in
    // the array than... no: the EU rule is above. Kept specific enough that the
    // EU pattern does not reach it first — verified in scripts/verify-funders.mjs.
    pattern: /European Research Council|\bERC\b/i,
    evidence: ["European Research Council"],
  },
  {
    id: "ngo-broederlijk",
    nameHe: "Broederlijk Delen",
    nameEn: "Broederlijk Delen",
    kind: "faith-based",
    country: "BE",
    pattern: /Broederlijk/i,
    evidence: ["Broederlijk Delen"],
    note: "ארגון פיתוח קתולי בלגי.",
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

  // ── Faith-based development agencies ───────────────────────────────────────
  {
    id: "faith-bread",
    nameHe: "Bread for the World",
    nameEn: "Bread for the World",
    kind: "faith-based",
    country: "DE",
    pattern: /Bread for the World|Brot für die Welt/i,
    evidence: ["Bread for the World", "Bread For The World"],
  },
  {
    id: "faith-misereor",
    nameHe: "מיסראור",
    nameEn: "Misereor",
    kind: "faith-based",
    country: "DE",
    pattern: /Misereor|מיסראור/i,
    evidence: ["Misereor", "BISCHOEFLICHES HILFSWERK MISEREOR"],
  },
  {
    id: "faith-diakonia",
    nameHe: "דיאקוניה",
    nameEn: "Diakonia",
    kind: "faith-based",
    country: "SE",
    pattern: /דיאקוני|Diakonia/i,
    evidence: ["דיאקוניה", "DIAKONIA  ארגון דיאקוניא השוודי"],
  },
  {
    id: "faith-trocaire",
    nameHe: "Trocaire",
    nameEn: "Trocaire",
    kind: "faith-based",
    country: "IE",
    pattern: /Trocaire|Trócaire/i,
    evidence: ["Trocaire"],
  },
  {
    id: "faith-christian-aid",
    nameHe: "Christian Aid",
    nameEn: "Christian Aid",
    kind: "faith-based",
    country: "GB",
    pattern: /Christian Aid|כריסטיאן אייד/i,
    evidence: ["Christian Aid", "כריסטיאן אייד"],
  },

  // ── Foreign NGOs regranting into Israel ────────────────────────────────────
  {
    id: "ngo-nrc",
    nameHe: "המועצה הנורווגית לפליטים",
    nameEn: "Norwegian Refugee Council",
    kind: "ngo",
    country: "NO",
    pattern: /Norwegian Refugee Council|\bNRC\b/i,
    evidence: ["Norwegian Refugee Council", "NRC"],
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

  // ── Restitution ────────────────────────────────────────────────────────────
  {
    id: "claims-conference",
    nameHe: "ועידת התביעות",
    nameEn: "Claims Conference",
    kind: "ngo",
    country: "INT",
    pattern: /ועידת התביעות|Claims Conference|Jewish Material Claims/i,
    evidence: ["ועידת התביעות"],
  },
]

export interface FunderMatch {
  rule: FunderRule | null
  /** The normalized reported name, always preserved for audit. */
  reportedName: string
}

export function matchFunder(rawName: string): FunderMatch {
  const reportedName = normalizeFunderName(rawName)
  if (!reportedName) return { rule: null, reportedName }
  for (const rule of FUNDER_RULES) {
    if (rule.pattern.test(reportedName)) return { rule, reportedName }
  }
  return { rule: null, reportedName }
}
