"use client"

import { useLocale } from "@/lib/i18n/locale-context"
import { Card } from "@/components/ui/card"
import { NeutralityNote, ReportErrorButton, CardDisclaimer } from "@/components/legal/legal-components"
import { CONTACT_EMAIL } from "@/lib/site-config"
import {
  BookOpen,
  ShieldCheck,
  GitMerge,
  Database,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Scale,
} from "lucide-react"

// ── Sources catalogue ───────────────────────────────────

type Freshness = "live" | "scheduled" | "snapshot" | "manual"

interface SourceRow {
  name: string
  nameHe: string
  url: string
  freshness: Freshness
}

const SOURCES: SourceRow[] = [
  { name: "data.gov.il — Foreign donations registry", nameHe: "data.gov.il — מאגר תרומות מישויות מדיניות זרות", url: "https://data.gov.il/dataset/foreign-entities-donations", freshness: "live" },
  { name: "data.gov.il — NGO registry", nameHe: "data.gov.il — רשם העמותות", url: "https://data.gov.il/", freshness: "live" },
  { name: "Open Budget (next.obudget.org)", nameHe: "מפתח התקציב (next.obudget.org)", url: "https://next.obudget.org/", freshness: "live" },
  { name: "Knesset Lobbyists Registry (OData)", nameHe: "רשם השדלנים בכנסת (OData)", url: "https://main.knesset.gov.il/About/Lobbyist/Pages/Lobbyist.aspx", freshness: "live" },
  { name: "EU Financial Transparency System", nameHe: "מערכת השקיפות הפיננסית של האיחוד האירופי", url: "https://ec.europa.eu/budget/financial-transparency-system/", freshness: "scheduled" },
  { name: "ProPublica Nonprofit Explorer (IRS 990)", nameHe: "ProPublica — נתוני IRS 990", url: "https://projects.propublica.org/nonprofits/", freshness: "live" },
  { name: "Meta Ad Library", nameHe: "ספריית הפרסומות של Meta", url: "https://www.facebook.com/ads/library/", freshness: "snapshot" },
  { name: "Google Political Ads (BigQuery)", nameHe: "פרסום פוליטי ב-Google (BigQuery)", url: "https://transparencyreport.google.com/political-ads/home", freshness: "scheduled" },
  { name: "State Comptroller of Israel", nameHe: "מבקר המדינה", url: "https://www.mevaker.gov.il/", freshness: "manual" },
]

