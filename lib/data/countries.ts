import type { CountryPattern } from "./types"

export const countryPatterns: CountryPattern[] = [
  {
    id: "usa",
    label: "United States",
    labelHe: "ארצות הברית",
    patterns: [/ארצות הברית/i, /ארה/i, /USA/i, /UNITED STATES/i, /U\.S\./i],
    flag: "🇺🇸",
  },
  {
    id: "germany",
    label: "Germany",
    labelHe: "גרמניה",
    patterns: [/גרמניה/i, /GERMAN/i, /GERMANY/i, /DEUTSCHE/i],
    flag: "🇩🇪",
  },
  {
    id: "uk",
    label: "United Kingdom",
    labelHe: "בריטניה",
    patterns: [
      /בריטניה/i,
      /UK\b/i,
      /UNITED KINGDOM/i,
      /BRITISH/i,
      /אנגליה/i,
      /ENGLAND/i,
    ],
    flag: "🇬🇧",
  },
  {
    id: "norway",
    label: "Norway",
    labelHe: "נורווגיה",
    patterns: [/נורבגיה/i, /נורווגיה/i, /NORWEG/i, /NORWAY/i],
    flag: "🇳🇴",
  },
  {
    id: "switzerland",
    label: "Switzerland",
    labelHe: "שווייץ",
    patterns: [/שוויץ/i, /שווייץ/i, /שוייץ/i, /SWISS/i, /SWITZERLAND/i],
    flag: "🇨🇭",
  },
  {
    id: "netherlands",
    label: "Netherlands",
    labelHe: "הולנד",
    patterns: [/הולנד/i, /NETHERLANDS/i, /DUTCH/i, /HOLLAND/i],
    flag: "🇳🇱",
  },
  {
    id: "sweden",
    label: "Sweden",
    labelHe: "שוודיה",
    patterns: [/שוודיה/i, /שודיה/i, /SWED/i],
    flag: "🇸🇪",
  },
  {
    id: "france",
    label: "France",
    labelHe: "צרפת",
    patterns: [/צרפת/i, /FRENCH/i, /FRANCE/i],
    flag: "🇫🇷",
  },
  {
    id: "canada",
    label: "Canada",
    labelHe: "קנדה",
    patterns: [/קנדה/i, /CANAD/i],
    flag: "🇨🇦",
  },
  {
    id: "eu",
    label: "European Union",
    labelHe: "האיחוד האירופי",
    patterns: [/איחוד אירופי/i, /EUROPEAN UNION/i, /\bEU\b/i, /EIDHR/i],
    flag: "🇪🇺",
  },
  {
    id: "un",
    label: "United Nations",
    labelHe: 'האו"ם',
    patterns: [
      /או"ם/i,
      /אום\b/i,
      /UNITED NATIONS/i,
      /\bUN\b/i,
      /UNICEF/i,
      /UNDP/i,
      /UNHCR/i,
      /OCHA/i,
    ],
    flag: "🇺🇳",
  },
  {
    id: "denmark",
    label: "Denmark",
    labelHe: "דנמרק",
    patterns: [/דנמרק/i, /DANISH/i, /DENMARK/i, /DANIDA/i],
    flag: "🇩🇰",
  },
  {
    id: "belgium",
    label: "Belgium",
    labelHe: "בלגיה",
    patterns: [/בלגיה/i, /BELGIUM/i, /BELGIAN/i],
    flag: "🇧🇪",
  },
  {
    id: "ireland",
    label: "Ireland",
    labelHe: "אירלנד",
    patterns: [/אירלנד/i, /IRELAND/i, /IRISH/i],
    flag: "🇮🇪",
  },
  {
    id: "italy",
    label: "Italy",
    labelHe: "איטליה",
    patterns: [/איטליה/i, /ITALY/i, /ITALIAN/i],
    flag: "🇮🇹",
  },
  {
    id: "japan",
    label: "Japan",
    labelHe: "יפן",
    patterns: [/יפן/i, /JAPAN/i],
    flag: "🇯🇵",
  },
  {
    id: "finland",
    label: "Finland",
    labelHe: "פינלנד",
    patterns: [/פינלנד/i, /FINLAND/i, /FINNISH/i],
    flag: "🇫🇮",
  },
  {
    id: "australia",
    label: "Australia",
    labelHe: "אוסטרליה",
    patterns: [/אוסטרליה/i, /AUSTRALIA/i],
    flag: "🇦🇺",
  },
  {
    id: "austria",
    label: "Austria",
    labelHe: "אוסטריה",
    patterns: [/אוסטריה/i, /AUSTRIA/i],
    flag: "🇦🇹",
  },
  {
    id: "spain",
    label: "Spain",
    labelHe: "ספרד",
    patterns: [/ספרד/i, /SPAIN/i, /SPANISH/i, /AECID/i],
    flag: "🇪🇸",
  },
  {
    id: "poland",
    label: "Poland",
    labelHe: "פולין",
    patterns: [/פולין/i, /POLAND/i, /POLISH/i],
    flag: "🇵🇱",
  },
  {
    id: "czech",
    label: "Czech Republic",
    labelHe: "צ׳כיה",
    patterns: [/צ'כיה/i, /צ~כיה/i, /CZECH/i],
    flag: "🇨🇿",
  },
  {
    id: "newZealand",
    label: "New Zealand",
    labelHe: "ניו זילנד",
    patterns: [/ניו זילנד/i, /NEW ZEALAND/i],
    flag: "🇳🇿",
  },
  {
    id: "hungary",
    label: "Hungary",
    labelHe: "הונגריה",
    patterns: [/הונגריה/i, /HUNGARY/i, /HUNGARIAN/i],
    flag: "🇭🇺",
  },
  {
    id: "china",
    label: "China",
    labelHe: "סין",
    patterns: [/סין/i, /CHINA/i, /CHINESE/i],
    flag: "🇨🇳",
  },
  {
    id: "brazil",
    label: "Brazil",
    labelHe: "ברזיל",
    patterns: [/ברזיל/i, /BRAZIL/i, /BRAZILIAN/i],
    flag: "🇧🇷",
  },
  {
    id: "argentina",
    label: "Argentina",
    labelHe: "ארגנטינה",
    patterns: [/ארגנטינה/i, /ARGENTINA/i],
    flag: "🇦🇷",
  },
  {
    id: "romania",
    label: "Romania",
    labelHe: "רומניה",
    patterns: [/רומניה/i, /ROMANIA/i],
    flag: "🇷🇴",
  },
  {
    id: "lithuania",
    label: "Lithuania",
    labelHe: "ליטא",
    patterns: [/ליטא/i, /LITHUANIA/i],
    flag: "🇱🇹",
  },
  {
    id: "thailand",
    label: "Thailand",
    labelHe: "תאילנד",
    patterns: [/תאילנד/i, /THAILAND/i],
    flag: "🇹🇭",
  },
  {
    id: "italy",
    label: "Italy",
    labelHe: "איטליה",
    patterns: [/איטליה/i, /ITALY/i, /ITALIAN/i],
    flag: "🇮🇹",
  },
  {
    id: "southkorea",
    label: "South Korea",
    labelHe: "דרום קוריאה",
    patterns: [/דרום קוריאה/i, /SOUTH KOREA/i, /KOREAN/i],
    flag: "🇰🇷",
  },
  {
    id: "un",
    label: "United Nations",
    labelHe: 'האו"ם',
    patterns: [/או"ם/i, /אום\b/i, /UNITED NATIONS/i, /\bUNHCR\b/i, /\bUNDP\b/i, /\bUNICEF\b/i, /\bOCHA\b/i],
    flag: "🇺🇳",
  },
]

/**
 * Detect country from donor name
 */
export function detectCountry(donorName: string): string | null {
  for (const country of countryPatterns) {
    for (const pattern of country.patterns) {
      if (pattern.test(donorName)) {
        return country.id
      }
    }
  }
  return null
}

/**
 * Get country label by ID
 */
export function getCountryLabel(
  countryId: string,
  locale: "en" | "he" = "en"
): string {
  const country = countryPatterns.find((c) => c.id === countryId)
  if (!country) return countryId
  return locale === "he" ? country.labelHe : country.label
}

/**
 * Get country flag by ID
 */
export function getCountryFlag(countryId: string): string {
  const country = countryPatterns.find((c) => c.id === countryId)
  return country?.flag || ""
}

/**
 * Get all countries for dropdown
 */
export function getCountryOptions(locale: "en" | "he" = "en") {
  return countryPatterns.map((c) => ({
    value: c.id,
    label: locale === "he" ? c.labelHe : c.label,
    flag: c.flag,
  }))
}
