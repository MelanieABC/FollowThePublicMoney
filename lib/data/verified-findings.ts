// The findings the dashboard leads with — each one measured, sourced, and
// stated at the level the evidence actually supports.
//
// RULES THIS FILE ENFORCES ON ITSELF:
//   - Every number carries the query that produced it, so a reader can re-run it.
//   - Where a primary source contradicts the Israeli filing, both are shown.
//   - Where the data cannot settle a question, the finding says so in the text
//     rather than implying an answer. A finding that needs a caveat to be honest
//     carries the caveat as a field, not as small print.
//   - No finding asserts intent. "Reported X, the funder's own record says Y" is
//     publishable; "X concealed Y" is not.

export type FindingConfidence =
  /** Two independent official sources agree, or a primary source settles it. */
  | "verified"
  /** Measured from one official source; the arithmetic is not in question. */
  | "measured"
  /** A pattern worth showing, where the cause is genuinely open. */
  | "open-question"

export interface VerifiedFinding {
  id: string
  titleHe: string
  titleEn: string
  /** The single number that carries the finding. */
  headline: { value: number; unit: "ILS" | "EUR" | "count" | "percent" }
  bodyHe: string
  bodyEn: string
  confidence: FindingConfidence
  /** What this finding does NOT establish. Rendered, never hidden. */
  caveatHe?: string
  caveatEn?: string
  sources: Array<{ label: string; url?: string }>
  /** How to reproduce the number. */
  method: string
}

const SNAPSHOT = "צילום 2026-09-21, 13,804 שורות"
const DONATIONS_URL =
  "https://data.gov.il/dataset/c5ac01fb-c7ef-4e5e-ba81-e9e11c6f7bd9/resource/35cb40b5-3f13-4bca-9ce2-488085913107"

