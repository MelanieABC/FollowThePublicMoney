// Raw API response from data.gov.il - Donations
export interface APIRecord {
  _id: number
  "מספר עמותה": number
  "שם עמותה": string
  "תאריך קבלת התרומה": string
  "ישות מדינית זרה תורמת": string
  "סוג ישות מדינית זרה תורמת (קוד)": string
  "סכום התרומה בש~ח": number
  מטבע: string
  "שער המרה": number
  "מטרת תרומה": string
  "התנאים לתרומה": string
  "שנת תרומה": number
  "רבעון תרומה": string  // "ראשון", "שני", "שלישי", "רביעי"
  "עיקר מימון תרומות מישות מדינית זרה": string
}

// Raw API response from data.gov.il - Registered Organizations
export interface OrganizationAPIRecord {
  _id: number
  "מספר עמותה": number
  "שם עמותה": string
  "שנת הקמה": number | null
  "מטרות העמותה": string | null
  "סעיף הסיווג": string | null
  "סיווג": string | null
  "מען רשום - ישוב": string | null
  "מען רשום - רחוב": string | null
  "סטטוס עמותה": string | null
  "תאריך רישום": string | null
  "תאריך מועד אחרון לשליחת מסמכים": string | null
}

// Entity types from donor-canonicalization.ts
export type DonorEntityType =
  | "government"   // National government agencies (USAID, SIDA, GIZ)
  | "embassy"      // Embassies and consulates
  | "un_agency"    // UN agencies (UNICEF, UNDP, UNHCR)
  | "ngo"          // Non-governmental organizations (Oxfam, NRC)
  | "foundation"   // Private foundations (Ford, OSF, NIF)
  | "religious"    // Religious organizations (MISEREOR, Bread for the World)
  | "country"      // Generic country reference (when no specific agency)
  | "other"        // Unclassified entities
  | "no-donation"  // Sentinel for exclusion

export type SourceReliabilityTier =
  | "official-direct"
  | "official-derived"
  | "official-secondary"
  | "cross-reference"
  | "manual-review"

export interface DataSourceAttribution {
  name: string
  url: string
  resourceId?: string
  tier: SourceReliabilityTier
  sourceType: "quarterly-report" | "registry" | "official-api" | "secondary-index" | "static-export"
  reliabilityLevel: 1 | 2 | 3 | 4 | 5
}

export type DonationIntegrityFlagCode =
  | "official_amount_outlier"
  | "zero_or_negative_amount"
  | "canonical_entity_unmatched"
  | "raw_name_normalized"
  | "official_type_conflict"

/**
 * The seven values found in the official field "סוג ישות מדינית זרה תורמת (קוד)"
 * on data.gov.il, verified against all 13,798 rows of the live foreign-donations
 * dataset on 2026-09-19. Despite the "(קוד)" (code) in the field name, the values
 * are full descriptive text, not a numeric code, and the publisher's tilde
 * encoding appears here too (normalize before comparing or displaying).
 * This field is reported PER ROW by whichever NGO filed that report — the same
 * real-world donor can carry different official types across different rows
 * (186 donor names do, in the live data), so this must never be aggregated to
 * one "official type per entity."
 */
export type OfficialDonorEntityTypeCode =
  | "מדינה זרה"
  | 'אורגן, רשות או נציגות של מדינה זרה או של איחוד מדינות זרות'
  | 'איחוד, ארגון או חבר של מדינות זרות'
  | 'איחוד, ארגון או חבר של גופים זרים'
  | 'תאגיד שהוקם בחיקוק של אחד מהגופים הנ"ל, או שגוף כאמור מחזיק ביותר ממחצית מסוג מסוים של אמצעי השליטה בתאגיד או שהוא מינה את התאגיד לפעול בשמו'
  | 'רשות מקומית או מחוזית, רשות שלטונית של מדינה זרה או של מדינה שחברה בברית מדינות במדינה זרה'
  | "הרשות הפלסטינית"

/** All seven known values, for runtime validation of the raw API field —
 *  never widen this by casting; if the government adds an eighth category the
 *  raw string should surface as-is (see OfficialDonorEntityTypeValue) so it is
 *  visibly new rather than silently misclassified into one of these seven. */
