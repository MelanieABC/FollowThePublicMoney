/**
 * DONOR CANONICALIZATION SYSTEM
 *
 * This module unifies varying donor name spellings into canonical entities.
 * Uses regex-based pattern matching for flexibility, with fallback rules
 * for unmatched entries.
 *
 * Based on patterns from the data.gov.il foreign donations dataset.
 */

import {
  categories as DOCUMENTED_CATEGORIES,
  matchDonorToRule,
  matchRules as DOCUMENTED_MATCH_RULES,
} from "./docs-data"
import type { MatchRule } from "./types"
import { normalizeSourceText, foldHebrewAcronymMark } from "./entity-matching"

export type EntityType =
  | "government"
  | "embassy"
  | "un_agency"
  | "ngo"
  | "foundation"
  | "religious"
  | "country"
  | "other"
  | "no-donation"

export interface CanonicalEntity {
  id: string
  nameEn: string
  nameHe: string
  countryId: string | null
  type: EntityType
  parentId?: string // For hierarchical relationships (e.g., USAID -> US Government)
}

export interface UnificationRule {
  id: string
  nameEn: string
  nameHe: string
  regex: RegExp
  type: EntityType
  countryId: string | null
  parentId?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// UNIFICATION RULES (ordered by specificity - most specific first)
// ─────────────────────────────────────────────────────────────────────────────
export const UNIFICATION_RULES: UnificationRule[] = [
  // ── USA ENTITIES ──────────────────────────────────────────────────────────
  {
    id: "usaid",
    nameEn: "USAID",
    nameHe: "הסוכנות האמריקאית לפיתוח בינלאומי (USAID)",
    regex: /USAID|US AID|U\.S\. Agency for International Development|סוכנות הפיתוח האמריקאית|הסוכנות לפיתוח בינ|Agency for International Development/i,
    type: "government",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "mepi",
    nameEn: "MEPI",
    nameHe: "יוזמת השותפות למזרח התיכון (MEPI)",
    regex: /MEPI/i,
    type: "government",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "usip",
    nameEn: "U.S. Institute of Peace",
    nameHe: "המכון האמריקאי לשלום (USIP)",
    regex: /USIP|United States Institute of Peace/i,
    type: "government",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "us-state-dept",
    nameEn: "U.S. Department of State",
    nameHe: "מחלקת המדינה האמריקאית",
    regex: /Department of State|PRM|STATE DEPT|BUREAU OF DEMOCRACY|DRL/i,
    type: "government",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "us-embassy",
    nameEn: "U.S. Embassy in Israel",
    nameHe: "שגרירות ארצות הברית",
    regex: /US EMBASSY|U\.S\. EMBASSY|שגרירות ארה"ב|שגרירות ארהב|שגרירות ארצות הברית/i,
    type: "embassy",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "ned",
    nameEn: "National Endowment for Democracy (NED)",
    nameHe: "הקרן הלאומית לדמוקרטיה (NED)",
    regex: /NED\b|National Endowment for Democracy|הקרן הלאומית לדמוקרטיה/i,
    type: "government",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "ndi",
    nameEn: "National Democratic Institute (NDI)",
    nameHe: "המכון הלאומי הדמוקרטי (NDI)",
    regex: /NDI\b|National Democratic Institute|המכון הלאומי הדמוקרטי/i,
    type: "government",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "iri",
    nameEn: "International Republican Institute (IRI)",
    nameHe: "המכון הרפובליקני הבינלאומי (IRI)",
    regex: /IRI\b|International Republican Institute|המכון הרפובליקני/i,
    type: "government",
    countryId: "usa",
    parentId: "usa-gov",
  },
  {
    id: "usa-gov",
    nameEn: "United States Government",
    nameHe: "ארצות הברית (ממשל)",
    regex: /ארה"ב|ארהב|ארצות הברית|USA\b|U\.S\.A|UNITED STATES|U\.S\.|US GOVERNMENT|ממשלת ארה/i,
    type: "country",
    countryId: "usa",
  },

  // ── UN AGENCIES ───────────────────────────────────────────────────────────
  {
    id: "unicef",
    nameEn: "UNICEF",
    nameHe: "יוניסף",
    regex: /UNICEF|יוניסף/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "undp",
    nameEn: "UNDP",
    nameHe: "תוכנית הפיתוח של האו״ם",
    regex: /UNDP|תוכנית הפיתוח של האו"ם/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "unhcr",
    nameEn: "UNHCR",
    nameHe: "נציבות האו״ם לפליטים",
    regex: /UNHCR|נציבות האו"ם לפליטים|נציבות הפליטים/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "unocha",
    nameEn: "UN OCHA",
    nameHe: 'משרד האו"ם לתיאום עניינים הומניטריים',
    regex: /UNOCHA|UN\/OCHA|OCHA|משרד האו"ם לתיאום עניינים הומניטריים|תיאום הומניטרי/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "who",
    nameEn: "WHO",
    nameHe: "ארגון הבריאות העולמי",
    regex: /WHO|World Health Organization|ארגון הבריאות העולמי/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "un-habitat",
    nameEn: "UN Habitat",
    nameHe: "תוכנית ההתיישבות של האו״ם",
    regex: /UN Habitat/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "un-women",
    nameEn: "UN Women",
    nameHe: "נשים האו״ם",
    regex: /UN Women|UNWOMEN/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "unesco",
    nameEn: "UNESCO",
    nameHe: "אונסקו",
    regex: /UNESCO|אונסקו/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "unrwa",
    nameEn: "UNRWA",
    nameHe: 'אונר"א',
    regex: /UNRWA|אונר"א|אונרא|Relief and Works Agency/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "fao",
    nameEn: "FAO",
    nameHe: "ארגון המזון והחקלאות",
    regex: /FAO\b|Food and Agriculture Organization|ארגון המזון והחקלאות/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "ilo",
    nameEn: "ILO",
    nameHe: "ארגון העבודה הבינלאומי",
    regex: /ILO\b|International Labour Organization|ארגון העבודה הבינלאומי/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "world-bank",
    nameEn: "World Bank",
    nameHe: "הבנק העולמי",
    regex: /WORLD BANK|IBRD|הבנק העולמי|IDA.*Association/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "imf",
    nameEn: "International Monetary Fund",
    nameHe: "קרן המטבע הבינלאומית",
    regex: /IMF\b|International Monetary Fund|קרן המטבע/i,
    type: "un_agency",
    countryId: "un",
    parentId: "un",
  },
  {
    id: "un",
    nameEn: "United Nations",
    nameHe: 'האומות המאוחדות (או"ם)',
    regex: /UN\b|או"ם|אום\b|UNITED NATIONS/i,
    type: "un_agency",
    countryId: "un",
  },

  // ── EUROPEAN UNION ────────────────────────────────────────────────────────
  {
    id: "eu-commission",
    nameEn: "European Commission",
    nameHe: "הנציבות האירופית",
    regex: /EUROPEAN COMMISSION|EU COMMISSION|EC\b|הנציבות האירופית|European Commission/i,
    type: "government",
    countryId: "eu",
    parentId: "eu",
  },
  {
    id: "eu",
    nameEn: "European Union",
    nameHe: "האיחוד האירופי",
    regex: /איחוד אירופי|האיחוד האירופי|EUROPEAN UNION|EU\b|הקהיליה האירופ|EIDHR|Delegation to Israel|ENI\b|ENP\b|European Neighbourhood|NEAR\b.*European/i,
    type: "government",
    countryId: "eu",
  },

  // ── GERMANY ───────────────────────────────────────────────────────────────
  {
    id: "giz",
    nameEn: "GIZ",
    nameHe: "החברה הגרמנית לשיתוף פעולה בינלאומי",
    regex: /GIZ/i,
    type: "government",
    countryId: "germany",
    parentId: "germany-gov",
  },
  {
    id: "bmz",
    nameEn: "BMZ",
    nameHe: "משרד לשיתוף פעולה כלכלי ופיתוח",
    regex: /BMZ/i,
    type: "government",
    countryId: "germany",
    parentId: "germany-gov",
  },
  {
    id: "ifa-zivik",
    nameEn: "IFA / ZIVIK",
    nameHe: "תוכנית ZIVIK",
    regex: /IFA|ZIVIK/i,
    type: "government",
    countryId: "germany",
    parentId: "germany-gov",
  },
  {
    id: "germany-embassy",
    nameEn: "German Embassy",
    nameHe: "שגרירות גרמניה",
    regex: /German Embassy|שגרירות גרמניה|DEUTSCHE BOTSCHAFT|גרמנית בישראל/i,
    type: "embassy",
    countryId: "germany",
    parentId: "germany-gov",
  },
  {
    id: "germany-mfa",
    nameEn: "German Foreign Ministry",
    nameHe: "משרד החוץ הגרמני",
    regex: /German Foreign Ministry|FEDERAL FOREIGN OFFICE/i,
    type: "government",
    countryId: "germany",
    parentId: "germany-gov",
  },
  {
    id: "heinrich-boell",
    nameEn: "Heinrich Boell Foundation",
    nameHe: "קרן היינריך בל",
    regex: /BOELL|היינריך בל|HEINRICH B.LL/i,
    type: "foundation",
    countryId: "germany",
  },
  {
    id: "rosa-luxemburg",
    nameEn: "Rosa Luxemburg Foundation",
    nameHe: "קרן רוזה לוקסמבורג",
    regex: /ROSA LUXEMBURG|רוזה לוקסמבורג|רוזה לוכסמבורג|רוזה לוקסנבורג/i,
    type: "foundation",
    countryId: "germany",
  },
  {
    id: "konrad-adenauer",
    nameEn: "Konrad Adenauer Foundation",
    nameHe: "קרן קונרד אדנאואר",
    regex: /KONRAD ADENAUER|קונרד אדנאואר/i,
    type: "foundation",
    countryId: "germany",
  },
  {
    id: "friedrich-ebert",
    nameEn: "Friedrich Ebert Foundation",
    nameHe: "קרן פרידריך אברט",
    regex: /FRIEDRICH EBERT|פרידריך אברט/i,
    type: "foundation",
    countryId: "germany",
  },
  {
    id: "friedrich-naumann",
    nameEn: "Friedrich Naumann Foundation",
    nameHe: "קרן פרידריך נאומן",
    regex: /FRIEDRICH NAUMANN|פרידריך נאומן/i,
    type: "foundation",
    countryId: "germany",
  },
  {
    id: "hanns-seidel",
    nameEn: "Hanns Seidel Foundation",
    nameHe: "קרן האנס זיידל",
    regex: /HANNS SEIDEL|האנס זיידל/i,
    type: "foundation",
    countryId: "germany",
  },
  {
    id: "misereor",
    nameEn: "MISEREOR",
    nameHe: "מיזריאור",
    regex: /MISEREOR|מיזריאור|KZE/i,
    type: "religious",
    countryId: "germany",
  },
  {
    id: "bread-for-world",
    nameEn: "Bread for the World",
    nameHe: "לחם לעולם",
    regex: /BREAD FOR THE WORLD|BFDW/i,
    type: "religious",
    countryId: "germany",
  },
  {
    id: "germany-gov",
    nameEn: "Germany (Government)",
    nameHe: "גרמניה (ממשל)",
    regex: /גרמניה|GERMAN|DEUTSCHE|GERMANY/i,
    type: "country",
    countryId: "germany",
  },

  // ── SWITZERLAND ───────────────────────────────────────────────────────────
  {
    id: "sdc",
    nameEn: "SDC (Switzerland)",
    nameHe: "הסוכנות השוויצרית לפיתוח",
    regex: /SDC|SWISS AGENCY FOR DEVELOPMENT|הסוכנות השוויצרית לפיתוח|Swiss Development Cooperation/i,
    type: "government",
    countryId: "switzerland",
    parentId: "switzerland-gov",
  },
  {
    id: "fdfa",
    nameEn: "FDFA (Switzerland)",
    nameHe: "משרד החוץ השוויצרי",
    regex: /FDFA|Swiss Federal Department/i,
    type: "government",
    countryId: "switzerland",
    parentId: "switzerland-gov",
  },
  {
    id: "switzerland-embassy",
    nameEn: "Swiss Embassy",
    nameHe: "שגרירות שוויץ",
    regex: /Swiss Embassy|שגרירות שוויץ/i,
    type: "embassy",
    countryId: "switzerland",
    parentId: "switzerland-gov",
  },
  {
    id: "switzerland-gov",
    nameEn: "Switzerland (Government)",
    nameHe: "שוויץ (ממשל)",
    regex: /שוויץ|שווייץ|שוייץ|SWISS|SWITZERLAND/i,
    type: "country",
    countryId: "switzerland",
  },

  // ── NETHERLANDS ───────────────────────────────────────────────────────────
  {
    id: "cordaid",
    nameEn: "Cordaid",
    nameHe: "קורדייד",
    regex: /Cordaid/i,
    type: "ngo",
    countryId: "netherlands",
  },
  {
    id: "netherlands-embassy",
    nameEn: "Embassy of the Netherlands",
    nameHe: "שגרירות הולנד",
    regex: /Embassy of the Netherlands|Dutch Embassy|שגרירות הולנד/i,
    type: "embassy",
    countryId: "netherlands",
    parentId: "netherlands-gov",
  },
  {
    id: "netherlands-gov",
    nameEn: "Netherlands (Government)",
    nameHe: "הולנד (ממשל)",
    regex: /הולנד|NETHERLANDS|DUTCH|Ministry of Foreign Affairs.*Netherlands|RVO|RNW/i,
    type: "country",
    countryId: "netherlands",
  },

  // ── UNITED KINGDOM ────────────────────────────────────────────────────────
  {
    id: "uk-embassy",
    nameEn: "British Embassy",
    nameHe: "שגרירות בריטניה",
    regex: /British Embassy|שגרירות בריטניה/i,
    type: "embassy",
    countryId: "uk",
    parentId: "uk-gov",
  },
  {
    id: "christian-aid",
    nameEn: "Christian Aid",
    nameHe: "כריסטיאן אייד",
    regex: /CHRISTIAN AID|כריסטיאן אייד/i,
    type: "ngo",
    countryId: "uk",
  },
  {
    id: "dfid-fcdo",
    nameEn: "FCDO (UK Development)",
    nameHe: "משרד הפיתוח הבריטי (FCDO)",
    regex: /DFID|FCDO|Foreign Commonwealth.*Development|Department for International Development/i,
    type: "government",
    countryId: "uk",
    parentId: "uk-gov",
  },
  {
    id: "uk-gov",
    nameEn: "United Kingdom (Government)",
    nameHe: "בריטניה (ממשל)",
    regex: /בריטניה|BRITISH|UK\b|UNITED KINGDOM|ENGLAND|אנגליה|הממלכה המאוחדת|FCO|FOREIGN AND COMMONWEALTH/i,
    type: "country",
    countryId: "uk",
  },

  // ── NORWAY ────────────────────────────────────────────────────────────────
  {
    id: "nrc",
    nameEn: "Norwegian Refugee Council (NRC)",
    nameHe: "מועצת הפליטים הנורבגית",
    regex: /REFUGEE COUNCIL|NRC|מועצת הפליטים הנורבגית|Norwegian Refigee/i,
    type: "ngo",
    countryId: "norway",
  },
  {
    id: "norway-embassy",
    nameEn: "Royal Norwegian Embassy",
    nameHe: "שגרירות נורבגיה",
    regex: /Royal Norwegian Embassy|Norwegian Embassy|שגרירות נורבגיה/i,
    type: "embassy",
    countryId: "norway",
    parentId: "norway-gov",
  },
  {
    id: "norad",
    nameEn: "NORAD (Norway)",
    nameHe: "הסוכנות הנורבגית לפיתוח (NORAD)",
    regex: /NORAD|Norwegian Agency for Development/i,
    type: "government",
    countryId: "norway",
    parentId: "norway-gov",
  },
  {
    id: "norway-gov",
    nameEn: "Norway (Government)",
    nameHe: "נורבגיה (ממשל)",
    regex: /נורבגיה|נורבגעיה|NORWEGIAN|NORWAY|Norwegian MFA|MINISTRY OF FOREIGN AFFAIRS.*NORWAY/i,
    type: "country",
    countryId: "norway",
  },

  // ── FRANCE ────────────────────────────────────────────────────────────────
  {
    id: "france-embassy",
    nameEn: "French Embassy",
    nameHe: "שגרירות צרפת",
    regex: /French Embassy|שגרירות צרפת|קונסוליה צרפת|Consulat General/i,
    type: "embassy",
    countryId: "france",
    parentId: "france-gov",
  },
  {
    id: "france-gov",
    nameEn: "France (Government)",
    nameHe: "צרפת (ממשל)",
    regex: /צרפת|FRENCH|FRANCE/i,
    type: "country",
    countryId: "france",
  },

  // ── CANADA ────────────────────────────────────────────────────────────────
  {
    id: "canada-embassy",
    nameEn: "Canadian Embassy",
    nameHe: "שגרירות קנדה",
    regex: /Canadian Embassy|Embassy of Canada|שגרירות קנדה/i,
    type: "embassy",
    countryId: "canada",
    parentId: "canada-gov",
  },
  {
    id: "canada-gov",
    nameEn: "Canada (Government)",
    nameHe: "קנדה (ממשל)",
    regex: /קנדה|CANADIAN|CANADA|Government of Canada|CFLI|GLOBAL AFFAIRS CANADA/i,
    type: "country",
    countryId: "canada",
  },

  // ── SWEDEN ────────────────────────────────────────────────────────────────
  {
    id: "sida",
    nameEn: "SIDA",
    nameHe: "הסוכנות השוודית לשיתוף פעולה בינלאומי",
    regex: /SIDA|SWEDISH INTERNATIONAL DEVELOPMENT|הסוכנות השוודית/i,
    type: "government",
    countryId: "sweden",
    parentId: "sweden-gov",
  },
  {
    id: "sweden-embassy",
    nameEn: "Swedish Embassy",
    nameHe: "שגרירות שוודיה",
    regex: /Swedish Embassy|שגרירות שוודיה/i,
    type: "embassy",
    countryId: "sweden",
    parentId: "sweden-gov",
  },
  {
    id: "church-of-sweden",
    nameEn: "Church of Sweden",
    nameHe: "כנסיית שוודיה",
    regex: /Church of Sweden|כנסיית שוודיה/i,
    type: "religious",
    countryId: "sweden",
  },
  {
    id: "sweden-gov",
    nameEn: "Sweden (Government)",
    nameHe: "שוודיה (ממשל)",
    regex: /שוודיה|שודיה|SWEDISH|SWEDEN|Swedish MFA|MINISTRY FOR FOREIGN AFFAIRS.*SWEDEN/i,
    type: "country",
    countryId: "sweden",
  },

  // ── SPAIN ─────────────────────────────────────────────────────────────────
  {
    id: "aecid",
    nameEn: "AECID",
    nameHe: "הסוכנות הספרדית לשיתוף פעולה בינלאומי",
    regex: /AECID/i,
    type: "government",
    countryId: "spain",
    parentId: "spain-gov",
  },
  {
    id: "spain-embassy",
    nameEn: "Spanish Embassy",
    nameHe: "שגרירות ספרד",
    regex: /Spanish Embassy|שגרירות ספרד/i,
    type: "embassy",
    countryId: "spain",
    parentId: "spain-gov",
  },
  {
    id: "spain-gov",
    nameEn: "Spain (Government)",
    nameHe: "ספרד (ממשל)",
    regex: /ספרד|SPAIN|SPANISH|Spanish Cooperation/i,
    type: "country",
    countryId: "spain",
  },

  // ── OTHER EMBASSIES ───────────────────────────────────────────────────────
  {
    id: "poland-embassy",
    nameEn: "Polish Embassy",
    nameHe: "שגרירות פולין",
    regex: /שגרירות פולין|Polish Embassy/i,
    type: "embassy",
    countryId: "poland",
    parentId: "poland-gov",
  },
  {
    id: "italy-embassy",
    nameEn: "Italian Embassy",
    nameHe: "שגרירות איטליה",
    regex: /שגרירות איטליה|Italian Embassy|Italian Consulate/i,
    type: "embassy",
    countryId: "italy",
    parentId: "italy-gov",
  },
  {
    id: "japan-embassy",
    nameEn: "Japanese Embassy",
    nameHe: "שגרירות יפן",
    regex: /שגרירות יפן|Japanese Embassy/i,
    type: "embassy",
    countryId: "japan",
    parentId: "japan-gov",
  },
  {
    id: "austria-embassy",
    nameEn: "Austrian Embassy",
    nameHe: "שגרירות אוסטריה",
    regex: /שגרירות אוסטריה|Austrian Embassy/i,
    type: "embassy",
    countryId: "austria",
    parentId: "austria-gov",
  },
  {
    id: "ireland-embassy",
    nameEn: "Irish Embassy",
    nameHe: "שגרירות אירלנד",
    regex: /שגרירות אירלנד|Irish Embassy/i,
    type: "embassy",
    countryId: "ireland",
    parentId: "ireland-gov",
  },
  {
    id: "finland-embassy",
    nameEn: "Finnish Embassy",
    nameHe: "שגרירות פינלנד",
    regex: /שגרירות פינלנד|Finnish Embassy|Embassy of Finland/i,
    type: "embassy",
    countryId: "finland",
    parentId: "finland-gov",
  },
  {
    id: "australia-embassy",
    nameEn: "Australian Embassy",
    nameHe: "שגרירות אוסטרליה",
    regex: /שגרירות אוסטרליה|Australian Embassy/i,
    type: "embassy",
    countryId: "australia",
    parentId: "australia-gov",
  },
  {
    id: "denmark-embassy",
    nameEn: "Danish Embassy",
    nameHe: "שגרירות דנמרק",
    regex: /שגרירות דנמרק|Danish Embassy/i,
    type: "embassy",
    countryId: "denmark",
    parentId: "denmark-gov",
  },
  {
    id: "czech-embassy",
    nameEn: "Czech Embassy",
    nameHe: "שגרירות צ'כיה",
    regex: /שגרירות צ'כיה|Czech Embassy/i,
    type: "embassy",
    countryId: "czechia",
    parentId: "czechia-gov",
  },

  // ── OTHER COUNTRIES ───────────────────────────────────────────────────────
  {
    id: "danida",
    nameEn: "DANIDA (Denmark)",
    nameHe: "הסוכנות הדנית לפיתוח (DANIDA)",
    regex: /DANIDA|Danish International Development/i,
    type: "government",
    countryId: "denmark",
    parentId: "denmark-gov",
  },
  {
    id: "denmark-gov",
    nameEn: "Denmark (Government)",
    nameHe: "דנמרק (ממשל)",
    regex: /דנמרק|DANISH|DENMARK/i,
    type: "country",
    countryId: "denmark",
  },
  {
    id: "belgium-gov",
    nameEn: "Belgium (Government)",
    nameHe: "בלגיה (ממשל)",
    regex: /בלגיה|BELGIUM|BELGIAN/i,
    type: "country",
    countryId: "belgium",
  },
  {
    id: "ireland-gov",
    nameEn: "Ireland (Government)",
    nameHe: "אירלנד (ממשל)",
    regex: /אירלנד|IRELAND|IRISH/i,
    type: "country",
    countryId: "ireland",
  },
  {
    id: "italy-gov",
    nameEn: "Italy (Government)",
    nameHe: "איטליה (ממשל)",
    regex: /איטליה|ITALY|ITALIAN/i,
    type: "country",
    countryId: "italy",
  },
  {
    id: "japan-gov",
    nameEn: "Japan (Government)",
    nameHe: "יפן (ממשל)",
    regex: /יפן|JAPAN|JAPANESE/i,
    type: "country",
    countryId: "japan",
  },
  {
    id: "finland-gov",
    nameEn: "Finland (Government)",
    nameHe: "פינלנד (ממשל)",
    regex: /פינלנד|FINLAND|FINNISH/i,
    type: "country",
    countryId: "finland",
  },
  {
    id: "australia-gov",
    nameEn: "Australia (Government)",
    nameHe: "אוסטרליה (ממשל)",
    regex: /אוסטרליה|AUSTRALIA|AUSTRALIAN/i,
    type: "country",
    countryId: "australia",
  },
  {
    id: "austria-gov",
    nameEn: "Austria (Government)",
    nameHe: "אוסטריה (ממשל)",
    regex: /אוסטריה|AUSTRIAN|AUSTRIA/i,
    type: "country",
    countryId: "austria",
  },
  {
    id: "newzealand-gov",
    nameEn: "New Zealand (Government)",
    nameHe: "ניו זילנד (ממשל)",
    regex: /ניו זילנד|NEW ZEALAND/i,
    type: "country",
    countryId: "newzealand",
  },
  {
    id: "czechia-gov",
    nameEn: "Czech Republic (Government)",
    nameHe: "צ'כיה (ממשל)",
    regex: /צ'כיה|CZECH/i,
    type: "country",
    countryId: "czechia",
  },
  {
    id: "poland-gov",
    nameEn: "Poland (Government)",
    nameHe: "פולין (ממשל)",
    regex: /פולין|POLAND|POLISH/i,
    type: "country",
    countryId: "poland",
  },
  {
    id: "hungary-gov",
    nameEn: "Hungary (Government)",
    nameHe: "הונגריה (ממשל)",
    regex: /הונגריה|HUNGARY|HUNGARIAN/i,
    type: "country",
    countryId: "hungary",
  },

  // ── INTERNATIONAL NGOS & FOUNDATIONS ──────────────────────────────────────
  {
    id: "eed",
    nameEn: "European Endowment for Democracy",
    nameHe: "הקרן האירופית לדמוקרטיה",
    regex: /EED|European Endowment for Democracy/i,
    type: "foundation",
    countryId: "eu",
  },
  {
    id: "oxfam",
    nameEn: "OXFAM",
    nameHe: "אוקספם",
    regex: /OXFAM|אוקספם|Novib/i,
    type: "ngo",
    countryId: null,
  },
  {
    id: "world-vision",
    nameEn: "World Vision",
    nameHe: "וורלד ויז'ן",
    regex: /WORLD VISION|וורלד ויז'ן/i,
    type: "ngo",
    countryId: null,
  },
  {
    id: "pef",
    nameEn: "PEF Israel Endowment Funds",
    nameHe: "קרנות ההקדש לישראל",
    regex: /PEF|P\.E\.F|Endowment Funds Inc/i,
    type: "foundation",
    countryId: "usa",
  },
  {
    id: "icrc",
    nameEn: "International Committee of the Red Cross",
    nameHe: "הצלב האדום הבינלאומי",
    regex: /RED CROSS|צלב אדום|ICRC/i,
    type: "ngo",
    countryId: null,
  },
  {
    id: "ford-foundation",
    nameEn: "Ford Foundation",
    nameHe: "קרן פורד",
    regex: /FORD FOUNDATION|קרן פורד/i,
    type: "foundation",
    countryId: "usa",
  },
  {
    id: "havatzelet",
    nameEn: "Havatzelet Foundation",
    nameHe: "קרן חבצלת",
    regex: /HAVATZELET|חבצלת/i,
    type: "foundation",
    countryId: null,
  },
  {
    id: "amnesty",
    nameEn: "Amnesty International",
    nameHe: "אמנסטי אינטרנשיונל",
    regex: /AMNESTY|אמנסטי/i,
    type: "ngo",
    countryId: null,
  },
  {
    id: "hrw",
    nameEn: "Human Rights Watch",
    nameHe: "הומן רייטס ווטש",
    regex: /HUMAN RIGHTS WATCH|HRW/i,
    type: "ngo",
    countryId: null,
  },
  {
    id: "osf",
    nameEn: "Open Society Foundations",
    nameHe: "קרן החברה הפתוחה",
    regex: /OPEN SOCIETY|OSF\b|קרן חברה פתוחה|קרן החברה הפתוחה|SOROS|סורוס|George Soros/i,
    type: "foundation",
    countryId: null,
  },
  {
    id: "nif",
    nameEn: "New Israel Fund",
    nameHe: "הקרן החדשה לישראל",
    regex: /NEW ISRAEL FUND|NIF\b|הקרן החדשה לישראל|הקרן החדשה|קרן ישראל החדשה|SHATIL|שתיל/i,
    type: "foundation",
    countryId: "usa",
  },

  // ── PM-PRIORITY ADDITIONS ─────────────────────────────────────────────────
  {
    id: "claims-conference",
    nameEn: "Claims Conference",
    nameHe: "ועידת התביעות",
    regex: /CLAIMS CONFERENCE|ועידת התביעות|Conference on Jewish Material Claims|JCC\b/i,
    type: "ngo",
    countryId: "usa",
  },

  // ── ADDITIONAL NGOS & FOUNDATIONS ─────────────────────────────────────────
  {
    id: "msf",
    nameEn: "Doctors Without Borders (MSF)",
    nameHe: "רופאים ללא גבולות",
    regex: /MSF\b|Médecins Sans Frontières|Medecins Sans Frontieres|רופאים ללא גבולות|Doctors Without Borders/i,
    type: "ngo",
    countryId: null,
  },
  {
    id: "diakonia",
    nameEn: "Diakonia",
    nameHe: "דיאקוניה",
    regex: /DIAKONIA|דיאקוניה/i,
    type: "ngo",
    countryId: "sweden",
  },
  {
    id: "danchurchaid",
    nameEn: "DanChurchAid",
    nameHe: "דנצ'רצ'אייד",
    regex: /DanChurchAid|DCA\b|דנצ'רצ'אייד/i,
    type: "religious",
    countryId: "denmark",
  },
  {
    id: "trocaire",
    nameEn: "Trocaire",
    nameHe: "טרוקר",
    regex: /TROCAIRE|Trócaire|טרוקר/i,
    type: "religious",
    countryId: "ireland",
  },
  {
    id: "cafod",
    nameEn: "CAFOD",
    nameHe: "CAFOD",
    regex: /CAFOD|Catholic Agency for Overseas Development/i,
    type: "religious",
    countryId: "uk",
  },
  {
    id: "map",
    nameEn: "Medical Aid for Palestinians",
    nameHe: "סיוע רפואי לפלסטינים",
    regex: /Medical Aid for Palestinians|MAP\b.*Palestinian/i,
    type: "ngo",
    countryId: "uk",
  },
  {
    id: "rockefeller",
    nameEn: "Rockefeller Foundation",
    nameHe: "קרן רוקפלר",
    regex: /ROCKEFELLER|רוקפלר/i,
    type: "foundation",
    countryId: "usa",
  },
  {
    id: "macarthur",
    nameEn: "MacArthur Foundation",
    nameHe: "קרן מקארתור",
    regex: /MACARTHUR|מקארתור/i,
    type: "foundation",
    countryId: "usa",
  },
  {
    id: "cida-gac",
    nameEn: "Global Affairs Canada (CIDA)",
    nameHe: "ענייני גלובליים קנדה (CIDA)",
    regex: /CIDA\b|Global Affairs Canada/i,
    type: "government",
    countryId: "canada",
    parentId: "canada-gov",
  },
  {
    id: "war-on-want",
    nameEn: "War on Want",
    nameHe: "מלחמה במחסור",
    regex: /WAR ON WANT|מלחמה במחסור/i,
    type: "ngo",
    countryId: "uk",
  },
  {
    id: "medico-intl",
    nameEn: "Medico International",
    nameHe: "מדיקו אינטרנשיונל",
    regex: /MEDICO INTERNATIONAL|MEDICO INT/i,
    type: "ngo",
    countryId: "germany",
  },
  {
    id: "acted",
    nameEn: "ACTED",
    nameHe: "ACTED",
    regex: /ACTED\b/i,
    type: "ngo",
    countryId: "france",
  },
  {
    id: "mercy-corps",
    nameEn: "Mercy Corps",
    nameHe: "מרסי קורפס",
    regex: /MERCY CORPS|מרסי קורפס/i,
    type: "ngo",
    countryId: "usa",
  },
  {
    id: "care-intl",
    nameEn: "CARE International",
    nameHe: "קר אינטרנשיונל",
    regex: /CARE INTERNATIONAL|CARE\b.*International/i,
    type: "ngo",
    countryId: null,
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// NO-DONATION PATTERNS (entries to exclude from statistics)
// ─────────────────────────────────────────────────────────────────────────────
const NO_DONATION_PATTERNS = [
  /^$/,
  /^אין$/i,
  /^אין תרומה$/i,
  /^אין תרומות$/i,
  /^לא קבלנו תרומות$/i,
  /^לא קיבלנו$/i,
  /^לא קיבלנו תרומה$/i,
  /^לא קיבלנו תרומות$/i,
  /^לא קיבלנו תרומה מישות זרה$/i,
  /^לא קיבלנו תרומות מישות זרה$/i,
  /^לא קיבלנו תרומה מישות מדינית זרה$/i,
  /^לא קיבלנו תרומות מישות מדינית זרה$/i,
  /^לא התקבלו תרומות$/i,
  /^לא התקבלו תרומות מישות זרה$/i,
  /^לא התקבלו תרומות מישות מדינית זרה$/i,
  /^-$/,
  /^0$/,
]

export function isNoDonation(rawName: string): boolean {
  const trimmed = rawName.trim()
  return NO_DONATION_PATTERNS.some(pattern => pattern.test(trimmed))
}

// ─────────────────────────────────────────────────────────────────────────────
// RESOLUTION FUNCTION
// ─────────────────────────────────────────────────────────────────────────────
export interface ResolvedEntity {
  id: string
  nameEn: string
  nameHe: string
  countryId: string | null
  type: EntityType
  parentId?: string
  matchedByRule: boolean
}

const UNKNOWN_ENTITY: ResolvedEntity = {
  id: "unknown",
  nameEn: "Unknown",
  nameHe: "לא ידוע",
  countryId: null,
  type: "other",
  matchedByRule: false,
}

const DOCUMENTED_CATEGORY_TYPE: Record<string, EntityType> = {
  government: "government",
  "international-org": "un_agency",
  foundation: "foundation",
  religious: "religious",
  ngo: "ngo",
  academic: "other",
  corporate: "other",
  individual: "other",
}

const DOCUMENTED_RULE_COUNTRY: Record<string, string | null> = {
  "usa-gov": "usa",
  "usa-democracy": "usa",
  "us-foundations": "usa",
  "nif-variants": "usa",
  "uk-gov": "uk",
  "uk-dev": "uk",
  "germany-gov": "germany",
  "norway-gov": "norway",
  "sweden-gov": "sweden",
  "netherlands-gov": "netherlands",
  "switzerland-gov": "switzerland",
  "eu-gov": "eu",
  "un-org": "un",
  "un-additional": "un",
}

const DOCUMENTED_CATEGORY_BY_ID = new Map(DOCUMENTED_CATEGORIES.map((category) => [category.id, category]))

function entityFromDocumentedRule(rule: MatchRule): CanonicalEntity {
  const category = DOCUMENTED_CATEGORY_BY_ID.get(rule.category)

  return {
    id: rule.id,
    nameEn: rule.description || category?.name || rule.id,
    nameHe: rule.descriptionHe || category?.nameHe || rule.description || rule.id,
    countryId: DOCUMENTED_RULE_COUNTRY[rule.id] ?? null,
    type: DOCUMENTED_CATEGORY_TYPE[rule.category] ?? "other",
  }
}

const DOCUMENTED_CANONICAL_ENTITIES: Record<string, CanonicalEntity> = Object.fromEntries(
  DOCUMENTED_MATCH_RULES.map((rule) => [rule.id, entityFromDocumentedRule(rule)])
)

/**
 * Resolves a raw donor name to a canonical entity using regex-based rules.
 * Falls back to smart detection for embassy/government prefixes.
 */
export function resolveCanonicalEntity(rawName: string): ResolvedEntity {
  // Single normalization entry point for every reported donor name. Handles the
  // publisher's tilde substitution (which stands for BOTH a gershayim and a
  // comma, depending on position) and folds the literal U+05F4/U+05F3 marks onto
  // their ASCII forms, so "נציבות האו״ם" and "נציבות האו~ם" resolve identically.
  // The caller keeps rawDonorName for the audit trail.
  const trimmed = normalizeSourceText(rawName)

  if (!trimmed || isNoDonation(trimmed)) {
    return {
      id: "no-donation",
      nameEn: "No Donation",
      nameHe: "אין תרומה",
      countryId: null,
      type: "no-donation",
      matchedByRule: true,
    }
  }

  // The public documentation tab is the source of truth for deterministic
  // donor-name grouping. Apply those older documented rules before the newer
  // granular entity dictionary, so the dashboard and documentation agree.
  // matchDonorToRule compares acronym-mark-insensitively, so the bare spelling
  // ("נציבות האום לפליטים") reaches the same documented grouping as its marked
  // siblings instead of falling through to a different dashboard bucket.
  const documentedRule = matchDonorToRule(trimmed)
  if (documentedRule) {
    const entity = entityFromDocumentedRule(documentedRule)
    return {
      ...entity,
      matchedByRule: true,
    }
  }

  // Try each rule in order (most specific first)
  for (const rule of UNIFICATION_RULES) {
    if (rule.regex.test(trimmed)) {
      return {
        id: rule.id,
        nameEn: rule.nameEn,
        nameHe: rule.nameHe,
        countryId: rule.countryId,
        type: rule.type,
        parentId: rule.parentId,
        matchedByRule: true,
      }
    }
  }

  // Second pass: acronym-mark-insensitive. The feed writes the gershayim as ",
  // ״, ~ or as nothing at all, so `נציבות האום לפליטים` misses a rule written as
  // `נציבות האו"ם לפליטים`. Folding the mark on BOTH sides matches those without
  // adding a spelling alternative to every acronym-bearing rule.
  //
  // Deliberately a SECOND pass: any name the exact patterns above already match
  // keeps its existing result, so this can only add matches, never change one.
  // Note the asymmetry: the REPORTED name is usually the one missing the mark
  // ("נציבות האום לפליטים"), so folding it is often a no-op. The rule PATTERN is
  // the side that carries the mark. So this pass must run regardless of whether
  // the name itself changed — only the pattern needs to.
  const folded = foldHebrewAcronymMark(trimmed)
  for (const rule of UNIFICATION_RULES) {
    const foldedPattern = foldHebrewAcronymMark(rule.regex.source)
    if (foldedPattern === rule.regex.source) continue
    if (new RegExp(foldedPattern, rule.regex.flags).test(folded)) {
      return {
        id: rule.id,
        nameEn: rule.nameEn,
        nameHe: rule.nameHe,
        countryId: rule.countryId,
        type: rule.type,
        parentId: rule.parentId,
        matchedByRule: true,
      }
    }
  }

  // Fallback: detect embassy/government prefixes
  if (/^(שגרירות|קונסוליית)\s+/i.test(trimmed)) {
    const countryName = trimmed.replace(/^(שגרירות|קונסוליית)\s+/i, "").trim()
    return {
      id: `embassy-${countryName.toLowerCase().replace(/\s+/g, "-")}`,
      nameEn: `Embassy of ${countryName}`,
      nameHe: trimmed,
      countryId: null,
      type: "embassy",
      matchedByRule: false,
    }
  }

  if (/^(ממשלת|משרד החוץ של)\s+/i.test(trimmed)) {
    const countryName = trimmed.replace(/^(ממשלת|משרד החוץ של)\s+/i, "").trim()
    return {
      id: `gov-${countryName.toLowerCase().replace(/\s+/g, "-")}`,
      nameEn: `Government of ${countryName}`,
      nameHe: trimmed,
      countryId: null,
      type: "government",
      matchedByRule: false,
    }
  }

  // No match - return the raw name as-is
  return {
    ...UNKNOWN_ENTITY,
    nameHe: trimmed,
    nameEn: trimmed,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CANONICAL ENTITIES LOOKUP (for UI display)
// ─────────────────────────────────────────────────────────────────────────────
export const CANONICAL_ENTITIES: Record<string, CanonicalEntity> = Object.fromEntries(
  [
    ...UNIFICATION_RULES.map(rule => [
      rule.id,
      {
        id: rule.id,
        nameEn: rule.nameEn,
        nameHe: rule.nameHe,
        countryId: rule.countryId,
        type: rule.type,
        parentId: rule.parentId,
      },
    ] as const),
    ...Object.entries(DOCUMENTED_CANONICAL_ENTITIES),
  ]
)

// ─────────────────────────────────────────────────────────────────────────────
// ALIAS AGGREGATION (for Entity Unification tool)
// ─────────────────────────────────────────────────────────────────────────────
export interface EntityAliasGroup {
  canonicalId: string
  canonicalNameEn: string
  canonicalNameHe: string
  countryId: string | null
  type: EntityType
  parentId?: string
  aliases: string[]         // unique raw names that resolved to this entity
  totalAmountILS: number
  donationCount: number
  recipientOrgNumbers: string[] // unique orgs that received
}

/**
 * Groups all donations by their resolved canonical entity,
 * collecting every raw name variant and aggregating totals.
 * This powers the "before vs after" unification view.
 */
export function buildEntityAliasGroups(
  donations: Array<{
    rawDonorName: string
    donorId: string
    donorNameEn: string
    donorNameHe: string
    donorCountry: string | null
    donorType: string
    donorParentId?: string
    amountILS: number
    recipientOrgNumber: string
  }>
): EntityAliasGroup[] {
  const groups = new Map<string, {
    canonicalNameEn: string
    canonicalNameHe: string
    countryId: string | null
    type: EntityType
    parentId?: string
    aliases: Set<string>
    totalAmountILS: number
    donationCount: number
    recipientOrgNumbers: Set<string>
  }>()

  for (const d of donations) {
    const existing = groups.get(d.donorId)
    if (existing) {
      existing.aliases.add(d.rawDonorName)
      existing.totalAmountILS += d.amountILS
      existing.donationCount++
      existing.recipientOrgNumbers.add(d.recipientOrgNumber)
    } else {
      groups.set(d.donorId, {
        canonicalNameEn: d.donorNameEn,
        canonicalNameHe: d.donorNameHe,
        countryId: d.donorCountry,
        type: d.donorType as EntityType,
        parentId: d.donorParentId,
        aliases: new Set([d.rawDonorName]),
        totalAmountILS: d.amountILS,
        donationCount: 1,
        recipientOrgNumbers: new Set<string>([d.recipientOrgNumber]),
      })
    }
  }

  return Array.from(groups.entries())
    .map(([id, g]) => ({
      canonicalId: id,
      canonicalNameEn: g.canonicalNameEn,
      canonicalNameHe: g.canonicalNameHe,
      countryId: g.countryId,
      type: g.type,
      parentId: g.parentId,
      aliases: Array.from(g.aliases),
      totalAmountILS: g.totalAmountILS,
      donationCount: g.donationCount,
      recipientOrgNumbers: Array.from(g.recipientOrgNumbers),
    }))
    .filter(g => g.canonicalId !== "no-donation" && g.canonicalId !== "unknown")
    .sort((a, b) => b.totalAmountILS - a.totalAmountILS)
}