export const VERIFIED_FINDINGS: VerifiedFinding[] = [
  {
    id: "zerow-discrepancy",
    titleHe: "שורה אחת, פער של פי 5,000 מול המקור האירופי",
    titleEn: "One row, a 5,000-fold gap against the EU's own record",
    headline: { value: 2_465_183_984, unit: "ILS" },
    confidence: "verified",
    bodyHe:
      'עמותת "רובין פוד" (ע"ר 580638856) דיווחה על 2,465,183,984 ₪ מהאיחוד האירופי עבור ' +
      "פרויקט ZeroW ב-2022 — 23% מכלל הסכומים במאגר כולו.\n\n" +
      "מאגר CORDIS הרשמי מתעד את אותו מענק (101036388) ואת אותה עמותה: €125,375.\n\n" +
      "המרנו כל שורה חזרה ליורו לפי שער ההמרה הרשום בשורה עצמה, לא לפי שער חיצוני:\n" +
      "· 239,862 ₪ בשער 3.96 = €60,571\n" +
      "· 157,214 ₪ בשער 4.11 = €38,252\n" +
      "· 2,465,183,984 ₪ בשער 4.07 = €605,696,311\n\n" +
      "שתי השורות הראשונות מסתכמות ב-€98,823 — 78.8% מהמענק האמיתי, כמצופה ממענק המשולם " +
      "בפעימות. השלישית גדולה פי 4,831 מהמענק כולו, ופי 50 מתקציב הפרויקט על כל 46 שותפיו " +
      "(€11,999,733).",
    bodyEn:
      'The NGO "Robin Food" (registration 580638856) reported 2,465,183,984 ILS from the European ' +
      "Union for project ZeroW in 2022 — 23% of every amount in the register.\n\n" +
      "The EU's own CORDIS record for the same grant (101036388) and the same organisation: €125,375.\n\n" +
      "Converting each row back to euro using the exchange rate recorded on that row itself, not an " +
      "external rate:\n" +
      "· 239,862 ILS at 3.96 = €60,571\n" +
      "· 157,214 ILS at 4.11 = €38,252\n" +
      "· 2,465,183,984 ILS at 4.07 = €605,696,311\n\n" +
      "The first two total €98,823 — 78.8% of the actual grant, consistent with a grant paid in " +
      "instalments. The third is 4,831 times the entire grant, and fifty times the whole project " +
      "budget across all 46 participants (€11,999,733).",
    caveatHe:
      "לא פנינו לעמותה. אין בידינו אישור או הכחשה מצדה, ואיננו קובעים שמדובר בשגיאה מכוונת.",
    caveatEn:
      "We have not contacted the NGO and have neither confirmation nor denial. We do not assert the discrepancy was deliberate.",
    sources: [
      { label: "מרשם התרומות מישות מדינית זרה, משרד המשפטים", url: DONATIONS_URL },
      { label: "CORDIS — מענק 101036388 (CC BY 4.0)", url: "https://cordis.europa.eu/project/id/101036388/en" },
    ],
    method: `סכימת השורות של רובין פוד ב-${SNAPSHOT}, מול שדה ecContribution ב-CORDIS.`,
  },

  {
    id: "official-classification-unenforced",
    titleHe: "הסיווג הרשמי אינו נאכף — יותר ממחצית השורות",
    titleEn: "The statutory classification is not enforced — over half the rows",
    headline: { value: 53.8, unit: "percent" },
    confidence: "measured",
    bodyHe:
      "החוק מחייב לסווג כל תורם לפי רשימה סגורה של שבע קטגוריות. בפועל 486 שמות תורמים " +
      "(13.5% מהשמות) מסווגים ביותר מדרך אחת — 7,428 שורות, 53.8% מהמאגר, 2,039,236,287 ₪.\n\n" +
      "ב-181 מהמקרים אותה עמותה עצמה סיווגה את אותו תורם אחרת בדיווחים שונים. " +
      'משרד החוץ השוויצרי, למשל, מופיע תחת ארבעה סיווגים שונים מאותו מדווח.\n\n' +
      'שגרירות ארה"ב — ישות אחת עם מעמד משפטי אחד — מסווגת ב-230 דיווחיה בחמש דרכים, ' +
      'ביניהן "רשות מקומית".',
    bodyEn:
      "The law requires each funder to be classified against a closed list of seven categories. " +
      "In practice 486 donor names (13.5%) carry more than one classification — 7,428 rows, " +
      "53.8% of the register, 2,039,236,287 ILS.\n\n" +
      "In 181 cases the same NGO classified the same funder differently across its own filings. " +
      "The Swiss foreign ministry appears under four different categories from a single filer.\n\n" +
      "The US Embassy — one entity with one legal status — is classified five ways across its 230 " +
      'rows, including as a "local authority".',
    caveatHe:
      "המשמעות המעשית: אי אפשר להסתמך על העמודה הזו לסינון או לצבירה. היא כן מודדת עד כמה הרשימה הסגורה נאכפת.",
    caveatEn:
      "The practical consequence: this column cannot anchor filtering or aggregation. It does measure how unevenly the closed list is applied.",
    sources: [{ label: "מרשם התרומות מישות מדינית זרה", url: DONATIONS_URL }],
    method: `ספירת ערכים ייחודיים בעמודת הסיווג לכל שם תורם, ${SNAPSHOT}.`,
  },

  {
    id: "funder-fragmentation",
    titleHe: "3,587 שמות תורמים מתארים כמה עשרות גופים",
    titleEn: "3,587 donor names describe a few dozen bodies",
    headline: { value: 3587, unit: "count" },
    confidence: "measured",
    bodyHe:
      "ממשלת גרמניה מופיעה תחת 11 כתיבים; האיחוד האירופי תחת 73; שגרירות ארה\"ב תחת 67. " +
      "כל עוד הם נספרים בנפרד, אף קורא לא יכול לראות כמה כסף הגיע מכל מדינה.\n\n" +
      "איחדנו 3,587 כתיבים ל-43 ישויות המכסות 88.6% מהסכום. כל כלל איחוד הוא ביטוי חיפוש " +
      "מפורש שניתן להריץ ולבדוק — לא ניחוש ולא דמיון בין מחרוזות.\n\n" +
      "כתיבים שגויים במקור נכללו במפורש: AMERICAN EMBBASY (56,359,359 ₪ בשורה אחת), " +
      '"מדית קטר", "האיחוד האורופי".',
    bodyEn:
      "The German government appears under 11 spellings, the EU under 73, the US Embassy under 67. " +
      "As long as they are counted separately, no reader can see how much came from any one state.\n\n" +
      "We unified 3,587 spellings into 43 entities covering 88.6% of the total. Every rule is an " +
      "explicit search expression anyone can run — not a guess, not string similarity.\n\n" +
      "Source misspellings are matched deliberately: AMERICAN EMBBASY (56,359,359 ILS in a single " +
      'row), "מדית קטר", "האיחוד האורופי".',
    caveatHe:
      "איחוד הוא לפי גוף, לא לפי מדינה. קרן היינריך בל ו-Bread for the World שתיהן גרמניות ונשארות ישויות נפרדות — " +
      "האחת קרן מפלגתית, השנייה ארגון כנסייתי. 11.4% מהסכום נותר לא מאוחד ומוצג ככזה.",
    caveatEn:
      "Unification is by body, not by country. The Heinrich Böll Stiftung and Bread for the World are both German and remain separate entities — one a party foundation, the other a church agency. 11.4% of the total remains unmatched and is shown as such.",
    sources: [{ label: "מרשם התרומות מישות מדינית זרה", url: DONATIONS_URL }],
    method: "lib/data/funder-unification.ts — 43 כללים, כל אחד עם הכתיבים שהניעו אותו.",
  },

  {
    id: "advocacy-not-dual-funded",
    titleHe: "ארגוני הסנגור אינם מקבלים תמיכה ממשלתית ישראלית",
    titleEn: "Advocacy NGOs do not receive Israeli government support",
    headline: { value: 10, unit: "count" },
    confidence: "verified",
    bodyHe:
      "בדקנו 15 מהעמותות הגדולות במימון זר מול מאגר התמיכות הממשלתיות. " +
      "10 מהן — בצלם, יש דין, גישה, המוקד להגנת הפרט, הוועד נגד עינויים, רופאים לזכויות אדם, " +
      "לוחמים לשלום ואחרות — מקבלות אפס תמיכה ממשלתית ישראלית.\n\n" +
      "מי שכן מקבל משני המקורות: הקרן לרווחת נפגעי השואה (1.14 מיליארד ₪ מאושר, פיצויי שואה), " +
      "שני מועדוני כדורגל ערביים, ומכון ליאו בק.",
    bodyEn:
      "We checked 15 of the largest foreign-funded NGOs against the government support register. " +
      "Ten — B'Tselem, Yesh Din, Gisha, HaMoked, the Public Committee Against Torture, Physicians " +
      "for Human Rights, Combatants for Peace and others — receive zero Israeli government support.\n\n" +
      "Those funded from both sides: the Holocaust Survivors' Welfare Fund (1.14bn ILS approved, " +
      "restitution), two Arab-town football clubs, and the Leo Baeck Institute.",
    caveatHe:
      "בדיקה של 15 עמותות, לא של כל 514. היא מפריכה טענה גורפת אך אינה מוכיחה את ההפך לכל עמותה.",
    caveatEn:
      "A check of 15 NGOs, not all 514. It refutes a sweeping claim; it does not prove the converse for every NGO.",
    sources: [
      { label: "מרשם התרומות מישות מדינית זרה", url: DONATIONS_URL },
      { label: "מפתח התקציב — raw_supports", url: "https://next.obudget.org" },
    ],
    method: "הצלבה לפי מספר עמותה מול raw_supports במפתח התקציב.",
  },

  {
    id: "eu-payments-outside-register",
    titleHe: "המרשם מכסה פחות מאחוז מהכסף האירופי שנכנס לישראל",
    titleEn: "The register covers under 1% of the EU money entering Israel",
    // The honest headline is the NGO slice, not the full gap. Leading with
    // €252M would imply a transparency failure of that size; measured, the
    // portion belonging to bodies with a filing duty is €906,654 in 2023.
    headline: { value: 906_654, unit: "EUR" },
    confidence: "open-question",
    bodyHe:
      "האיחוד האירופי מפרסם את רשימת מקבלי כספיו, כולל מספר זהות ישראלי — מה שמאפשר " +
      "הצלבה מדויקת ולא התאמת שמות. ב-2023 שילם ל-414 גופים בישראל €277,748,943, " +
      "וב-2024 ל-298 גופים €237,400,415.\n\n" +
      "מתוך €252,250,611 שאינם מופיעים במרשם התרומות הישראלי (2023), פילחנו לפי סוג הגוף:\n" +
      "· 83.5% — 15 אוניברסיטאות ומוסדות מחקר (תל אביב €51.6M, העברית €50.2M, ויצמן €49.9M, " +
      "הטכניון €31.5M)\n" +
      "· 15.3% — 40 חברות בע\"מ, בעיקר מענקי חדשנות\n" +
      "· 0.8% — מרחבי מספרים אחרים\n" +
      "· **0.4% — שתי עמותות בלבד, €906,654**\n\n" +
      "ב-2024 אותו דפוס: 0.2% בלבד (שלוש עמותות, €317,868).\n\n" +
      "כלומר המרשם אינו מכסה את רוב הכסף הציבורי האירופי שנכנס לישראל — לא בגלל " +
      "אי-דיווח, אלא מפני שרוב הכסף הזה אינו בתחולתו.",
    bodyEn:
      "The EU publishes its own recipient list including an Israeli entity number, which makes an " +
      "exact join possible rather than name matching. In 2023 it paid €277,748,943 to 414 bodies " +
      "in Israel; in 2024, €237,400,415 to 298.\n\n" +
      "Of the €252,250,611 absent from the Israeli register in 2023, split by type of recipient:\n" +
      "· 83.5% — 15 universities and research institutes (Tel Aviv €51.6M, Hebrew University " +
      "€50.2M, Weizmann €49.9M, Technion €31.5M)\n" +
      "· 15.3% — 40 limited companies, mostly innovation grants\n" +
      "· 0.8% — other id ranges\n" +
      "· **0.4% — just two NGOs, €906,654**\n\n" +
      "2024 shows the same pattern: 0.2% (three NGOs, €317,868).\n\n" +
      "So the register does not cover most European public money entering Israel — not because of " +
      "non-filing, but because most of that money falls outside its scope.",
    caveatHe:
      "הפער אינו הפרה, ואין לקרוא אותו כ-€252 מיליון שהוסתרו. מענקי Horizon לאוניברסיטאות " +
      "ומענקי חדשנות לחברות אינם 'תרומה מישות מדינית זרה' כהגדרתה בחוק, וחברות בע\"מ אינן " +
      "חייבות בדיווח כלל. הממצא הוא על גבולות המרשם. גם שלוש-חמש העמותות שכן בפער דורשות " +
      "בדיקה פרטנית — ייתכן הפרש עיתוי בין התחייבות אירופית לקבלה בישראל.",
    caveatEn:
      "The gap is not a breach and must not be read as €252M concealed. Horizon grants to " +
      "universities and innovation grants to companies are not a \"donation from a foreign " +
      "political entity\" under the law, and limited companies have no filing duty at all. The " +
      "finding is about the register's boundaries. Even the two to three NGOs that do appear in " +
      "the gap need individual checking — a timing difference between EU commitment and Israeli " +
      "receipt is a plausible explanation.",
    sources: [
      { label: "EU Financial Transparency System — 2023", url: "https://ec.europa.eu/budget/financial-transparency-system/" },
      { label: "מרשם התרומות מישות מדינית זרה", url: DONATIONS_URL },
    ],
    method:
      "התאמה לפי מספר מע\"מ ישראלי (IL#########) בקובץ ה-EU מול מספר עמותה במרשם — " +
      "347 מתוך 414 שורות ב-2023 (83.8%) ו-252 מתוך 298 ב-2024 (84.6%) נושאות מזהה שמיש. " +
      "הפילוח לפי סוג גוף נעשה לפי קידומת המזהה (58 עמותה, 51–56 חברה) ולפי שם הגוף. " +
      "scripts/eu-fts-crossref.mjs מריץ את כל החישוב מחדש.",
  },
]

export function findingById(id: string): VerifiedFinding | undefined {
  return VERIFIED_FINDINGS.find((f) => f.id === id)
}
