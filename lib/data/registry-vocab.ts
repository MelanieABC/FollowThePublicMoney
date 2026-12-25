// The closed lists the Israeli registers actually use — and the traps in them.
//
// STATUS: used by scripts/sector-analysis.mjs; not yet imported by the app
// (checked 2026-09-21). Any UI code that filters on NGO status or on the
// certification field must come through the helpers here — the two mistakes
// documented below both produced wrong published numbers before they were
// caught, and a hand-rolled comparison will reproduce them.
//
// Every value here was read from the live API, not from documentation. Counts
// are from a full 75,773-row sweep of the NGO registry on 2026-09-21.
//
// THE TRAP THAT MATTERS MOST:
//   `סטטוס עמותה` has SEVENTEEN values, and two of them mean "alive":
//     רשומה  38,299
//     פעילה   1,658
//   Filtering on `פעילה` alone silently drops 96% of live NGOs. The same
//   duplication runs through the whole field — נמחקה/מחוקה, and four separate
//   spellings of voluntary liquidation. Never compare this field with `===`
//   against a single literal; always go through the helpers below.

/** Verbatim as the API returns them, including the publisher's tilde encoding.
 *  Do not "clean" these strings — they are match keys. */
export const NGO_STATUS_VALUES = {
  // Alive, in two flavours the registrar uses interchangeably.
  רשומה: 38299,
  פעילה: 1658,
  // Gone.
  נמחקה: 33509,
  מחוקה: 77,
  // Wound up voluntarily — four spellings of one concept.
  "פורקה מרצון": 1354,
  "בהליכי פירוק מרצון": 189,
  "מחוסלת מרצון": 141,
  "בפרוק מרצון": 50,
  // Wound up by a court.
  "ניתן צו פירוק על ידי בית משפט": 254,
  "בפרוק ע~י בימ~ש": 11,
  "הוגשה בקשת פירוק לבית משפט": 27,
  "פירוק זמני": 5,
  "כונס נכסים": 1,
  // Merged out of existence.
  "חיסול עקב מיזוג": 58,
  "מחוסלת עקב מיזוג": 6,
  // In motion.
  "בתהליכי רישום": 121,
  החייאה: 13,
} as const

export type NgoStatus = keyof typeof NGO_STATUS_VALUES

/** The two codes that both mean the NGO exists and is registered. */
export const NGO_STATUS_ALIVE: readonly string[] = ["רשומה", "פעילה"]

/** Struck from the register. */
export const NGO_STATUS_DELETED: readonly string[] = ["נמחקה", "מחוקה"]

/** Wound up, whether by choice, by court order, or by merger. Kept as one set
 *  because the distinction between the spellings is registrar bookkeeping, not
 *  a difference in what happened. */
export const NGO_STATUS_WOUND_UP: readonly string[] = [
  "פורקה מרצון",
  "בהליכי פירוק מרצון",
  "מחוסלת מרצון",
  "בפרוק מרצון",
  "ניתן צו פירוק על ידי בית משפט",
  "בפרוק ע~י בימ~ש",
  "הוגשה בקשת פירוק לבית משפט",
  "פירוק זמני",
  "כונס נכסים",
  "חיסול עקב מיזוג",
  "מחוסלת עקב מיזוג",
]

/** Under a court-ordered or court-supervised winding up specifically — the
 *  subset that is newsworthy when the entity is also receiving foreign money. */
export const NGO_STATUS_COURT_LIQUIDATION: readonly string[] = [
  "ניתן צו פירוק על ידי בית משפט",
  "בפרוק ע~י בימ~ש",
  "הוגשה בקשת פירוק לבית משפט",
  "פירוק זמני",
  "כונס נכסים",
]

export const isAlive = (s: unknown) => NGO_STATUS_ALIVE.includes(String(s ?? "").trim())
export const isDeleted = (s: unknown) => NGO_STATUS_DELETED.includes(String(s ?? "").trim())
export const isWoundUp = (s: unknown) => NGO_STATUS_WOUND_UP.includes(String(s ?? "").trim())
export const isCourtLiquidation = (s: unknown) =>
  NGO_STATUS_COURT_LIQUIDATION.includes(String(s ?? "").trim())

