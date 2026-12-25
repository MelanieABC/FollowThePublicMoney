/**
 * Legal Display Types
 * 
 * These types ensure the UI displays data in a legally-safe, source-based manner
 * without making legal conclusions, enforcement findings, or accusations.
 */

// ============================================================================
// Source Types
// ============================================================================

/** Type of data source */
export type SourceType =
  | "law"              // חוק
  | "regulations"      // תקנות
  | "official-guideline" // הנחיה רשמית
  | "quarterly-report" // דיווח רבעוני
  | "annual-report"    // דיווח שנתי
  | "narrative-report" // דוח מילולי
  | "guidestar"        // גיידסטאר
  | "org-website"      // אתר הארגון

/** Source verification status */
export type SourceStatus =
  | "official"         // רשמי
  | "secondary"        // משני
  | "display-only"     // תצוגתי בלבד
  | "needs-verification" // טעון אימות

/** Level of reliance on source */
export type RelianceLevel =
  | "normative"        // מקור נורמטיבי
  | "reporting"        // מקור דיווח
  | "reflective"       // מקור משקף
  | "supplementary"    // מקור משלים

// ============================================================================
// Display Status Types
// ============================================================================

/** Display status for any data field - NEVER use violation/offense terms */
export type DisplayStatus =
  | "verified-official"     // אומת מול מקור רשמי
  | "found-in-report"       // אותר בדיווח
  | "found-in-secondary"    // אותר במקור משני
  | "not-found"             // לא אותר במקור שנבדק
  | "partial"               // מידע חלקי
  | "needs-manual-review"   // דורש בדיקה ידנית
  | "not-applicable"        // לא רלוונטי לפי תנאי החוק

/** Color mapping for display statuses */
export const STATUS_COLORS: Record<DisplayStatus, string> = {
  "verified-official": "text-green-600 bg-green-50 border-green-200",
  "found-in-report": "text-blue-600 bg-blue-50 border-blue-200",
  "found-in-secondary": "text-blue-500 bg-blue-50/50 border-blue-100",
  "not-found": "text-orange-600 bg-orange-50 border-orange-200",
  "partial": "text-yellow-600 bg-yellow-50 border-yellow-200",
  "needs-manual-review": "text-yellow-700 bg-yellow-50 border-yellow-300",
  "not-applicable": "text-neutral-500 bg-neutral-50 border-neutral-200",
}

/** Hebrew labels for display statuses */
export const STATUS_LABELS_HE: Record<DisplayStatus, string> = {
  "verified-official": "אומת מול מקור רשמי",
  "found-in-report": "אותר בדיווח",
  "found-in-secondary": "אותר במקור משני",
  "not-found": "לא אותר במקור שנבדק",
  "partial": "מידע חלקי",
  "needs-manual-review": "דורש בדיקה ידנית",
  "not-applicable": "לא רלוונטי",
}

/** English labels for display statuses */
export const STATUS_LABELS_EN: Record<DisplayStatus, string> = {
  "verified-official": "Verified against official source",
  "found-in-report": "Found in report",
  "found-in-secondary": "Found in secondary source",
  "not-found": "Not found in checked source",
  "partial": "Partial information",
  "needs-manual-review": "Requires manual review",
  "not-applicable": "Not applicable",
}

// ============================================================================
// Missing Data Labels
// ============================================================================

/** Labels for missing data - NEVER leave blank or show 0 */
export type MissingDataLabel =
  | "not-provided"      // לא נמסר במקור
  | "not-found"         // לא אותר במקור שנבדק
  | "not-applicable"    // לא רלוונטי
  | "not-yet-checked"   // טרם נבדק

export const MISSING_LABELS_HE: Record<MissingDataLabel, string> = {
  "not-provided": "לא נמסר במקור",
  "not-found": "לא אותר במקור שנבדק",
  "not-applicable": "לא רלוונטי",
  "not-yet-checked": "טרם נבדק",
}

export const MISSING_LABELS_EN: Record<MissingDataLabel, string> = {
  "not-provided": "Not provided in source",
  "not-found": "Not found in checked source",
  "not-applicable": "Not applicable",
  "not-yet-checked": "Not yet checked",
}

// ============================================================================
// Attribution Types
// ============================================================================

/** Basis for entity attribution/classification */
export type AttributionBasis =
  | "explicit-in-text"  // הופיע במפורש בטקסט
  | "canonical-verified" // מופיע בשם canonical מאומת
  | "alias-dictionary"  // נגזר ממילון aliases
  | "needs-manual-review" // דורש בדיקה ידנית

export const ATTRIBUTION_LABELS_HE: Record<AttributionBasis, string> = {
  "explicit-in-text": "הופיע במפורש בטקסט",
  "canonical-verified": "שם מאומת",
  "alias-dictionary": "שיוך אוטומטי",
  "needs-manual-review": "דורש בדיקה ידנית",
}

export const ATTRIBUTION_LABELS_EN: Record<AttributionBasis, string> = {
  "explicit-in-text": "Explicit in text",
  "canonical-verified": "Verified canonical name",
  "alias-dictionary": "Automatic attribution",
  "needs-manual-review": "Requires manual review",
}

// ============================================================================
// Review Status Types
// ============================================================================

/** Human review status for sensitive fields */
export type ReviewStatus =
  | "not-reviewed"      // לא נבדק
  | "manually-reviewed" // נבדק ידנית
  | "manually-verified" // אומת ידנית
  | "disputed"          // במחלוקת
  | "returned-for-review" // הוחזר לבדיקה

