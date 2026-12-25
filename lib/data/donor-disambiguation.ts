// lib/data/donor-disambiguation.ts
// Forensic Donor Resolution & Disambiguation Engine:
// 1. Unifies spelling variants & transliterations under canonical donor identities.
// 2. Disambiguates similar-sounding donor entities that are NOT the same entity ("אי-התורמים בשמות דומים").
// 3. Audits and separates statutory zero-donation filings ("הצהרות אי-תרומה / אפס").

import { fetchAllDonations } from "./donations"
import {
  UNIFICATION_RULES,
  resolveCanonicalEntity,
  isNoDonation,
  type EntityType,
} from "./donor-canonicalization"
import { normalizeSourceText, normalizeEntityName } from "./entity-matching"
import { withServerCache } from "./fetch-helpers"
import { getCountryLabel } from "./countries"

export interface DisambiguatedPair {
  id: string
  nameA: { en: string; he: string; country: string | null; type: string }
  nameB: { en: string; he: string; country: string | null; type: string }
  similarityScore: number // 0-100
  relationship: "distinct_entities" | "same_canonical" | "parent_child"
  distinguishingCriteriaHe: string
  distinguishingCriteriaEn: string
  amountAILS: number
  amountBILS: number
  recipientCountA: number
  recipientCountB: number
}

export interface ZeroDonationSummary {
  totalZeroFilings: number
  uniqueOrganizationsDeclaringZero: number
  commonZeroPhrases: { phrase: string; count: number }[]
  filingYears: number[]
  legalContextHe: string
  legalContextEn: string
  sampleOrgs: { orgNumber: string; orgName: string; year: number; rawText: string }[]
}

export interface DonorDisambiguationLookupResult {
  query: string
  isZeroDonationPhrase: boolean
  matchedCanonical: {
    id: string
    nameEn: string
    nameHe: string
    countryId: string | null
    type: EntityType
    totalAmountILS: number
    donationCount: number
    recipientCount: number
    aliases: string[]
  } | null
  similarNonDonors: {
    id: string
    nameEn: string
    nameHe: string
    countryId: string | null
    type: EntityType
    similarityScore: number
    whyDifferentHe: string
    whyDifferentEn: string
  }[]
  recipientOrgs: {
    orgNumber: string
    orgName: string
    totalAmountILS: number
    years: number[]
  }[]
}

// ─────────────────────────────────────────────────────────────────────────────
// KNOWN CURATED DISAMBIGUATION PAIRS (High-Risk False Positive Collisions)
// Distinguishing donors that sound similar but are completely different entities.
// ─────────────────────────────────────────────────────────────────────────────
export const CURATED_DISAMBIGUATION_PAIRS: Array<{
  idA: string
  idB: string
  similarity: number
  whyDifferentHe: string
  whyDifferentEn: string
}> = [
  {
    idA: "heinrich-boell",
    idB: "rosa-luxemburg",
    similarity: 78,
    whyDifferentHe: "שתי קרנות פוליטיות גרמניות נפרדות לחלוטין: בל מזוהה עם מפלגת הירוקים; לוקסמבורג מזוהה עם מפלגת השמאל (Die Linke).",
    whyDifferentEn: "Two separate German political foundations: Böll is affiliated with the Green Party; Luxemburg is affiliated with Die Linke (Left Party).",
  },
  {
    idA: "konrad-adenauer",
    idB: "friedrich-ebert",
    similarity: 76,
    whyDifferentHe: "קרנות פוליטיות גרמניות יריבות: אדנאואר מזוהה עם המפלגה הנוצרית-דמוקרטית (CDU); אברט מזוהה עם המפלגה הסוציאל-דמוקרטית (SPD).",
    whyDifferentEn: "Separate German political foundations: Adenauer is affiliated with the Christian Democrats (CDU); Ebert is affiliated with the Social Democrats (SPD).",
  },
  {
    idA: "ford-foundation",
    idB: "rockefeller",
    similarity: 68,
    whyDifferentHe: "קרנות פילנתרופיות אמריקאיות פרטיות בלתי תלויות לחלוטין בעלות מקורות הון והנהלות נפרדות.",
    whyDifferentEn: "Completely independent private US philanthropic foundations with separate endowments, boards, and governance.",
  },
  {
    idA: "eu",
    idB: "eed",
    similarity: 82,
    whyDifferentHe: "האיחוד האירופי הוא ישות מדינית בינלאומית רשמית; EED היא קרן אירופית עצמאית לדמוקרטיה הרשומה בבלגיה עם ממשל נפרד.",
    whyDifferentEn: "The EU is an official supranational political union; EED is an independent Brussels-based democracy endowment with separate governance.",
  },
  {
    idA: "sweden-gov",
    idB: "church-of-sweden",
    similarity: 79,
    whyDifferentHe: "ממשלת שוודיה (SIDA / משרד החוץ) היא גוף שלטוני ממלכתי; כנסיית שוודיה היא ארגון דתי פילנתרופי נפרד הפועל במישור האזרחי.",
    whyDifferentEn: "Sweden (Government) is an official sovereign state; Church of Sweden is an independent religious/faith-based NGO with distinct funding.",
  },
  {
    idA: "usa-gov",
    idB: "ned",
    similarity: 74,
    whyDifferentHe: "ממשלת ארה״ב (State Dept / USAID) מתקצבת את NED, אך NED מוגדר כתאגיד ללא כוונת רווח עצמאי בעל מועצת מנהלים לא-ממשלתית.",
    whyDifferentEn: "While funded by congressional grants, NED is legally an independent bipartisan non-profit with private non-governmental governance.",
  },
  {
    idA: "claims-conference",
    idB: "pef",
    similarity: 62,
    whyDifferentHe: "ועידת התביעות מייצגת פיצויים לניצולי שואה; PEF היא קרן נאמנות אמריקאית לניתוב תרומות פילנתרופיות פרטיות לישראל.",
    whyDifferentEn: "Claims Conference manages restitution for Holocaust survivors; PEF is a US 501(c)(3) conduit foundation facilitating private philanthropy.",
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// STRING SIMILARITY METRICS
// ─────────────────────────────────────────────────────────────────────────────

/** Computes Levenshtein distance between two strings */
function levenshteinDistance(s1: string, s2: string): number {
  const m = s1.length
  const n = s2.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      )
    }
  }

  return dp[m][n]
}

