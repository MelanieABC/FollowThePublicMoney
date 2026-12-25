// Structural concentration in the foreign-donations dataset.
//
// STATUS: not yet wired into the UI (checked 2026-09-21) — only a probe script
// imports it. The ZeroW case it describes IS published, through
// verified-findings.ts, which carries the same figures independently. That
// duplication is the risk here: if one is corrected and the other is not they
// will disagree. Whichever gets wired into the charts should become the single
// source, and the other should read from it.
//
// Two recipients account for ~70% of the 10.7B ILS in the feed, for completely
// different reasons. Presenting them alongside ordinary NGO donations makes
// every chart unreadable: the other ~1,400 recipients collapse into invisibility.
//
// Neither is hidden. Both are shown as named, explained cards — the point is to
// let a reader see the 3.2B ILS that the rest of civil society actually received,
// not to suppress the outliers.

import type { Donation } from "./types"

export type ConcentrationReason = "suspected-reporting-error" | "restitution-programme"

export interface ConcentrationCase {
  id: string
  /** Substring matched against the recipient's reported name. */
  recipientMatch: string
  reason: ConcentrationReason
  titleHe: string
  titleEn: string
  /** What the data actually shows. Stated as fact, with no inference about intent. */
  explanationHe: string
  explanationEn: string
  /** A primary source that independently confirms or contradicts the reported
   *  figure. Present only where one was found and checked — never inferred. */
  verification?: {
    sourceHe: string
    sourceEn: string
    url: string
    /** The amount the primary source states, in its own currency. */
    statedAmountEur?: number
    note?: string
  }
}

/**
 * Both cases below are derived from the live feed (snapshot 2026-09-21,
 * 13,804 rows) and are evidenced in the dataset itself — no external claim.
 */
export const CONCENTRATION_CASES: ConcentrationCase[] = [
  {
    id: "robin-food-zerow",
    recipientMatch: "רובין פוד",
    reason: "suspected-reporting-error",
    titleHe: "שורה אחת — 23% מכלל המאגר",
    titleEn: "One row — 23% of the entire dataset",
    explanationHe:
      'עמותת "רובין פוד" דיווחה על שלוש תרומות מהאיחוד האירופי עבור אותו פרויקט (ZeroW): ' +
      "239,862 ₪ ב-2022, 157,214 ₪ ב-2023 — ו-2,465,183,984 ₪ ב-2022. " +
      "הסכום השלישי מהווה 23% מכלל הסכומים במאגר.\n\n" +
      "המקור האירופי הרשמי סותר אותו: לפי מאגר CORDIS, במענק מספר 101036388, " +
      "ROBIN FOOD מחיפה קיבלה €125,375 — כ-500,000 ₪. שתי השורות האחרות " +
      "(סה\"כ 397,076 ₪) תואמות סכום זה. יתרה מכך, התקציב האירופי לכל 51 השותפים " +
      "בפרויקט עומד על €11,999,733 (כ-48 מיליון ₪) — עדיין פי 50 פחות מהשורה שדווחה. " +
      "כלומר גם ההסבר ש\"הוזן בטעות סכום הפרויקט כולו\" אינו מסביר את הפער.\n\n" +
      "לא פנינו לעמותה ואין לנו אישור או הכחשה מצדה.",
    explanationEn:
      'The NGO "Robin Food" reported three donations from the European Union for the same project ' +
      "(ZeroW): 239,862 ILS in 2022, 157,214 ILS in 2023 — and 2,465,183,984 ILS in 2022. " +
      "The third accounts for 23% of all amounts in the dataset.\n\n" +
      "The EU's own record contradicts it: under CORDIS grant agreement 101036388, ROBIN FOOD " +
      "of Haifa received €125,375 — roughly 500,000 ILS. The other two rows (397,076 ILS " +
      "combined) match that figure. Further, the total EU contribution across all 51 project " +
      "participants is €11,999,733 (about 48M ILS) — still fifty times less than the reported " +
      "row, so even \"they entered the whole project budget\" does not explain the gap.\n\n" +
      "We have not contacted the NGO and have neither confirmation nor denial.",
    /** Primary source contradicting the reported figure. CC BY 4.0. */
    verification: {
      sourceHe: "CORDIS — מאגר הפרויקטים של האיחוד האירופי",
      sourceEn: "CORDIS — EU research projects database",
      url: "https://cordis.europa.eu/project/id/101036388/en",
      statedAmountEur: 125375,
      note: "ecContribution = 125375 עבור ROBIN FOOD, חיפה. פרויקט ZeroW, H2020, 2022-2025.",
    },
  },
  {
    id: "holocaust-survivors-fund",
    recipientMatch: "רווחת נפגעי השואה",
    reason: "restitution-programme",
    titleHe: "פיצויי שואה — 47% מכלל המאגר",
    titleEn: "Holocaust restitution — 47% of the entire dataset",
    explanationHe:
      "הקרן לרווחת נפגעי השואה (ע\"ר 580185700) קיבלה 5.04 מיליארד ₪ ב-73 דיווחים, " +
      "רובם מממשלת גרמניה (4.34 מיליארד) ומוועידת התביעות (347 מיליון). " +
      "כל הדיווחים מציינים מטרה אחת: מימון תוספת שעות סיעוד לניצולי שואה. " +
      "זוהי תוכנית פיצויים בין-מדינתית ולא תרומה לפעילות ציבורית, ולכן השוואתה לשאר התרומות מטעה.",
    explanationEn:
      "The Fund for the Welfare of Holocaust Victims (NGO 580185700) received 5.04 billion ILS across " +
      "73 reports, mostly from the German government (4.34B) and the Claims Conference (347M). " +
      "Every report states a single purpose: funding additional nursing-care hours for Holocaust " +
      "survivors. This is an inter-governmental restitution programme rather than a donation toward " +
      "public advocacy, so comparing it with the rest of the dataset is misleading.",
  },
]

