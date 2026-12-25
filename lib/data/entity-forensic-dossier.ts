// lib/data/entity-forensic-dossier.ts
// Unified per-entity forensic dossier — combines:
//   - Regulatory status & multi-year Proper Management certification history (cb12ac14)
//   - Estates Committee allocations (891ae797)
//   - Government contracts & tender exemptions (contract_spending)
//   - Government supports (raw_supports)
//   - Foreign donations (data.gov.il 35cb40b5)
//   - Structural links (shared registered address, same CEO siblings, PBC namespace)
// Also provides a live fallback EntityProfile when Supabase is not configured or
// does not yet hold the requested 9-digit entity number.

import { fetchAllDonations } from "./donations"
import { fetchOrganizationByNumber } from "./organizations"
import {
  esc,
  queryDataGovSafe,
  queryObudgetSafe,
  withServerCache,
} from "./fetch-helpers"
import {
  entityKey,
  entityNamespace,
  isAdverseCertification,
  isAlive,
  isCourtLiquidation,
  isWoundUp,
  type EntityNamespace,
} from "./registry-vocab"
import type { EntityConnection, EntityProfile } from "./entity-graph"

export type EvidenceConfidence = "verified" | "likely" | "partial"

export interface EvidenceSourceRef {
  label: string
  labelHe: string
  url: string
  resourceId?: string
}

const PROPER_MANAGEMENT_RESOURCE = "cb12ac14-7429-4268-bc03-460f48157858"
const ESTATES_COMMITTEE_RESOURCE = "891ae797-bc4e-4222-ad91-eaeb8e765700"

export interface ForensicDossierItem {
  id: string
  category:
    | "proper_management"
    | "tender_exemptions"
    | "estates_committee"
    | "shared_address"
    | "shared_control"
    | "pbc_structure"
    | "funding_overlap"
  severity: "info" | "notable" | "adverse"
  confidence: EvidenceConfidence
  titleHe: string
  titleEn: string
  summaryHe: string
  summaryEn: string
  metricValue?: string
  alternativeExplanationHe: string
  alternativeExplanationEn: string
  sources: EvidenceSourceRef[]
}

export interface CertificationHistoryRow {
  year: number
  status: string
  isAdverse: boolean
}

export interface EntityForensicDossier {
  entityId: string
  entityNamespace: EntityNamespace
  titleHe?: string | null
  titleEn?: string | null
  foundingYear?: number | null
  officialGoals?: string | null
  classification?: string | null
  fieldOfActivity?: string | null
  ngoStatus: string | null
  isAlive: boolean
  isWoundUp: boolean
  isCourtLiquidation: boolean
  properManagementCurrent?: boolean | null
  hasArticle46: boolean
  yearlyTurnover: number | null
  ceo: string | null
  registeredAddress: string | null
  fundingBreakdown: {
    foreignDonationsILS: number
    govSupportsILS: number
    govContractsILS: number
    exemptContractsILS: number
    exemptContractsCount: number
    estatesApprovedILS: number
    estatesCount: number
  }
  topForeignDonors?: { donorId: string; name: string; country: string | null; amountILS: number; years: number[] }[]
  topGovSupporters?: { ministry: string; amountILS: number }[]
  certificationHistory: CertificationHistoryRow[]
  adverseCertificationCount: number
  sameAddressEntities: { entityId: string; name: string; ceo: string | null; turnover: number }[]
  sameCeoEntities: { entityId: string; name: string; turnover: number }[]
  evidenceItems: ForensicDossierItem[]
  computedAt: string
}

/** Extract bare 9-digit Israeli entity number from IDs like "org:580123456" or "580123456". */
export function extractNumericEntityId(rawId: string): string | null {
  const cleaned = rawId.replace(/^(org:|company:|pbc:)/, "").trim()
  return /^\d{7,10}$/.test(cleaned) ? cleaned : null
}

/**
 * Build a neutral forensic evidence dossier for any 9-digit Israeli entity ID.
 */