export const OFFICIAL_DONOR_ENTITY_TYPE_CODES: readonly OfficialDonorEntityTypeCode[] = [
  "מדינה זרה",
  'אורגן, רשות או נציגות של מדינה זרה או של איחוד מדינות זרות',
  'איחוד, ארגון או חבר של מדינות זרות',
  'איחוד, ארגון או חבר של גופים זרים',
  'תאגיד שהוקם בחיקוק של אחד מהגופים הנ"ל, או שגוף כאמור מחזיק ביותר ממחצית מסוג מסוים של אמצעי השליטה בתאגיד או שהוא מינה את התאגיד לפעול בשמו',
  'רשות מקומית או מחוזית, רשות שלטונית של מדינה זרה או של מדינה שחברה בברית מדינות במדינה זרה',
  "הרשות הפלסטינית",
]

/** The field as actually stored on a Donation: one of the seven known values,
 *  an unrecognized string (a genuinely new official category — do not coerce
 *  it into one of the seven), or null when the source field was empty. */
export type OfficialDonorEntityTypeValue = OfficialDonorEntityTypeCode | string | null

export interface DonationIntegrityFlag {
  code: DonationIntegrityFlagCode
  severity: "info" | "warning" | "critical"
  labelEn: string
  labelHe: string
  descriptionEn: string
  descriptionHe: string
}

export type DonationAttributionBasis =
  | "explicit-in-text"
  | "canonical-verified"
  | "alias-dictionary"
  | "needs-manual-review"

export interface DonationIntegrity {
  source: DataSourceAttribution
  integrityFlags: DonationIntegrityFlag[]
  flags: DonationIntegrityFlag[]
  manualReviewRequired: boolean
  excludeFromHeadlineStats: boolean
  reliabilityLevel: 1 | 2 | 3 | 4 | 5
  attributionBasis: DonationAttributionBasis
}

// Normalized donation record
export interface Donation {
  id: string
  // Canonical donor fields (resolved via donor-canonicalization.ts regex rules)
  donorId: string                 // canonical entity id, e.g. "usaid", "nrc"
  donorNameEn: string             // English canonical name
  donorNameHe: string             // Hebrew canonical name
  donorCountry: string | null     // country id from countries.ts
  donorType: DonorEntityType | string // entity type for filtering/grouping — OUR classification, inferred by regex
  donorParentId?: string          // parent entity for hierarchical grouping (e.g., USAID -> usa-gov)
  // The government's OWN classification of this donor, taken verbatim (normalized
  // for the publisher's tilde encoding) from "סוג ישות מדינית זרה תורמת (קוד)".
  // This is reported per row, by the filing NGO — never assume one donor name has
  // one official type. null when the source field was empty for this row (rare;
  // verified 100% populated across all 13,798 live rows as of 2026-09-19). A
  // string outside OFFICIAL_DONOR_ENTITY_TYPE_CODES means the government
  // introduced a new category since — surfaced as-is, never coerced.
  officialDonorType: OfficialDonorEntityTypeValue
  // Legacy / display helpers
  donorName: string               // = donorNameHe || donorNameEn (for backward compat)
  rawDonorName: string            // exact string from API — preserved for audit
  recipientOrganization: string
  recipientOrgNumber: string
  // Amount data - API already provides amount in ILS after conversion
  amount: number                  // Original amount (legacy, same as amountILS)
  amountILS: number               // Amount in ILS (as provided by API after conversion)
  currency: string                // Original currency (e.g., "אירו", "דולר ארה~ב", "שקל חדש")
  exchangeRate: number            // Exchange rate used for conversion (0 if already in ILS)
  // Temporal data
  year: number
  quarter: number
  donationDate: string | null     // Original donation date from API
  // Additional metadata
  purpose: string | null
  conditions: string | null       // Donation conditions if any
  category: string | null
  // Public data integrity metadata.
  // The row remains available for audit even when excluded from headline KPIs.
  source: DataSourceAttribution
  integrityFlags: DonationIntegrityFlag[]
  manualReviewRequired: boolean
  excludeFromHeadlineStats: boolean
  reliabilityLevel: 1 | 2 | 3 | 4 | 5
  attributionBasis: DonationAttributionBasis
}

// Organization summary
export interface Organization {
  id: string
  name: string
  registrationNumber: string
  totalReceived: number
  donationCount: number
  uniqueDonors: number
  years: number[]
  topDonors: { name: string; amount: number }[]
  categories: string[]
}

// Donor summary
export interface Donor {
  id: string
  name: string
  country: string | null
  totalDonated: number
  donationCount: number
  organizations: string[]
  years: number[]
}