export const REVIEW_LABELS_HE: Record<ReviewStatus, string> = {
  "not-reviewed": "לא נבדק",
  "manually-reviewed": "נבדק ידנית",
  "manually-verified": "אומת ידנית",
  "disputed": "במחלוקת",
  "returned-for-review": "הוחזר לבדיקה",
}

// ============================================================================
// Reliability Hierarchy
// ============================================================================

/** Reliability level for display - used to determine what can be shown prominently */
export type ReliabilityLevel =
  | 1  // רשמי מאומת - can be used in headlines
  | 2  // רשמי אותר - can be used in headlines
  | 3  // משני תואם - can be used in body text
  | 4  // נגזר אוטומטית - NOT for headlines/KPIs
  | 5  // טעון בדיקה - NOT for headlines/KPIs

export const RELIABILITY_LABELS_HE: Record<ReliabilityLevel, string> = {
  1: "רשמי מאומת",
  2: "רשמי אותר",
  3: "משני תואם",
  4: "נגזר אוטומטית",
  5: "טעון בדיקה",
}

// ============================================================================
// Source Info Interface
// ============================================================================

/** Complete source information for any data field */
export interface SourceInfo {
  /** Primary source name */
  primarySource: string
  /** Type of source */
  sourceType: SourceType
  /** Date of data retrieval/update */
  retrievalDate: string
  /** Source verification status */
  sourceStatus: SourceStatus
  /** Level of reliance */
  relianceLevel: RelianceLevel
  /** Optional note about reliance */
  relianceNote?: string
}

// ============================================================================
// Field Display Interface
// ============================================================================

/** Complete display info for any field - 4 layers as required */
export interface FieldDisplay<T = string> {
  /** Field label */
  label: string
  /** Field value (raw, as reported) */
  value: T | null
  /** Source information */
  source: SourceInfo
  /** Verification status */
  status: DisplayStatus
  /** If value is missing, the reason */
  missingReason?: MissingDataLabel
  /** If value is derived/normalized, the original raw value */
  rawValue?: string
  /** Attribution basis if applicable */
  attributionBasis?: AttributionBasis
  /** Human review status */
  reviewStatus?: ReviewStatus
  /** Reliability level */
  reliabilityLevel?: ReliabilityLevel
}

// ============================================================================
// Gap Display Interface
// ============================================================================

/** Information about a gap between sources - NEVER call it a violation */
export interface SourceGap {
  /** Description of the gap */
  gapType: "amount" | "date" | "donor" | "purpose" | "publication"
  /** Source A info */
  sourceA: {
    name: string
    status: "found" | "not-found"
    value?: string
  }
  /** Source B info */
  sourceB: {
    name: string
    status: "found" | "not-found"
    value?: string
  }
  /** Display text for the gap */
  gapDescription: string
}

// ============================================================================
// Date Display Interface
// ============================================================================

/** Complete date information with 3 layers */
export interface DateDisplay {
  /** Event date (e.g., donation received) */
  eventDate: string | null
  /** Legal deadline date */
  legalDeadline: string | null
  /** Date when data was found/retrieved */
  discoveryDate: string | null
  /** Whether legal deadline has passed */
  deadlinePassed: boolean
  /** Whether report was found before deadline */
  reportFoundBeforeDeadline: boolean | null
}

// ============================================================================
// Legal Disclaimers
// ============================================================================

export const LEGAL_DISCLAIMERS = {
  topBanner: {
    he: {
      primary: "המידע המוצג מבוסס על מקורות רשמיים ודיווחי הארגונים לרשם. התצוגה נועדה לשקיפות מידע ואינה מהווה קביעה משפטית, ממצא אכיפתי או חוות דעת.",
      secondary: "סיווג תורם כ'ישות מדינית זרה' מוצג רק כאשר קיימת אינדיקציה מבוססת־מקור; נתונים מסוימים עשויים להיות חלקיים או בהליכי השלמה.",
    },
    en: {
      primary: "The information displayed is based on official sources and organizations' reports to the Registrar. This display is intended for information transparency and does not constitute a legal determination, enforcement finding, or opinion.",
      secondary: "Classification of a donor as a 'foreign state entity' is displayed only when there is a source-based indication; some data may be partial or in the process of completion.",
    },
  },
  table: {
    he: "הטבלה מציגה מידע כפי שדווח או אותר, ולא מסקנות משפטיות.",
    en: "The table displays information as reported or found, not legal conclusions.",
  },
  chart: {
    he: "הפילוח מבוסס על נתונים שאותרו במקורות רשמיים/משניים ועל כללי שיוך תצוגתיים; חלק מהנתונים עשויים להיות חלקיים או טעוני בדיקה.",
    en: "The breakdown is based on data found in official/secondary sources and display attribution rules; some data may be partial or require verification.",
  },
  card: {
    he: "הכרטיס משקף מידע שאותר במקורות שנבדקו ואינו קובע ממצאים לגבי עמידה משפטית מלאה.",
    en: "This card reflects information found in checked sources and does not determine findings regarding full legal compliance.",
  },
  field: {
    he: "הערך משקף מקור שנבדק ואינו מהווה קביעה מלאה לגבי כלל חובות הדיווח או הפרסום.",
    en: "The value reflects a checked source and does not constitute a complete determination regarding all reporting or publication obligations.",
  },
  deadlinePassed: {
    he: "מועד הדיווח חלף, ולא אותר דיווח תואם במקור הרשמי שנבדק.",
    en: "The reporting deadline has passed, and no matching report was found in the checked official source.",
  },
}