/** Normalized similarity 0 to 100 based on Levenshtein and Token overlap */
export function calculateStringSimilarity(str1: string, str2: string): number {
  const n1 = normalizeEntityName(str1)
  const n2 = normalizeEntityName(str2)

  if (!n1 || !n2) return 0
  if (n1 === n2) return 100

  // Levenshtein ratio
  const maxLen = Math.max(n1.length, n2.length)
  const levDist = levenshteinDistance(n1, n2)
  const levScore = Math.max(0, 1 - levDist / maxLen) * 100

  // Word token Jaccard overlap
  const stopWords = new Set(["the", "of", "for", "and", "in", "inc", "foundation", "fund", "קרן", "של", "למען", "בישראל"])
  const words1 = new Set(n1.split(" ").filter((w) => w.length > 1 && !stopWords.has(w)))
  const words2 = new Set(n2.split(" ").filter((w) => w.length > 1 && !stopWords.has(w)))

  let intersection = 0
  for (const w of words1) {
    if (words2.has(w)) intersection++
  }

  const union = new Set([...words1, ...words2]).size
  const jaccardScore = union > 0 ? (intersection / union) * 100 : 0

  // Weighted composite
  return Math.round(levScore * 0.45 + jaccardScore * 0.55)
}

// ─────────────────────────────────────────────────────────────────────────────
// STATUTORY ZERO-DONATION FILING AUDIT ("אי-תורמים")
// ─────────────────────────────────────────────────────────────────────────────
export async function getZeroDonationAudit(): Promise<ZeroDonationSummary> {
  return withServerCache("donor:zero-donation-audit", 60 * 60 * 1000, async () => {
    const donations = await fetchAllDonations()
    const phraseCounts = new Map<string, number>()
    const orgsDeclaringZero = new Map<string, { orgName: string; year: number; rawText: string }>()
    const yearsSet = new Set<number>()
    let totalZero = 0

    for (const d of donations) {
      const isZero = isNoDonation(d.donorName) || d.donorId === "no-donation" || isNoDonation(d.donorNameHe || "")
      if (isZero) {
        totalZero++
        const clean = normalizeSourceText(d.donorName || "אין תרומה")
        phraseCounts.set(clean, (phraseCounts.get(clean) ?? 0) + 1)
        if (d.year > 0) yearsSet.add(d.year)

        if (d.recipientOrgNumber && !orgsDeclaringZero.has(d.recipientOrgNumber)) {
          orgsDeclaringZero.set(d.recipientOrgNumber, {
            orgName: d.recipientOrganization,
            year: d.year,
            rawText: d.donorName,
          })
        }
      }
    }

    const commonZeroPhrases = Array.from(phraseCounts.entries())
      .map(([phrase, count]) => ({ phrase, count }))
      .sort((a, b) => b.count - a.count)

    const sampleOrgs = Array.from(orgsDeclaringZero.entries())
      .slice(0, 30)
      .map(([orgNumber, info]) => ({
        orgNumber,
        orgName: info.orgName,
        year: info.year,
        rawText: info.rawText,
      }))

    return {
      totalZeroFilings: totalZero,
      uniqueOrganizationsDeclaringZero: orgsDeclaringZero.size,
      commonZeroPhrases,
      filingYears: Array.from(yearsSet).sort(),
      legalContextHe:
        "לפי סעיף 36א לחוק העמותות ותקנות חובת גילוי לגבי מי שנתמך על ידי ישות מדינית זרה, עמותות בעלות מחזור מסוים מחויבות בהגשת דיווח רבעוני לרשם העמותות — גם כאשר לא קיבלו כל תרומה זרה ברבעון הנסקר ('הצהרת אפס'). רשומות אלו אינן מייצגות מימון, אלא עמידה בחובת שקיפות סטטוטורית.",
      legalContextEn:
        "Under Section 36A of the Israeli Amutot Law and Foreign Political Entity Disclosure Regulations, registered NGOs with certain budgets must file quarterly reports with the Registrar — including when zero foreign donations were received ('zero declarations'). These records represent regulatory compliance rather than actual funding.",
      sampleOrgs,
    }
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// DISAMBIGUATION & SIMILAR DONOR ANALYSIS
// ─────────────────────────────────────────────────────────────────────────────
export async function getDisambiguatedPairs(): Promise<{
  distinctEntities: DisambiguatedPair[]
  canonicalAliasClusters: {
    canonicalId: string
    nameEn: string
    nameHe: string
    countryId: string | null
    type: EntityType
    aliasCount: number
    aliases: string[]
    totalAmountILS: number
  }[]
}> {
  return withServerCache("donor:disambiguated-pairs", 60 * 60 * 1000, async () => {
    const donations = await fetchAllDonations()

    // 1. Group donations by canonical entity
    const entityMap = new Map<
      string,
      {
        nameEn: string
        nameHe: string
        countryId: string | null
        type: EntityType
        aliases: Set<string>
        totalILS: number
        recipients: Set<string>
      }
    >()

    for (const d of donations) {
      if (d.donorId === "no-donation" || isNoDonation(d.donorName)) continue
      const res = resolveCanonicalEntity(d.donorName)
      if (res.id === "no-donation") continue

      const existing = entityMap.get(res.id)
      if (existing) {
        existing.aliases.add(d.donorName)
        existing.totalILS += d.amountILS
        if (d.recipientOrgNumber) existing.recipients.add(d.recipientOrgNumber)
      } else {
        entityMap.set(res.id, {
          nameEn: res.nameEn,
          nameHe: res.nameHe,
          countryId: res.countryId,
          type: res.type,
          aliases: new Set([d.donorName]),
          totalILS: d.amountILS,
          recipients: new Set(d.recipientOrgNumber ? [d.recipientOrgNumber] : []),
        })
      }
    }

    // 2. Build Curated Distinct Entities Pairs with live stats
    const distinctEntities: DisambiguatedPair[] = []

    for (const curated of CURATED_DISAMBIGUATION_PAIRS) {
      const eA = entityMap.get(curated.idA)
      const eB = entityMap.get(curated.idB)

      const ruleA = UNIFICATION_RULES.find((r) => r.id === curated.idA)
      const ruleB = UNIFICATION_RULES.find((r) => r.id === curated.idB)

      distinctEntities.push({
        id: `${curated.idA}__vs__${curated.idB}`,
        nameA: {
          en: eA?.nameEn || ruleA?.nameEn || curated.idA,
          he: eA?.nameHe || ruleA?.nameHe || curated.idA,
          country: eA?.countryId || ruleA?.countryId || null,
          type: eA?.type || ruleA?.type || "foundation",
        },
        nameB: {
          en: eB?.nameEn || ruleB?.nameEn || curated.idB,
          he: eB?.nameHe || ruleB?.nameHe || curated.idB,
          country: eB?.countryId || ruleB?.countryId || null,
          type: eB?.type || ruleB?.type || "foundation",
        },
        similarityScore: curated.similarity,
        relationship: "distinct_entities",
        distinguishingCriteriaHe: curated.whyDifferentHe,
        distinguishingCriteriaEn: curated.whyDifferentEn,
        amountAILS: eA?.totalILS || 0,
        amountBILS: eB?.totalILS || 0,
        recipientCountA: eA?.recipients.size || 0,
        recipientCountB: eB?.recipients.size || 0,
      })
    }

    // 3. Extract Canonical Clusters with multiple aliases
    const canonicalAliasClusters = Array.from(entityMap.entries())
      .filter(([id, data]) => data.aliases.size > 1 && id !== "unknown")
      .map(([id, data]) => ({
        canonicalId: id,
        nameEn: data.nameEn,
        nameHe: data.nameHe,
        countryId: data.countryId,
        type: data.type,
        aliasCount: data.aliases.size,
        aliases: Array.from(data.aliases).slice(0, 15),
        totalAmountILS: data.totalILS,
      }))
      .sort((a, b) => b.totalAmountILS - a.totalAmountILS)

    return {
      distinctEntities,
      canonicalAliasClusters,
    }
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// SEARCH & DISAMBIGUATE QUERY
// ─────────────────────────────────────────────────────────────────────────────
export async function lookupDonorWithDisambiguation(
  queryRaw: string
): Promise<DonorDisambiguationLookupResult> {
  const q = queryRaw.trim()
  if (!q) {
    return {
      query: "",
      isZeroDonationPhrase: false,
      matchedCanonical: null,
      similarNonDonors: [],
      recipientOrgs: [],
    }
  }

  const isZero = isNoDonation(q)
  const resolved = resolveCanonicalEntity(q)
  const donations = await fetchAllDonations()

  // Collect matching donations
  const matchedDonations = donations.filter((d) => {
    if (resolved.id !== "unknown" && resolved.id !== "no-donation") {
      return d.donorId === resolved.id
    }
    const cleanD = normalizeSourceText(d.donorName).toLowerCase()
    const cleanQ = normalizeSourceText(q).toLowerCase()
    return cleanD.includes(cleanQ) || (d.donorNameHe && d.donorNameHe.includes(q))
  })

  // Aggregate recipients
  const orgMap = new Map<string, { orgName: string; totalAmountILS: number; years: Set<number> }>()
  let totalAmountILS = 0
  const uniqueAliases = new Set<string>()

  for (const d of matchedDonations) {
    totalAmountILS += d.amountILS
    uniqueAliases.add(d.donorName)
    if (!d.recipientOrgNumber) continue

    const existing = orgMap.get(d.recipientOrgNumber)
    if (existing) {
      existing.totalAmountILS += d.amountILS
      if (d.year > 0) existing.years.add(d.year)
    } else {
      orgMap.set(d.recipientOrgNumber, {
        orgName: d.recipientOrganization,
        totalAmountILS: d.amountILS,
        years: new Set(d.year > 0 ? [d.year] : []),
      })
    }
  }

  const recipientOrgs = Array.from(orgMap.entries())
    .map(([orgNumber, info]) => ({
      orgNumber,
      orgName: info.orgName,
      totalAmountILS: info.totalAmountILS,
      years: Array.from(info.years).sort(),
    }))
    .sort((a, b) => b.totalAmountILS - a.totalAmountILS)

  // Find similar non-donors (disambiguation checks)
  const { distinctEntities } = await getDisambiguatedPairs()
  const similarNonDonors: DonorDisambiguationLookupResult["similarNonDonors"] = []

  for (const pair of distinctEntities) {
    if (pair.nameA.en.toLowerCase().includes(q.toLowerCase()) || pair.nameA.he.includes(q)) {
      similarNonDonors.push({
        id: pair.id,
        nameEn: pair.nameB.en,
        nameHe: pair.nameB.he,
        countryId: pair.nameB.country,
        type: pair.nameB.type as EntityType,
        similarityScore: pair.similarityScore,
        whyDifferentHe: pair.distinguishingCriteriaHe,
        whyDifferentEn: pair.distinguishingCriteriaEn,
      })
    } else if (pair.nameB.en.toLowerCase().includes(q.toLowerCase()) || pair.nameB.he.includes(q)) {
      similarNonDonors.push({
        id: pair.id,
        nameEn: pair.nameA.en,
        nameHe: pair.nameA.he,
        countryId: pair.nameA.country,
        type: pair.nameA.type as EntityType,
        similarityScore: pair.similarityScore,
        whyDifferentHe: pair.distinguishingCriteriaHe,
        whyDifferentEn: pair.distinguishingCriteriaEn,
      })
    }
  }

  const matchedCanonical =
    resolved.id !== "unknown" && resolved.id !== "no-donation"
      ? {
          id: resolved.id,
          nameEn: resolved.nameEn,
          nameHe: resolved.nameHe,
          countryId: resolved.countryId,
          type: resolved.type,
          totalAmountILS,
          donationCount: matchedDonations.length,
          recipientCount: recipientOrgs.length,
          aliases: Array.from(uniqueAliases),
        }
      : matchedDonations.length > 0
      ? {
          id: `raw-${normalizeEntityName(q)}`,
          nameEn: q,
          nameHe: q,
          countryId: matchedDonations[0]?.donorCountry || null,
          type: (matchedDonations[0]?.donorType || "other") as EntityType,
          totalAmountILS,
          donationCount: matchedDonations.length,
          recipientCount: recipientOrgs.length,
          aliases: Array.from(uniqueAliases),
        }
      : null

  return {
    query: q,
    isZeroDonationPhrase: isZero,
    matchedCanonical,
    similarNonDonors,
    recipientOrgs,
  }
}