// Match rule for documentation
export interface MatchRule {
  id: string
  pattern: string
  category: string
  subcategory?: string
  description: string
  descriptionHe: string
  examples: string[]
  /** ISO date, or the literal string "unknown" when the true date was never recorded.
   *  Never invent a date to fill this in — an unverifiable "unknown" is more honest
   *  than a placeholder that reads as a real timestamp. */
  createdAt: string | "unknown"
  updatedAt: string | "unknown"
  createdBy?: string
  notes?: string
}

// Category for documentation
export interface Category {
  id: string
  name: string
  nameHe: string
  description: string
  descriptionHe: string
  parentId?: string
  color: string
  icon?: string
  matchRules: MatchRule[]
}

// Search filters
export interface SearchFilters {
  query?: string
  organizations?: string[]
  donors?: string[]
  countries?: string[]
  categories?: string[]
  yearStart?: number
  yearEnd?: number
  quarterStart?: number
  quarterEnd?: number
  amountMin?: number
  amountMax?: number
}

// Network graph types
export interface NetworkNode {
  id: string
  label: string
  type: "donor" | "organization" | "person"
  value: number // Total amount
  count: number // Number of donations/organizations
  country?: string
  category?: string
  x?: number
  y?: number
}

export interface NetworkLink {
  source: string
  target: string
  value: number // Total amount between nodes
  count: number // Number of donations
}

export interface NetworkData {
  nodes: NetworkNode[]
  links: NetworkLink[]
}

// Wiki/documentation types
export interface WikiPage {
  id: string
  slug: string
  title: string
  titleHe: string
  content: string
  contentHe: string
  categoryId: string
  parentId?: string
  order: number
  createdAt: string
  updatedAt: string
  versions: WikiVersion[]
}

export interface WikiVersion {
  id: string
  content: string
  contentHe: string
  createdAt: string
  createdBy?: string
  changeNote?: string
}

// Country matching patterns (from analyze-donors.js)
export interface CountryPattern {
  id: string
  label: string
  labelHe: string
  patterns: RegExp[]
  flag?: string
}

// Dashboard stats
export interface DashboardStats {
  totalDonations: number
  totalAmount: number
  rawOfficialAmount: number
  headlineExcludedAmount: number
  headlineExcludedCount: number
  manualReviewCount: number
  uniqueDonors: number
  uniqueOrganizations: number
  topDonors: { name: string; amount: number; count: number }[]
  topOrganizations: { name: string; amount: number; count: number }[]
  byYear: { year: number; amount: number; count: number }[]
  byCountry: { country: string; amount: number; count: number }[]
  byQuarter: { year: number; quarter: number; amount: number; count: number }[]
  dataQuality: {
    source: DataSourceAttribution
    totalOfficialRows: number
    headlineRows: number
    headlineExcludedRows: number
    manualReviewRows: number
    rawOfficialAmount: number
    headlineAmount: number
    headlineExcludedAmount: number
    flags: { code: DonationIntegrityFlagCode; count: number; amount: number }[]
  }
}

// Hidden path analysis types
export type HiddenPathType =
  | "shared_donors"    // Organizations funded by the same donors
  | "shared_orgs"      // Donors funding the same organizations
  | "funding_chain"    // Multi-hop indirect connections
  | "hub_entity"       // Entity with unusually high connectivity

export interface HiddenPath {
  id: string
  type: HiddenPathType
  entities: string[]        // Node IDs involved
  entityLabels: string[]    // Human-readable labels
  connections: { source: string; target: string; amount: number }[]
  totalAmount: number
  score: number             // 0-100, higher = more concentrated/noteworthy
  description: string
  descriptionHe: string
}

export interface FundingCluster {
  id: string
  organizationIds: string[]
  organizationLabels: string[]
  sharedDonorIds: string[]
  sharedDonorLabels: string[]
  totalSharedAmount: number
  overlapRatio: number      // 0-1, what % of funding is shared
}

export interface HubEntity {
  nodeId: string
  label: string
  type: "donor" | "organization"
  connections: number
  totalAmount: number
  concentrationRatio: number // What % of all money flows through this entity
}

// Sankey flow diagram types
export interface FlowNode {
  id: string
  label: string
  layer: number  // 0=country, 1=donorType, 2=donor, 3=organization
  value: number
  color?: string
}

export interface FlowLink {
  source: string
  target: string
  value: number
}

export interface FlowData {
  nodes: FlowNode[]
  links: FlowLink[]
}

// Chart data types
export interface ChartDataPoint {
  name: string
  value: number
  count?: number
  percentage?: number
  color?: string
}

export interface TimeSeriesDataPoint {
  date: string
  year: number
  quarter?: number
  value: number
  count?: number
}