// ─────────────────────────────────────────────────────────────────────────────
// Sector classification — 16 values, closed list, exact counts over all 75,773.
// The tilde stands for a comma here: "חינוך~ השכלה" is "חינוך, השכלה".
// ─────────────────────────────────────────────────────────────────────────────
export const NGO_SECTORS = {
  דת: 17848,
  "חינוך~ השכלה והכשרה מקצועית": 16487,
  "שירותי רווחה": 15434,
  "קהילה וחברה": 5727,
  ספורט: 4525,
  "תרבות או אמנות": 4051,
  "בריאות או הצלת חיים": 2983,
  "מורשת או הנצחה": 1776,
  "שיכון ופיתוח עירוני": 1765,
  "מחקר~ מדע וטכנולוגיה": 1505,
  "ארגוני סנגור~ שינוי חברתי ופוליטי": 1214,
  "סביבה ובעלי חיים": 931,
  "איגודים מקצועיים": 630,
  "קשרים בינלאומיים": 522,
  "התנדבות וקרנות פילנטרופיות": 239,
} as const

/** The advocacy universe: the sectors whose work is, by the registrar's own
 *  classification, aimed at influencing policy or public opinion. 1,736 NGOs
 *  of 75,773 — about 2.3%. */
export const ADVOCACY_SECTORS: readonly string[] = [
  "ארגוני סנגור~ שינוי חברתי ופוליטי",
  "קשרים בינלאומיים",
]

// ─────────────────────────────────────────────────────────────────────────────
// Proper-management certification. Six values; only two are adverse.
// ─────────────────────────────────────────────────────────────────────────────
export const CERTIFICATION_VALUES = [
  "נחתם אישור",
  "אין אישור",
  "בבדיקה מקצועית",
  "מסורב",
  "מבוטל",
  "בטיפול",
] as const

/** A refusal or a cancellation is a decision against the NGO.
 *  "אין אישור" is NOT — it usually means no application was filed, and rows
 *  exist for years nobody could have applied for yet (the series runs to 2027).
 *  Treating it as failure produced 115 false positives where the real count
 *  of adverse decisions among foreign-funded NGOs is 53. */
export const ADVERSE_CERTIFICATION: readonly string[] = ["מסורב", "מבוטל"]

export const isAdverseCertification = (v: unknown) =>
  ADVERSE_CERTIFICATION.includes(String(v ?? "").trim())

// ─────────────────────────────────────────────────────────────────────────────
// Entity number namespaces. Never join across these on a bare id.
// ─────────────────────────────────────────────────────────────────────────────
export type EntityNamespace = "ngo" | "company" | "partnership" | "endowment" | "other"

export function entityNamespace(id: unknown): EntityNamespace {
  const s = String(id ?? "").trim()
  if (/^58/.test(s)) return "ngo"
  if (/^5[1-2]/.test(s)) return "company" // includes חל"צ
  if (/^53/.test(s)) return "partnership"
  if (/^59/.test(s)) return "endowment"
  return "other"
}

/** Registers store the same logical key as numeric in one table and text in
 *  another (עמותות is numeric, ניהול תקין is text). Route every key through
 *  this before comparing. */
export const entityKey = (id: unknown) => String(id ?? "").trim()

// ─────────────────────────────────────────────────────────────────────────────
// Fields whose names promise more than the data delivers. Checked, not assumed.
// ─────────────────────────────────────────────────────────────────────────────
export const UNRELIABLE_FIELDS = [
  {
    dataset: "רשם החברות",
    field: "חברה ממשלתית",
    problem: "רק ערך אחד 'כן' מתוך 24,000 שורות שנדגמו. אינו מזהה חברות ממשלתיות בפועל.",
  },
  {
    dataset: "pr2018 — פירוקים",
    field: "סיבת סגירה",
    problem: "מתעד את אופן סגירת התיק, לא את סיבת הפירוק. השם מבטיח סיבה ומספק תוצאה.",
  },
  {
    dataset: "עמותות רשומות",
    field: "שם עמותה באנגלית",
    problem: "99% ריק — לא ניתן להסתמך עליו להתאמה מול מקורות לועזיים.",
  },
  {
    dataset: "עמותות רשומות",
    field: "סך הוצאות העמותה",
    problem: "כמעט ללא ערכי null, אך רבים מהם 0 ממשי. אפס אינו 'דווח אפס'.",
  },
  {
    dataset: "הקדשות",
    field: "סטטווס תיק",
    problem: "100% מהערכים 'פעיל' — שדה ללא שונות, חסר תועלת לסינון. (השגיאה בשם השדה במקור.)",
  },
  {
    dataset: "ica-changes",
    field: "כלל הטבלה כהיסטוריה",
    problem: "חלון מתגלגל של 2025–2026 בלבד. אין ארכיון שינויי שם היסטורי.",
  },
] as const
