import type { Category, MatchRule } from "./types"
import {
  FUNDER_RULES,
  matchFunder,
  type FunderKind,
  type FunderRule,
} from "./funder-unification"

// Pre-defined high-level categories for methodology & documentation views
export const categories: Category[] = [
  {
    id: "government",
    name: "Government & Public Institutions",
    nameHe: "ממשלה ומוסדות ציבוריים",
    description: "Donations from foreign governments, ministries, embassies, and state aid agencies",
    descriptionHe: "תרומות מממשלות זרות, משרדי ממשלה, שגרירויות וסוכנויות סיוע ממשלתיות",
    color: "#3b82f6",
    matchRules: [],
  },
  {
    id: "international-org",
    name: "International Organizations",
    nameHe: "ארגונים בינלאומיים",
    description: "European Union, United Nations bodies, and other supranational organizations",
    descriptionHe: 'האיחוד האירופי, גופי האו"ם וארגונים על-לאומיים אחרים',
    color: "#22c55e",
    matchRules: [],
  },
  {
    id: "foundation",
    name: "Foundations & Trusts",
    nameHe: "קרנות ונאמנויות",
    description: "Political foundations (Stiftungen) and private philanthropic foundations",
    descriptionHe: "קרנות פוליטיות עצמאיות וקרנות פילנתרופיות פרטיות",
    color: "#f59e0b",
    matchRules: [],
  },
  {
    id: "religious",
    name: "Religious Organizations",
    nameHe: "ארגונים דתיים",
    description: "Churches, religious institutions, and faith-based development agencies",
    descriptionHe: "כנסיות, מוסדות דתיים וסוכנויות פיתוח כנסייתיות עצמאיות",
    color: "#8b5cf6",
    matchRules: [],
  },
  {
    id: "ngo",
    name: "NGOs & Civil Society",
    nameHe: "ארגונים לא ממשלתיים וחברה אזרחית",
    description: "Foreign non-governmental organizations and civil society grantmakers",
    descriptionHe: "ארגונים לא ממשלתיים זרים וגופי מענקים בינלאומיים",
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

const KIND_TO_CATEGORY: Record<FunderKind, string> = {
  state: "government",
  supranational: "international-org",
  "party-foundation": "foundation",
  "faith-based": "religious",
  ngo: "ngo",
  private: "foundation",
}

function funderRuleToMatchRule(rule: FunderRule): MatchRule {
  return {
    id: rule.id,
    pattern: rule.pattern.source,
    category: KIND_TO_CATEGORY[rule.kind],
    description: rule.nameEn,
    descriptionHe: rule.note ? `${rule.nameHe} — ${rule.note}` : rule.nameHe,
    examples: rule.evidence,
    createdAt: "single-source-of-truth",
    updatedAt: "single-source-of-truth",
  }
}

/** Derived directly from FUNDER_RULES (lib/data/funder-unification.ts) so
 *  documentation and runtime matching can never drift apart. */
export const matchRules: MatchRule[] = FUNDER_RULES.map(funderRuleToMatchRule)

const MATCH_RULE_BY_ID = new Map(matchRules.map((rule) => [rule.id, rule]))

export function matchDonorToRule(donorName: string): MatchRule | null {
  const { rule } = matchFunder(donorName)
  if (!rule) return null
  return MATCH_RULE_BY_ID.get(rule.id) ?? null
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