const FRESHNESS_LABEL: Record<Freshness, { en: string; he: string; cls: string }> = {
  live: { en: "Live", he: "חי", cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  scheduled: { en: "Scheduled refresh", he: "רענון מתוזמן", cls: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  snapshot: { en: "Snapshot", he: "תצלום נקודתי", cls: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  manual: { en: "Manually curated", he: "אצירה ידנית", cls: "bg-violet-500/10 text-violet-400 border-violet-500/20" },
}

// ── Page ────────────────────────────────────────────────

export default function MethodologyPage() {
  const { isRTL } = useLocale()
  const he = isRTL

  const confidenceTiers = [
    {
      icon: CheckCircle2,
      color: "text-emerald-400",
      title: he ? "מאומת (Verified)" : "Verified",
      desc: he
        ? "כל הקלטים מגיעים ישירות ממאגר ממשלתי ראשוני, ללא הערכה או אינטרפולציה."
        : "Every input comes directly from a primary government dataset, with no estimation or interpolation.",
    },
    {
      icon: AlertTriangle,
      color: "text-amber-400",
      title: he ? "מוערך (Estimated)" : "Estimated",
      desc: he
        ? "לפחות קלט אחד חושב לפי הנחה מוצהרת (למשל שער מס, חיתוך טווחים). ההנחות מוצגות במפורש."
        : "At least one input is computed from a stated assumption (e.g. a tax rate, range midpoints). Assumptions are shown explicitly.",
    },
    {
      icon: FlaskConical,
      color: "text-violet-400",
      title: he ? "חקרני (Exploratory)" : "Exploratory",
      desc: he
        ? "זיהוי דפוס ללא בקרה סטטיסטית — נועד להפניית תשומת לב לבדיקה בלבד, לא למסקנה."
        : "Pattern detection without statistical control — intended to flag something for review, not to conclude.",
    },
  ]

  const limitations = he
    ? [
        "תרומות מקומיות אינן גלויות: המאגר הרשמי מפרסם רק תרומות מישויות מדיניות זרות. מימון מקומי אינו נראה ברמת הנתונים.",
        "התאמת ישויות אינה מושלמת: שמות מותאמים בין מאגרים לפי כללים, עם דרגת ביטחון. התאמה חלקית מסומנת ככזו ואינה ודאית.",
        "טריות הנתונים משתנה לפי מקור: חלק מהמקורות חיים, אחרים הם תצלום נקודתי או אצירה ידנית. ראו את עמודת הטריות בטבלה.",
        "שערי מטבע: סכומים בין-לאומיים עשויים להישען על שערים משוערים; המקור מדווח לרוב בש״ח.",
        "הצגה אינה האשמה: אינדיקטור או חריגה הם הזמנה לבדיקה — לא קביעה משפטית ולא הוכחה להפרה.",
      ]
    : [
        "Domestic donations are invisible: the official dataset publishes only foreign-state-entity donations. Domestic funding is not visible at the data level.",
        "Entity matching is imperfect: names are matched across sources by rules, with a confidence level. A partial match is labelled as such and is not certain.",
        "Freshness varies by source: some sources are live, others are point-in-time snapshots or manually curated. See the freshness column in the table.",
        "Exchange rates: international amounts may rely on estimated rates; the source usually reports in ILS.",
        "Display is not accusation: an indicator or anomaly is an invitation to check — not a legal determination and not proof of any violation.",
      ]

  return (
    <div className="space-y-6 p-4 sm:p-6" dir={he ? "rtl" : "ltr"}>
      {/* Header */}
      <div>
        <div className="mb-1 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/10">
            <BookOpen className="h-5 w-5 text-blue-500" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {he ? "מתודולוגיה ומקורות" : "Methodology & Sources"}
          </h1>
        </div>
        <p className="max-w-3xl text-muted-foreground ps-[52px]">
          {he
            ? "כיצד הפלטפורמה הזו יודעת את מה שהיא מציגה, מאילו מקורות, ובאיזו דרגת ודאות — וכיצד אנו מתקנים טעויות."
            : "How this platform knows what it shows, from which sources, at what confidence level — and how we correct mistakes."}
        </p>
      </div>

      {/* Neutrality statement */}
      <NeutralityNote context={he ? "עמוד מתודולוגיה" : "Methodology page"} />

      {/* What this is */}
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-blue-400" />
          <h2 className="text-sm font-semibold">{he ? "מה זה ומה לא" : "What this is — and isn't"}</h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {he
            ? "פלטפורמה ציבורית להנגשה וויזואליזציה של זרימת כספים ציבוריים בישראל. כל נתון מוצג עם המקור הרשמי שממנו הגיע. המטרה היא שקיפות — לא שיפוט. אנו מציגים עובדות מתועדות ומאפשרים לכם להסיק בעצמכם."
            : "A public platform that makes Israeli public-money flows accessible and visual. Every data point is shown with the official source it came from. The goal is transparency — not judgement. We present sourced facts and let you draw your own conclusions."}
        </p>
      </Card>

      {/* How it works */}
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <GitMerge className="h-4 w-4 text-blue-400" />
          <h2 className="text-sm font-semibold">{he ? "איך זה עובד" : "How it works"}</h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {he
            ? "כל ישות (ארגון, תורם, אדם) מזוהה דרך מפתח משותף — בעיקר מספר העמותה או השם — ומוצלבת בין מאגרים רשמיים שונים: תרומות זרות, תקציב ותמיכות, חוזים, שדלנות, פרסום פוליטי ותפקידים מקבילים. כל קשר נושא את מקורו ואת דרגת הביטחון של ההתאמה."
            : "Each entity (organization, donor, person) is identified through a shared key — mainly the NGO number or the name — and cross-referenced across official datasets: foreign donations, budget and supports, contracts, lobbying, political advertising, and parallel roles. Every connection carries its source and the confidence level of the match."}
        </p>
      </Card>

      {/* Confidence levels */}
      <section>
        <h2 className="mb-3 text-lg font-bold">{he ? "דרגות ודאות" : "Confidence levels"}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {confidenceTiers.map((tier) => {
            const Icon = tier.icon
            return (
              <Card key={tier.title} className="space-y-2 p-4">
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${tier.color}`} />
                  <h3 className="text-sm font-semibold">{tier.title}</h3>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{tier.desc}</p>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Sources table */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Database className="h-4 w-4 text-blue-400" />
          <h2 className="text-lg font-bold">{he ? "מקורות הנתונים" : "Data sources"}</h2>
        </div>
        <Card className="divide-y divide-border">
          {SOURCES.map((s) => {
            const f = FRESHNESS_LABEL[s.freshness]
            return (
              <div key={s.url} className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300"
                >
                  {he ? s.nameHe : s.name}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${f.cls}`}>
                  {he ? f.he : f.en}
                </span>
              </div>
            )
          })}
        </Card>
      </section>

      {/* Limitations */}
      <Card className="space-y-3 p-5 border-amber-500/20 bg-amber-500/5">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-amber-400">{he ? "מגבלות ידועות" : "Known limitations"}</h2>
        </div>
        <ul className="space-y-2">
          {limitations.map((l, i) => (
            <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400/60" />
              <span>{l}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Corrections / right of reply */}
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-blue-400" />
          <h2 className="text-sm font-semibold">{he ? "תיקונים וזכות תגובה" : "Corrections & right of reply"}</h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {he ? (
            <>
              ראיתם נתון שגוי, חלקי או חסר הקשר? אנו מתקנים על בסיס מקור רשמי. כתבו אלינו ל-
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-400 hover:text-blue-300"> {CONTACT_EMAIL}</a>
              {" "}או בלחיצה על הכפתור, וצרפו את המקור הרשמי התומך.
            </>
          ) : (
            <>
              Spotted a wrong, partial, or out-of-context data point? We correct on the basis of an official source. Write to
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-400 hover:text-blue-300"> {CONTACT_EMAIL}</a>
              {" "}or use the button, and attach the supporting official source.
            </>
          )}
        </p>
        <div>
          <ReportErrorButton context={he ? "תיקון כללי" : "General correction"} />
        </div>
      </Card>

      <CardDisclaimer />
    </div>
  )
}
