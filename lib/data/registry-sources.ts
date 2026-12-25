// The Israeli public registers we cross-reference, and what each one can and
// cannot answer.
//
// STATUS: reference only — nothing imports this yet (checked 2026-09-21). It
// documents what each register holds and, more importantly, what it does NOT
// support, so a claim never gets built on a field that cannot carry it. Wire it
// into the methodology page rather than restating these limits there by hand.
//
// All of these are Ministry of Justice / government open data on data.gov.il,
// joined on the 9-digit entity number (מספר עמותה / מספר חברה). Measured join
// coverage from the foreign-donations register: 505 of 514 entities resolve in
// the NGO registry (~98%).
//
// A WARNING THAT COST US A WRONG FINDING ONCE:
//   Field names promise more than the values deliver. In אישור ניהול תקין the
//   value "אין אישור" does NOT mean the certificate was withheld — it usually
//   means no application was filed that year, and rows exist for future years
//   (2027) that no one could have filed for yet. Counting it as a failure
//   produced 115 "NGOs that lost certification"; the real number, counting only
//   the adverse decisions מסורב and מבוטל, is 53. Read the value distribution
//   before reading meaning into a field.

export interface RegistrySource {
  id: string
  resourceId: string
  nameHe: string
  nameEn: string
  rows: number
  /** Field holding the 9-digit entity number, and its storage type. The same
   *  logical key is numeric in some resources and text in others, which breaks
   *  naive joins — always coerce to string before matching. */
  joinField: string
  joinType: "numeric" | "text"
  updateFrequency: "Day" | "Week" | "Month" | "Quarter" | "Year" | "NotConstant"
  license: string
  /** What this register can actually establish. */
  answers: string
  /** What it cannot, so no one builds a claim it will not support. */
  cannotAnswer?: string
}

const DATA_GOV_BASE = "https://data.gov.il/api/3/action/datastore_search"

export function registryUrl(resourceId: string, limit = 1000, offset = 0): string {
  return `${DATA_GOV_BASE}?resource_id=${resourceId}&limit=${limit}&offset=${offset}`
}

export const REGISTRY_SOURCES: RegistrySource[] = [
  {
    id: "foreign-donations",
    resourceId: "35cb40b5-3f13-4bca-9ce2-488085913107",
    nameHe: "תרומות מישות מדינית זרה",
    nameEn: "Donations from foreign political entities",
    rows: 13804,
    joinField: "מספר עמותה",
    joinType: "numeric",
    updateFrequency: "Week",
    license: "other-open",
    answers:
      "מי דיווח על קבלת כסף מגוף מדיני זר, כמה, ממי, ולאיזו מטרה — 2012 עד היום, 514 עמותות.",
    cannotAnswer:
      "מה קרה לכסף אחרי שהתקבל. המאגר מתעד כניסה בלבד. גופים ללא חובת דיווח (קק\"ל, הסוכנות היהודית, רשויות מקומיות) אינם מופיעים כלל — היעדרם אינו ראיה להיעדר כסף.",
  },
  {
    id: "ngo-registry",
    resourceId: "be5b7935-3922-45d4-9638-08871b17ec95",
    nameHe: "עמותות רשומות",
    nameEn: "Registered NGOs",
    rows: 75773,
    joinField: "מספר עמותה",
    joinType: "numeric",
    updateFrequency: "Week",
    license: "other-open",
    answers:
      "פרופיל העמותה: סטטוס, שנת רישום, סיווג פעילות ענפי, מטרות, מחזור כספי והוצאות, מספר עובדים ומתנדבים.",
    cannotAnswer:
      "מגמה פיננסית. יש שורה אחת לכל עמותה עם נתוני השנה המדווחת האחרונה בלבד — אי אפשר לבנות ממנה סדרה עתית.",
  },
  {
    id: "proper-management",
    resourceId: "cb12ac14-7429-4268-bc03-460f48157858",
    nameHe: "אישור ניהול תקין",
    nameEn: "Proper management certification",
    rows: 335812,
    joinField: "מספר עמותה",
    joinType: "text",
    updateFrequency: "Week",
    license: "other-open",
    answers:
      "היסטוריית אישורי ניהול תקין שנה אחר שנה, 2012 ואילך. המקור היחיד שמאפשר לראות החלטה רגולטורית שלילית לאורך זמן.",
    cannotAnswer:
      'למה האישור נשלל. שדה "האם יש אישור" מכיל חמישה ערכים: נחתם אישור, אין אישור, בבדיקה מקצועית, מסורב, מבוטל. רק מסורב ומבוטל הם החלטה שלילית — "אין אישור" פירושו ברוב המקרים שלא הוגשה בקשה.',
  },
  {
    id: "estates-committee",
    resourceId: "891ae797-bc4e-4222-ad91-eaeb8e765700",
    nameHe: "ועדת העזבונות",
    nameEn: "Estates Committee allocations",
    rows: 8185,
    joinField: "מזהה מוסד מבקש",
    joinType: "text",
    updateFrequency: "Week",
    license: "cc-by",
    answers:
      "כספי עיזבונות של המדינה שהוקצו למוסדות ציבור: סכום מבוקש, סכום ששולם, מטרת ההקצבה, תיאור הפרויקט ומיקומו.",
    cannotAnswer: "תשלומים בפועל מעבר לסכום שאושר — השדה הוא סכום לתשלום לאחר אישור, לא אישור ביצוע.",
  },
  {
    id: "public-benefit-companies",
    resourceId: "85e40960-5426-4f4c-874f-2d1ec1b94609",
    nameHe: "חברות לתועלת הציבור (חל\"צ)",
    nameEn: "Public benefit companies",
    rows: 1500,
    joinField: "מספר חלצ",
    joinType: "numeric",
    updateFrequency: "Week",
    license: "other-open",
    answers: "חל\"צים רשומים. מספרי החברה מתחילים ב-51.",
    cannotAnswer:
      "אינו נחוץ כטבלת join נפרדת — מרשם העמותות מכיל גם חל\"צים למרות שמו. בנוסף, עודכן לאחרונה ב-2023-12-07, כמעט שלוש שנים אחורה.",
  },
  {
    id: "companies-registry",
    resourceId: "f004176c-b85f-4542-8901-7b3176f9a054",
    nameHe: "רשם החברות",
    nameEn: "Companies registry",
    rows: 731237,
    joinField: "מספר חברה",
    joinType: "numeric",
    updateFrequency: "Day",
    license: "other-open",
    answers:
      "כל החברות הרשומות: סטטוס, סוג תאגיד, מטרה, תאריך התאגדות, האם חברה ממשלתית, האם מפרה, שנת הדוח השנתי האחרון שהוגש.",
  },
]

export function findRegistrySource(id: string): RegistrySource | undefined {
  return REGISTRY_SOURCES.find((s) => s.id === id)
}

/** The adverse decisions in אישור ניהול תקין. Anything outside this set —
 *  notably "אין אישור" — is NOT evidence of a regulatory failure. */
export const ADVERSE_CERTIFICATION_VALUES = new Set(["מסורב", "מבוטל"])

/** Entity numbers arrive as numeric in one register and text in another, and
 *  some carry stray whitespace. Always route a key through this before joining. */
export function normalizeEntityNumber(value: unknown): string {
  return String(value ?? "").trim()
}
