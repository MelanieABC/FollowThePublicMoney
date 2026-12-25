import type { Category, MatchRule } from "./types"

// Pre-defined categories based on the data analysis
export const categories: Category[] = [
  {
    id: "government",
    name: "Government & Public Institutions",
    nameHe: "ממשלה ומוסדות ציבוריים",
    description: "Donations from government agencies and public institutions",
    descriptionHe: "תרומות מגופים ממשלתיים ומוסדות ציבוריים",
    color: "#3b82f6",
    matchRules: [],
  },
  {
    id: "international-org",
    name: "International Organizations",
    nameHe: "ארגונים בינלאומיים",
    description: "United Nations bodies and other international organizations",
    descriptionHe: 'גופי האו"ם וארגונים בינלאומיים אחרים',
    color: "#22c55e",
    matchRules: [],
  },
  {
    id: "foundation",
    name: "Foundations & Trusts",
    nameHe: "קרנות ונאמנויות",
    description: "Private and public foundations, charitable trusts",
    descriptionHe: "קרנות פרטיות וציבוריות, נאמנויות צדקה",
    color: "#f59e0b",
    matchRules: [],
  },
  {
    id: "religious",
    name: "Religious Organizations",
    nameHe: "ארגונים דתיים",
    description: "Churches, religious institutions, and faith-based organizations",
    descriptionHe: "כנסיות, מוסדות דתיים וארגונים מבוססי אמונה",
    color: "#8b5cf6",
    matchRules: [],
  },
  {
    id: "ngo",
    name: "NGOs & Civil Society",
    nameHe: "ארגונים לא ממשלתיים וחברה אזרחית",
    description: "Non-governmental organizations and civil society groups",
    descriptionHe: "ארגונים לא ממשלתיים וקבוצות חברה אזרחית",
    color: "#ec4899",
    matchRules: [],
  },
  {
    id: "academic",
    name: "Academic & Research",
    nameHe: "אקדמיה ומחקר",
    description: "Universities, research institutions, and academic bodies",
    descriptionHe: "אוניברסיטאות, מוסדות מחקר וגופים אקדמיים",
    color: "#06b6d4",
    matchRules: [],
  },
  {
    id: "corporate",
    name: "Corporate & Business",
    nameHe: "תאגידים ועסקים",
    description: "Companies, corporations, and business entities",
    descriptionHe: "חברות, תאגידים וישויות עסקיות",
    color: "#64748b",
    matchRules: [],
  },
  {
    id: "individual",
    name: "Individual Donors",
    nameHe: "תורמים פרטיים",
    description: "Individual philanthropists and private donors",
    descriptionHe: "נדבנים פרטיים ותורמים פרטיים",
    color: "#f97316",
    matchRules: [],
  },
]