export async function buildEntityForensicDossier(
  rawId: string
): Promise<EntityForensicDossier | null> {
  const numId = extractNumericEntityId(rawId)
  if (!numId) return null

  return withServerCache(`entity:dossier:${numId}`, 60 * 60 * 1000, async () => {
    const safeId = esc(numId)

    const [
      gsRows,
      contractRows,
      supportRows,
      certRes,
      estatesRes,
      donations,
      orgDetails,
    ] = await Promise.all([
      queryObudgetSafe<{
        id: string
        association_title: string | null
        association_ceo: string | null
        association_yearly_turnover: number | null
        association_has_article_46: string | null
        association_proper_management: string | null
        association_status: string | null
        association_address_city: string | null
        association_address_street: string | null
        association_address_house_num: string | null
        association_field_of_activity: string | null
        association_year_established: number | null
        association_objective: string | null
      }>(
        `SELECT id, association_title, association_ceo, association_yearly_turnover,
                association_has_article_46, association_proper_management, association_status,
                association_address_city, association_address_street, association_address_house_num,
                association_field_of_activity, association_year_established, association_objective
         FROM guidestar
         WHERE id = '${safeId}'
         LIMIT 1`,
        "dossier:guidestar"
      ),
      queryObudgetSafe<{
        total_vol: number
        exempt_vol: number
        exempt_cnt: number
        order_cnt: number
      }>(
        `SELECT COALESCE(SUM(volume), 0) as total_vol,
                COALESCE(SUM(CASE WHEN exemption_reason IS NOT NULL AND exemption_reason != '' THEN volume ELSE 0 END), 0) as exempt_vol,
                SUM(CASE WHEN exemption_reason IS NOT NULL AND exemption_reason != '' THEN 1 ELSE 0 END) as exempt_cnt,
                COUNT(*) as order_cnt
         FROM contract_spending
         WHERE entity_id = '${safeId}' AND volume > 0`,
        "dossier:contracts"
      ),
      queryObudgetSafe<{ supporting_ministry: string; total_paid: number }>(
        `SELECT supporting_ministry, COALESCE(SUM(amount_paid), 0) as total_paid
         FROM raw_supports
         WHERE entity_id = '${safeId}' AND amount_paid > 0
         GROUP BY supporting_ministry
         ORDER BY total_paid DESC
         LIMIT 10`,
        "dossier:supports"
      ),
      queryDataGovSafe<Record<string, unknown>>(
        PROPER_MANAGEMENT_RESOURCE,
        { filters: { "מספר עמותה": numId }, limit: 100 },
        "dossier:cert",
        10000
      ),
      queryDataGovSafe<Record<string, unknown>>(
        ESTATES_COMMITTEE_RESOURCE,
        { filters: { "מזהה מוסד מבקש": numId }, limit: 100 },
        "dossier:estates",
        10000
      ),
      fetchAllDonations(),
      fetchOrganizationByNumber(numId),
    ])

    const gs = gsRows[0]
    const ns = entityNamespace(numId)
    const ceo = gs?.association_ceo ? String(gs.association_ceo).trim() : null
    const city = gs?.association_address_city ? String(gs.association_address_city).trim() : null
    const street = gs?.association_address_street ? String(gs.association_address_street).trim() : null
    const house = gs?.association_address_house_num ? String(gs.association_address_house_num).trim() : null
    const registeredAddress = city && street && house ? `${street} ${house}, ${city}` : city || null

    // Secondary structural lookups: same CEO siblings + same street address co-tenants
    const [sameCeoRows, sameAddrRows] = await Promise.all([
      ceo
        ? queryObudgetSafe<{ id: string; association_title: string; association_yearly_turnover: number | null }>(
            `SELECT id, association_title, association_yearly_turnover
             FROM guidestar
             WHERE association_ceo = '${esc(ceo)}' AND id != '${safeId}'
             ORDER BY association_yearly_turnover DESC NULLS LAST
             LIMIT 15`,
            "dossier:same-ceo"
          )
        : Promise.resolve([]),
      city && street && house && !/ת\.?ד\.?|תא דואר|^0+$/.test(street) && !/^0+$/.test(house)
        ? queryObudgetSafe<{
            id: string
            association_title: string
            association_ceo: string | null
            association_yearly_turnover: number | null
          }>(
            `SELECT id, association_title, association_ceo, association_yearly_turnover
             FROM guidestar
             WHERE association_address_city = '${esc(city)}'
               AND association_address_street = '${esc(street)}'
               AND association_address_house_num = '${esc(house)}'
               AND id != '${safeId}'
             ORDER BY association_yearly_turnover DESC NULLS LAST
             LIMIT 15`,
            "dossier:same-address"
          )
        : Promise.resolve([]),
    ])

    // Foreign donations for this entity
    const entityDonations = donations.filter((d) => entityKey(d.recipientOrgNumber) === numId)
    const foreignDonationsILS = entityDonations.reduce((s, d) => s + d.amountILS, 0)

    // Aggregate top foreign donors
    const donorMap = new Map<string, { donorId: string; name: string; country: string | null; amountILS: number; years: Set<number> }>()
    for (const d of entityDonations) {
      const existing = donorMap.get(d.donorId)
      if (existing) {
        existing.amountILS += d.amountILS
        if (d.year > 0) existing.years.add(d.year)
      } else {
        donorMap.set(d.donorId, {
          donorId: d.donorId,
          name: d.donorNameHe || d.donorNameEn || d.donorName,
          country: d.donorCountry,
          amountILS: d.amountILS,
          years: new Set(d.year > 0 ? [d.year] : []),
        })
      }
    }
    const topForeignDonors = Array.from(donorMap.values())
      .map((item) => ({ ...item, years: Array.from(item.years).sort() }))
      .sort((a, b) => b.amountILS - a.amountILS)
      .slice(0, 10)

    // Contracts & supports
    const cRow = contractRows[0]
    const govContractsILS = Number(cRow?.total_vol ?? 0)
    const exemptContractsILS = Number(cRow?.exempt_vol ?? 0)
    const exemptContractsCount = Number(cRow?.exempt_cnt ?? 0)
    const govSupportsILS = supportRows.reduce((sum, r) => sum + Number(r.total_paid || 0), 0)
    const topGovSupporters = supportRows.map((r) => ({
      ministry: r.supporting_ministry,
      amountILS: Number(r.total_paid || 0),
    }))

    // Estates allocations
    let estatesApprovedILS = 0
    if (estatesRes.records.length > 0) {
      const sampleKeys = Object.keys(estatesRes.records[0])
      const appKey =
        sampleKeys.find((k) => k.includes("שולם") || k.includes("לתשלום") || k.includes("אושר")) ??
        "סכום לתשלום לאחר אישור"
      for (const r of estatesRes.records) {
        estatesApprovedILS += Number(String(r[appKey] ?? 0).replace(/[^\d.-]/g, "")) || 0
      }
    }

    // Proper management certification timeline
    const certMap = new Map<number, CertificationHistoryRow>()
    for (const r of certRes.records) {
      const yr = Number(r["שנה"] ?? r["שנת אישור"] ?? 0) || 0
      const st = String(r["האם יש אישור"] ?? "").trim()
      if (yr > 0 && st) {
        certMap.set(yr, { year: yr, status: st, isAdverse: isAdverseCertification(st) })
      }
    }
    const certificationHistory = Array.from(certMap.values()).sort((a, b) => b.year - a.year)
    const adverseRows = certificationHistory.filter((c) => c.isAdverse)

    // Build neutral forensic evidence items
    const evidenceItems: ForensicDossierItem[] = []

    if (adverseRows.length > 0) {
      const yearsStr = adverseRows.map((a) => `${a.year} (${a.status})`).join(", ")
      evidenceItems.push({
        id: `cert-adverse-${numId}`,
        category: "proper_management",
        severity: "adverse",
        confidence: "verified",
        titleHe: `החלטות שליליות באישור ניהול תקין (${adverseRows.length})`,
        titleEn: `Adverse proper-management decisions (${adverseRows.length})`,
        summaryHe: `נרשמו החלטות מסורב/מבוטל בשנים: ${yearsStr}. (רשומות "אין אישור" אינן נספרות כשלילה.)`,
        summaryEn: `Recorded refused/cancelled certifications in: ${yearsStr}. ("No certificate" non-application rows are excluded.)`,
        metricValue: `${adverseRows.length}`,
        alternativeExplanationHe:
          "האישור ניתן לשנה בודדת; ייתכן שהליקויים תוקנו בשנים מאוחרות יותר והאישור חודש. המאגר הפתוח אינו מפרט את עילת ההחלטה.",
        alternativeExplanationEn:
          "Certification is issued annually; deficiencies may have been remediated in subsequent years. The public dataset does not state the reason.",
        sources: [
          {
            label: "data.gov.il Proper Management Registry",
            labelHe: "רשם העמותות — אישור ניהול תקין (data.gov.il)",
            url: "https://data.gov.il/",
            resourceId: PROPER_MANAGEMENT_RESOURCE,
          },
        ],
      })
    }

    if (exemptContractsCount > 0) {
      const share = govContractsILS > 0 ? Math.round((exemptContractsILS / govContractsILS) * 100) : 0
      evidenceItems.push({
        id: `exempt-contracts-${numId}`,
        category: "tender_exemptions",
        severity: exemptContractsCount >= 3 ? "notable" : "info",
        confidence: "verified",
        titleHe: `${exemptContractsCount} התקשרויות ממשלתיות בפטור ממכרז (${share}% מהיקף ההתקשרויות)`,
        titleEn: `${exemptContractsCount} tender-exempt government contracts (${share}% of contract volume)`,
        summaryHe: `היקף התקשרויות עם עילת פטור: ₪${Math.round(exemptContractsILS).toLocaleString("he-IL")} מתוך ₪${Math.round(govContractsILS).toLocaleString("he-IL")}.`,
        summaryEn: `Exempt contract volume: ₪${Math.round(exemptContractsILS).toLocaleString("en-US")} out of ₪${Math.round(govContractsILS).toLocaleString("en-US")}.`,
        metricValue: `₪${Math.round(exemptContractsILS).toLocaleString("en-US")}`,
        alternativeExplanationHe:
          "פטור ממכרז עשוי להיות תקין כחוק (ספק יחיד, התקשרות המשך או שירות ייעודי).",
        alternativeExplanationEn:
          "Tender exemptions can be legally grounded (sole source, continuation contract, or specialized service).",
        sources: [
          {
            label: "Open Budget — contract_spending",
            labelHe: "מפתח התקציב — התקשרויות ממשלתיות",
            url: `https://next.obudget.org/i/org/association/${numId}`,
          },
        ],
      })
    }

    if (estatesRes.records.length > 0) {
      evidenceItems.push({
        id: `estates-${numId}`,
        category: "estates_committee",
        severity: "notable",
        confidence: "verified",
        titleHe: `הקצאות מוועדת העזבונות (${estatesRes.records.length} החלטות)`,
        titleEn: `Estates Committee allocations (${estatesRes.records.length} grants)`,
        summaryHe: `סך מאושר מוועדת העזבונות של המדינה: ₪${Math.round(estatesApprovedILS).toLocaleString("he-IL")}.`,
        summaryEn: `Total approved from Israel's State Estates Committee: ₪${Math.round(estatesApprovedILS).toLocaleString("en-US")}.`,
        metricValue: `₪${Math.round(estatesApprovedILS).toLocaleString("en-US")}`,
        alternativeExplanationHe:
          "ועדת העזבונות מחלקת כספי עיזבונות שהורשו למדינה למטרות ציבוריות ורווחה לפי תנאי הצוואות.",
        alternativeExplanationEn:
          "The Estates Committee distributes state-bequeathed funds to public-purpose institutions according to bequest terms.",
        sources: [
          {
            label: "data.gov.il Estates Committee (CC BY)",
            labelHe: "data.gov.il — ועדת העזבונות",
            url: "https://data.gov.il/dataset/estates-committee",
            resourceId: ESTATES_COMMITTEE_RESOURCE,
          },
        ],
      })
    }

    const fundingSourcesCount = [
      foreignDonationsILS > 0,
      govSupportsILS > 0,
      govContractsILS > 0,
      estatesApprovedILS > 0,
    ].filter(Boolean).length

    if (fundingSourcesCount >= 2) {
      evidenceItems.push({
        id: `overlap-${numId}`,
        category: "funding_overlap",
        severity: fundingSourcesCount >= 3 ? "notable" : "info",
        confidence: "verified",
        titleHe: `מימון מ-${fundingSourcesCount} ערוצים ציבוריים/זרים במקביל`,
        titleEn: `Funded across ${fundingSourcesCount} public & foreign channels`,
        summaryHe: "הישות מופיעה במקביל ביותר ממאגר מימון רשמי אחד (תרומות זרות, תמיכות, התקשרויות או ועדת העזבונות).",
        summaryEn: "Entity appears simultaneously across multiple official funding registries (foreign donations, supports, contracts, or estates).",
        metricValue: `${fundingSourcesCount}/4`,
        alternativeExplanationHe:
          "ריבוי מקורות מימון הוא דפוס נפוץ בארגוני חברה אזרחית גדולים ומוסדות רווחה ואינו מעיד לבדו על כפל תקצוב לאותה פעילות.",
        alternativeExplanationEn:
          "Multi-channel funding is common among large civil-society and welfare institutions and does not by itself show duplicate funding for the same activity.",
        sources: [
          {
            label: "data.gov.il + Open Budget",
            labelHe: "הצלבת data.gov.il ומפתח התקציב",
            url: "https://next.obudget.org",
          },
        ],
      })
    }

    if (sameCeoRows.length > 0) {
      evidenceItems.push({
        id: `same-ceo-${numId}`,
        category: "shared_control",
        severity: "notable",
        confidence: "likely",
        titleHe: `מנכ״ל משותף עם ${sameCeoRows.length} ארגונים נוספים (${ceo})`,
        titleEn: `Shared CEO name across ${sameCeoRows.length} additional organizations (${ceo})`,
        summaryHe: `השם "${ceo}" מופיע כמנכ״ל גם ב-${sameCeoRows.slice(0, 3).map((o) => o.association_title).join(", ")}${sameCeoRows.length > 3 ? "..." : ""}.`,
        summaryEn: `"${ceo}" is also listed as CEO of ${sameCeoRows.slice(0, 3).map((o) => o.association_title).join(", ")}${sameCeoRows.length > 3 ? "..." : ""}.`,
        metricValue: `${sameCeoRows.length + 1}`,
        alternativeExplanationHe:
          "ההתאמה מבוססת על שם מלא ללא מספר ת״ז; כמו כן ייתכן שארגונים קשורים חולקים הנהלה באופן גלוי.",
        alternativeExplanationEn:
          "Matched by name without national ID; affiliated organizations may also openly share executive leadership.",
        sources: [
          {
            label: "Open Budget — guidestar",
            labelHe: "מפתח התקציב — guidestar",
            url: `https://next.obudget.org/i/org/association/${numId}`,
          },
        ],
      })
    }

    if (sameAddrRows.length > 0 && registeredAddress) {
      evidenceItems.push({
        id: `same-address-${numId}`,
        category: "shared_address",
        severity: "info",
        confidence: "partial",
        titleHe: `${sameAddrRows.length} עמותות נוספות רשומות באותה כתובת (${registeredAddress})`,
        titleEn: `${sameAddrRows.length} other NGOs registered at the same street address`,
        summaryHe: `נמצאו ישויות נוספות באותה כתובת פיזית רשומה: ${sameAddrRows.slice(0, 3).map((o) => o.association_title).join(", ")}${sameAddrRows.length > 3 ? "..." : ""}.`,
        summaryEn: `Other entities sharing this physical address: ${sameAddrRows.slice(0, 3).map((o) => o.association_title).join(", ")}${sameAddrRows.length > 3 ? "..." : ""}.`,
        metricValue: `${sameAddrRows.length + 1}`,
        alternativeExplanationHe:
          "כתובת זהה עשויה להיות בניין משרדים, מתחם עמותות או משרד רו״ח/עו״ד המשמש כמען למסירת כתבי בי-דין.",
        alternativeExplanationEn:
          "Shared street addresses frequently belong to office buildings, NGO hubs, or law/accounting firms serving as registered address.",
        sources: [
          {
            label: "Open Budget — guidestar",
            labelHe: "מפתח התקציב — guidestar",
            url: `https://next.obudget.org/i/org/association/${numId}`,
          },
        ],
      })
    }

    if (ns === "company") {
      evidenceItems.push({
        id: `pbc-namespace-${numId}`,
        category: "pbc_structure",
        severity: "info",
        confidence: "verified",
        titleHe: "סיווג תאגידי: חברה / חל״צ (קידומת 51/52)",
        titleEn: "Corporate / PBC namespace (51/52 prefix)",
        summaryHe:
          "הישות רשומה כחברה או חל״צ ולא כעמותה (58). מענקי המשך מחל״צ לעמותות אינם חושפים את מקור המימון הזר המקורי בדוחות העמותה המקבלת.",
        summaryEn:
          "Registered in the corporate/PBC namespace rather than as a 58-prefix NGO. Onward grants from a PBC to NGOs appear as Israeli corporate donations.",
        alternativeExplanationHe:
          "רישום כחל״צ הוא מבנה משפטי חוקי ונפוץ למוסדות חינוך, תרבות, בריאות ומחקר.",
        alternativeExplanationEn:
          "Public Benefit Company registration is a standard legal structure for education, culture, health, and research bodies.",
        sources: [
          {
            label: "Israeli Corporations Authority Namespace",
            labelHe: "מרחבי מזהים — רשות התאגידים",
            url: "https://data.gov.il/",
          },
        ],
      })
    }

    const properManagementCurrent =
      gs?.association_proper_management === "יש אישור" ||
      certificationHistory.some(
        (c) => c.year >= new Date().getFullYear() - 1 && !c.isAdverse && c.status.includes("אישור")
      )

    return {
      entityId: numId,
      entityNamespace: ns,
      titleHe: orgDetails?.name || gs?.association_title || null,
      titleEn: orgDetails?.englishName || null,
      foundingYear: orgDetails?.foundingYear || (gs?.association_year_established ? Number(gs.association_year_established) : null),
      officialGoals: orgDetails?.goals || gs?.association_objective || null,
      classification: orgDetails?.classification || null,
      fieldOfActivity: orgDetails?.classificationSection || gs?.association_field_of_activity || null,
      ngoStatus: gs?.association_status ?? null,
      isAlive: gs?.association_status ? isAlive(gs.association_status) : true,
      isWoundUp: gs?.association_status ? isWoundUp(gs.association_status) : false,
      isCourtLiquidation: gs?.association_status ? isCourtLiquidation(gs.association_status) : false,
      properManagementCurrent,
      hasArticle46: gs?.association_has_article_46 === "יש אישור",
      yearlyTurnover: gs?.association_yearly_turnover ?? null,
      ceo,
      registeredAddress: orgDetails?.fullAddress || registeredAddress,
      fundingBreakdown: {
        foreignDonationsILS,
        govSupportsILS,
        govContractsILS,
        exemptContractsILS,
        exemptContractsCount,
        estatesApprovedILS,
        estatesCount: estatesRes.records.length,
      },
      topForeignDonors,
      topGovSupporters,
      certificationHistory,
      adverseCertificationCount: adverseRows.length,
      sameAddressEntities: sameAddrRows.map((o) => ({
        entityId: entityKey(o.id),
        name: o.association_title,
        ceo: o.association_ceo ?? null,
        turnover: Number(o.association_yearly_turnover ?? 0),
      })),
      sameCeoEntities: sameCeoRows.map((o) => ({
        entityId: entityKey(o.id),
        name: o.association_title,
        turnover: Number(o.association_yearly_turnover ?? 0),
      })),
      evidenceItems,
      computedAt: new Date().toISOString(),
    }
  })
}