export function findConcentrationCase(recipientName: string): ConcentrationCase | null {
  const name = recipientName ?? ""
  return CONCENTRATION_CASES.find((c) => name.includes(c.recipientMatch)) ?? null
}

export function isStructuralOutlier(donation: Pick<Donation, "recipientOrganization">): boolean {
  return findConcentrationCase(donation.recipientOrganization) !== null
}

/** Donations excluding the structural outliers above. This is the figure that
 *  describes foreign funding of Israeli civil society; the full figure is always
 *  shown beside it, never replaced. */
export function excludeStructuralOutliers<T extends Pick<Donation, "recipientOrganization">>(
  donations: T[]
): T[] {
  return donations.filter((d) => !isStructuralOutlier(d))
}

export interface ConcentrationSummary {
  totalAll: number
  totalExcluded: number
  totalRemaining: number
  cases: Array<{ case: ConcentrationCase; amountILS: number; rowCount: number }>
}

export function summarizeConcentration<
  T extends Pick<Donation, "recipientOrganization" | "amountILS">
>(donations: T[]): ConcentrationSummary {
  const perCase = new Map<string, { amountILS: number; rowCount: number }>()
  let totalAll = 0
  let totalExcluded = 0

  for (const d of donations) {
    totalAll += d.amountILS
    const hit = findConcentrationCase(d.recipientOrganization)
    if (!hit) continue
    totalExcluded += d.amountILS
    const acc = perCase.get(hit.id) ?? { amountILS: 0, rowCount: 0 }
    acc.amountILS += d.amountILS
    acc.rowCount += 1
    perCase.set(hit.id, acc)
  }

  return {
    totalAll,
    totalExcluded,
    totalRemaining: totalAll - totalExcluded,
    cases: CONCENTRATION_CASES.filter((c) => perCase.has(c.id)).map((c) => ({
      case: c,
      ...perCase.get(c.id)!,
    })),
  }
}