// Pre-defined match rules based on analyze-donors.js patterns
export const matchRules: MatchRule[] = [
  // USA patterns
  {
    id: "usa-gov",
    pattern: "USAID|ארה\"ב|United States|U.S. Department",
    category: "government",
    description: "US Government agencies and USAID",
    descriptionHe: 'סוכנויות ממשלת ארה"ב ו-USAID',
    examples: ["USAID", "U.S. Department of State"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  // EU patterns
  {
    id: "eu-gov",
    pattern: "European Union|EU |EIDHR|איחוד אירופי",
    category: "government",
    description: "European Union institutions and programs",
    descriptionHe: "מוסדות ותוכניות האיחוד האירופי",
    examples: ["European Union", "EIDHR"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  // UN patterns
  {
    id: "un-org",
    pattern: 'או"ם|United Nations|UNICEF|UNDP|UNHCR|OCHA|UN ',
    category: "international-org",
    description: "United Nations bodies and agencies",
    descriptionHe: 'גופי וסוכנויות האו"ם',
    examples: ["UNICEF", "UNDP", "UNHCR", "OCHA"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  // Foundation patterns
  {
    id: "foundation-generic",
    pattern: "Foundation|קרן |Trust|Stiftung",
    category: "foundation",
    description: "Foundations and charitable trusts",
    descriptionHe: "קרנות ונאמנויות צדקה",
    examples: ["Ford Foundation", "Open Society Foundation"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  // Religious patterns
  {
    id: "religious-church",
    pattern: "Church|כנסייה|Diocese|Catholic|Protestant",
    category: "religious",
    description: "Christian churches and institutions",
    descriptionHe: "כנסיות ומוסדות נוצריים",
    examples: ["Catholic Church", "Protestant Church"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  // Government agency patterns by country
  {
    id: "germany-gov",
    pattern: "גרמניה|German|Germany|GIZ|BMZ",
    category: "government",
    description: "German government agencies",
    descriptionHe: "סוכנויות ממשלת גרמניה",
    examples: ["GIZ", "BMZ", "German Foreign Ministry"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  {
    id: "uk-gov",
    pattern: "בריטניה|United Kingdom|UK |British|DFID",
    category: "government",
    description: "UK government agencies",
    descriptionHe: "סוכנויות ממשלת בריטניה",
    examples: ["DFID", "British Council"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  {
    id: "norway-gov",
    pattern: "נורווגיה|Norway|Norwegian|NORAD",
    category: "government",
    description: "Norwegian government agencies",
    descriptionHe: "סוכנויות ממשלת נורווגיה",
    examples: ["NORAD", "Norwegian Foreign Ministry"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  {
    id: "sweden-gov",
    pattern: "שוודיה|Sweden|Swedish|SIDA",
    category: "government",
    description: "Swedish government agencies",
    descriptionHe: "סוכנויות ממשלת שוודיה",
    examples: ["SIDA"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  {
    id: "netherlands-gov",
    pattern: "הולנד|Netherlands|Dutch|Holland",
    category: "government",
    description: "Dutch government agencies",
    descriptionHe: "סוכנויות ממשלת הולנד",
    examples: ["Dutch Foreign Ministry"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  {
    id: "switzerland-gov",
    pattern: "שוויץ|שווייץ|Switzerland|Swiss|SDC",
    category: "government",
    description: "Swiss government agencies",
    descriptionHe: "סוכנויות ממשלת שוויץ",
    examples: ["SDC", "Swiss Agency for Development"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  // NGO patterns
  {
    id: "ngo-generic",
    pattern: "NGO|עמותה|Association|Society|Organization",
    category: "ngo",
    description: "Non-governmental organizations",
    descriptionHe: "ארגונים לא ממשלתיים",
    examples: ["Human Rights Watch", "Amnesty International"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },
  // Academic patterns
  {
    id: "academic-uni",
    pattern: "University|אוניברסיטה|College|Institute|Research",
    category: "academic",
    description: "Universities and research institutions",
    descriptionHe: "אוניברסיטאות ומוסדות מחקר",
    examples: ["Harvard University", "MIT"],
    createdAt: "unknown",
    updatedAt: "unknown",
  },

  // ── NEW RULES (2026-04-09) ──────────────────────────────────────────────
  // US Democracy-promotion agencies
  {
    id: "usa-democracy",
    pattern: "NED|NDI|IRI|National Endowment for Democracy|National Democratic Institute|International Republican Institute",
    category: "government",
    description: "US democracy-promotion agencies (NED, NDI, IRI)",
    descriptionHe: "סוכנויות קידום דמוקרטיה אמריקאיות (NED, NDI, IRI)",
    examples: ["NED", "NDI", "IRI"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // UK development
  {
    id: "uk-dev",
    pattern: "DFID|FCDO|Foreign Commonwealth|Department for International Development",
    category: "government",
    description: "UK development agencies (DFID/FCDO)",
    descriptionHe: "סוכנויות פיתוח בריטיות (DFID/FCDO)",
    examples: ["DFID", "FCDO"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // Nordic development agencies
  {
    id: "nordic-dev",
    pattern: "NORAD|DANIDA|Norwegian Agency|Danish International Development",
    category: "government",
    description: "Nordic development agencies (NORAD, DANIDA)",
    descriptionHe: "סוכנויות פיתוח נורדיות (NORAD, DANIDA)",
    examples: ["NORAD", "DANIDA"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // Additional UN agencies
  {
    id: "un-additional",
    pattern: "UNESCO|UNRWA|FAO|ILO|World Bank|IBRD|IMF",
    category: "international-org",
    description: "Additional UN agencies and international financial institutions",
    descriptionHe: 'סוכנויות או"ם נוספות ומוסדות פיננסיים בינלאומיים',
    examples: ["UNESCO", "UNRWA", "World Bank", "FAO", "IMF"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // Holocaust / Claims Conference
  {
    id: "claims-conference",
    pattern: "Claims Conference|ועידת התביעות|Jewish Material Claims",
    category: "ngo",
    description: "Claims Conference — Holocaust restitution",
    descriptionHe: "ועידת התביעות — פיצויי שואה",
    examples: ["Claims Conference", "ועידת התביעות"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // Key foundations with multiple name variants
  {
    id: "osf-soros",
    pattern: "Open Society|OSF|Soros|סורוס|קרן חברה פתוחה",
    category: "foundation",
    description: "Open Society Foundations / Soros — multiple name variants",
    descriptionHe: "קרנות החברה הפתוחה / סורוס — וריאנטים רבים",
    examples: ["Open Society Foundations", "OSF", "Soros"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  {
    id: "nif-variants",
    pattern: "New Israel Fund|NIF|הקרן החדשה|קרן ישראל החדשה|Shatil|שתיל",
    category: "foundation",
    description: "New Israel Fund — includes Shatil operational arm",
    descriptionHe: "הקרן החדשה לישראל — כולל שתיל הזרוע הביצועית",
    examples: ["NIF", "New Israel Fund", "Shatil", "שתיל"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // Humanitarian NGOs
  {
    id: "humanitarian-ngos",
    pattern: "MSF|Médecins Sans Frontières|רופאים ללא גבולות|Mercy Corps|CARE International",
    category: "ngo",
    description: "International humanitarian NGOs (MSF, Mercy Corps, CARE)",
    descriptionHe: "ארגונים הומניטריים בינלאומיים (MSF, מרסי קורפס, CARE)",
    examples: ["MSF", "Mercy Corps", "CARE International"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // Religious aid organizations
  {
    id: "religious-aid",
    pattern: "DanChurchAid|DCA|Trocaire|CAFOD|Diakonia|דיאקוניה",
    category: "religious",
    description: "Church-based development organizations",
    descriptionHe: "ארגוני פיתוח דתיים (כנסייתיים)",
    examples: ["DanChurchAid", "Trocaire", "CAFOD", "Diakonia"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
  // Major US foundations
  {
    id: "us-foundations",
    pattern: "Rockefeller|רוקפלר|MacArthur|מקארתור|Ford Foundation|קרן פורד",
    category: "foundation",
    description: "Major US foundations (Rockefeller, MacArthur, Ford)",
    descriptionHe: "קרנות אמריקאיות מרכזיות (רוקפלר, מקארתור, פורד)",
    examples: ["Rockefeller Foundation", "MacArthur Foundation", "Ford Foundation"],
    createdAt: "2026-04-09",
    updatedAt: "2026-04-09",
  },
]

const GENERIC_MATCH_RULE_IDS = new Set([
  "foundation-generic",
  "ngo-generic",
  "academic-uni",
  "religious-church",
])

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function getRulePatterns(rule: MatchRule): string[] {
  return rule.pattern
    .split("|")
    .map((pattern) => pattern.trim())
    .filter(Boolean)
}

function patternMatches(donorName: string, pattern: string): boolean {
  const candidate = pattern.trim()
  if (!candidate) return false

  // Short Latin abbreviations such as EU, UN, UK and NIF are matched as tokens
  // to avoid accidental substring hits inside unrelated English words.
  if (/^[a-z0-9]{1,4}$/i.test(candidate)) {
    return new RegExp(`(^|[^a-z0-9])${escapeRegExp(candidate)}([^a-z0-9]|$)`, "i").test(donorName)
  }

  return donorName.toLowerCase().includes(candidate.toLowerCase())
}

function ruleSpecificity(rule: MatchRule): number {
  const longestPattern = Math.max(...getRulePatterns(rule).map((pattern) => pattern.length), 0)
  const genericPenalty = GENERIC_MATCH_RULE_IDS.has(rule.id) ? 100 : 0
  return longestPattern - genericPenalty
}

const documentedRulesBySpecificity = [...matchRules].sort(
  (a, b) => ruleSpecificity(b) - ruleSpecificity(a)
)

export function matchDonorToRule(donorName: string): MatchRule | null {
  const normalized = donorName.trim()
  if (!normalized) return null

  for (const rule of documentedRulesBySpecificity) {
    if (getRulePatterns(rule).some((pattern) => patternMatches(normalized, pattern))) {
      return rule
    }
  }

  return null
}

// Get category by ID
export function getCategoryById(id: string): Category | undefined {
  return categories.find((c) => c.id === id)
}

// Get match rules by category
export function getMatchRulesByCategory(categoryId: string): MatchRule[] {
  return matchRules.filter((r) => r.category === categoryId)
}

// Match a donor name to a category
export function matchDonorToCategory(donorName: string): string | null {
  return matchDonorToRule(donorName)?.category ?? null
}