/**
 * Live fallback EntityProfile builder for 9-digit entities when Supabase is not
 * configured or doesn't contain the entity yet, so links from /forensic always resolve.
 */
export async function buildLiveFallbackEntityProfile(
  rawId: string
): Promise<EntityProfile | null> {
  const numId = extractNumericEntityId(rawId)
  if (!numId) return null

  return withServerCache(`entity:fallback-profile:${numId}`, 60 * 60 * 1000, async () => {
    const safeId = esc(numId)
    const [gsRows, supportRows, contractRows, donations] = await Promise.all([
      queryObudgetSafe<{
        id: string
        association_title: string | null
        association_ceo: string | null
      }>(
        `SELECT id, association_title, association_ceo FROM guidestar WHERE id = '${safeId}' LIMIT 1`,
        "fallback-profile:gs"
      ),
      queryObudgetSafe<{ supporting_ministry: string; total_paid: number; cnt: number }>(
        `SELECT supporting_ministry, SUM(amount_paid) as total_paid, COUNT(*) as cnt
         FROM raw_supports
         WHERE entity_id = '${safeId}' AND amount_paid > 0
         GROUP BY supporting_ministry
         ORDER BY total_paid DESC LIMIT 20`,
        "fallback-profile:supports"
      ),
      queryObudgetSafe<{ publisher_name: string; total_vol: number; cnt: number }>(
        `SELECT publisher_name, SUM(volume) as total_vol, COUNT(*) as cnt
         FROM contract_spending
         WHERE entity_id = '${safeId}' AND volume > 0
         GROUP BY publisher_name
         ORDER BY total_vol DESC LIMIT 20`,
        "fallback-profile:contracts"
      ),
      fetchAllDonations(),
    ])

    const entityDonations = donations.filter((d) => entityKey(d.recipientOrgNumber) === numId)
    const gs = gsRows[0]
    if (!gs && entityDonations.length === 0 && supportRows.length === 0 && contractRows.length === 0) {
      return null
    }

    const nameHe =
      gs?.association_title ||
      entityDonations[0]?.recipientOrganization ||
      numId

    const connections: EntityConnection[] = []
    const allYears = new Set<number>()
    let totalAmount = 0

    // Group foreign donations by canonical donor
    const byDonor = new Map<string, { name: string; amount: number; years: Set<number>; count: number }>()
    for (const d of entityDonations) {
      totalAmount += d.amountILS
      if (d.year > 0) allYears.add(d.year)
      const existing = byDonor.get(d.donorId)
      if (existing) {
        existing.amount += d.amountILS
        existing.count += 1
        if (d.year > 0) existing.years.add(d.year)
      } else {
        byDonor.set(d.donorId, {
          name: d.donorNameHe || d.donorNameEn || d.donorName,
          amount: d.amountILS,
          years: new Set(d.year > 0 ? [d.year] : []),
          count: 1,
        })
      }
    }
    for (const [donorId, d] of byDonor) {
      connections.push({
        counterpartId: `donor:${donorId}`,
        counterpartName: d.name,
        counterpartKind: "donor",
        rel: "donated_to",
        direction: "in",
        edgeClass: "money",
        totalAmount: d.amount,
        years: Array.from(d.years).sort(),
        count: d.count,
      })
    }

    for (const s of supportRows) {
      const amt = Number(s.total_paid ?? 0)
      totalAmount += amt
      connections.push({
        counterpartId: `gov:${s.supporting_ministry}`,
        counterpartName: s.supporting_ministry,
        counterpartKind: "gov",
        rel: "gov_supported",
        direction: "in",
        edgeClass: "money",
        totalAmount: amt,
        years: [],
        count: Number(s.cnt ?? 1),
      })
    }

    for (const c of contractRows) {
      const amt = Number(c.total_vol ?? 0)
      totalAmount += amt
      connections.push({
        counterpartId: `gov:${c.publisher_name}`,
        counterpartName: c.publisher_name,
        counterpartKind: "gov",
        rel: "gov_contracted",
        direction: "in",
        edgeClass: "money",
        totalAmount: amt,
        years: [],
        count: Number(c.cnt ?? 1),
      })
    }

    if (gs?.association_ceo) {
      connections.push({
        counterpartId: `person:${gs.association_ceo}`,
        counterpartName: gs.association_ceo,
        counterpartKind: "person",
        rel: "ceo_of",
        direction: "in",
        edgeClass: "control",
        totalAmount: 0,
        years: [],
        count: 1,
      })
    }

    connections.sort((a, b) => b.totalAmount - a.totalAmount)

    return {
      entity: {
        id: `org:${numId}`,
        kind: "org",
        ngo_number: numId,
        name_he: nameHe,
        name_en: null,
        country: "IL",
        type: entityNamespace(numId),
      },
      aliases: [],
      connections,
      totalAmount,
      counterpartCount: connections.length,
      years: Array.from(allYears).sort(),
    }
  })
}
