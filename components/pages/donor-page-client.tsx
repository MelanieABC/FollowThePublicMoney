"use client"

import { useEffect, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { CANONICAL_ENTITIES, getCanonicalEntity } from "@/lib/data/donor-canonicalization"
import {
  getFunderRuleById,
  resolveCanonicalDonorId,
} from "@/lib/data/funder-unification"
import { computeDonorForensicIndex, matchesDonorRouteId } from "@/lib/data/forensic-metrics"
import { DonorAuditTrailSection } from "@/components/forensic/donor-audit-trail-section"
import { getCountryLabel, getCountryFlag } from "@/lib/data/countries"
import { DonationsTable } from "@/components/data/donations-table"
import { DonationTrends } from "@/components/charts/donation-trends"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ShareLinkButton } from "@/components/ui/share-button"
import { formatCurrency, groupBy, sum } from "@/lib/utils"
import { CardDisclaimer, ReportErrorButton } from "@/components/legal/legal-components"
import {
  User,
  Globe,
  Calendar,
  Building2,
  ArrowRight,
  ArrowLeft,
  TrendingUp,
  DollarSign,
  Tag,
  Network,
  BookOpen,
  Search,
} from "lucide-react"

function DonorContent() {
  const params = useParams()
  const router = useRouter()
  const { donations, isLoading } = useData()
  const { locale, isRTL } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const rawDonorId = decodeURIComponent(params.id as string)
  const donorId = resolveCanonicalDonorId(rawDonorId)
  const entityInfo = getCanonicalEntity(donorId)
  const funderRule = getFunderRuleById(donorId)

  useEffect(() => {
    if (rawDonorId && donorId && donorId !== rawDonorId) {
      router.replace(`/donors/${encodeURIComponent(donorId)}`)
    }
  }, [rawDonorId, donorId, router])

  const donorDonations = useMemo(() => {
    return donations.filter((d) => matchesDonorRouteId(d, donorId))
  }, [donations, donorId])

  const donorForensicProfile = useMemo(() => {
    if (donorDonations.length === 0) return null
    const normalized = donorDonations.map((d) => ({ ...d, donorId }))
    return computeDonorForensicIndex(normalized).get(donorId) ?? null
  }, [donorDonations, donorId])

  const stats = useMemo(() => {
    if (donorDonations.length === 0) return null
    const totalAmount = sum(donorDonations, (d) => d.amountILS)
    const uniqueOrgs = new Set(donorDonations.map((d) => d.recipientOrgNumber)).size
    const years = [...new Set(donorDonations.map((d) => d.year))].sort()

    const byYear = Object.entries(groupBy(donorDonations, (d) => d.year))
      .map(([year, items]) => ({
        year: Number(year),
        amount: sum(items, (d) => d.amountILS),
        count: items.length,
      }))
      .sort((a, b) => a.year - b.year)

    const orgTotals = new Map<string, { name: string; number: string; amount: number; count: number }>()
    for (const d of donorDonations) {
      const existing = orgTotals.get(d.recipientOrgNumber)
      if (existing) {
        existing.amount += d.amountILS
        existing.count++
      } else {
        orgTotals.set(d.recipientOrgNumber, {
          name: d.recipientOrganization,
          number: d.recipientOrgNumber,
          amount: d.amountILS,
          count: 1,
        })
      }
    }
    const topOrgs = Array.from(orgTotals.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)

    return { totalAmount, uniqueOrgs, years, byYear, topOrgs, donationCount: donorDonations.length }
  }, [donorDonations])

  const BackIcon = isRTL ? ArrowRight : ArrowLeft

  const donorName = entityInfo
    ? (he ? entityInfo.nameHe : entityInfo.nameEn) || entityInfo.nameEn
    : funderRule
      ? (he ? funderRule.nameHe : funderRule.nameEn) || funderRule.nameEn
      : donorDonations[0]?.donorName || donorId
  const englishSubtitle =
    entityInfo && entityInfo.nameEn !== donorName
      ? entityInfo.nameEn
      : funderRule && funderRule.nameEn !== donorName
        ? funderRule.nameEn
        : null
  // Prefer canonical countryId or donation's donorCountry (internal keys like "germany") over ISO-2 codes ("DE")
  const country = entityInfo?.countryId || donorDonations[0]?.donorCountry || undefined
  const entityType = entityInfo?.type || (funderRule?.kind === "state" ? "government" : undefined)

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-[300px]" />
      </div>
    )
  }

  // Unknown / not-found donor ID guard (avoid rendering raw slug as <h1>)
  if (!entityInfo && !funderRule && donorDonations.length === 0) {
    return (
      <div className="p-4 sm:p-6 max-w-2xl mx-auto py-12" dir={isRTL ? "rtl" : "ltr"}>
        <Card className="p-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10">
            <Search className="h-6 w-6 text-blue-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-white">
              {he ? "התורם לא נמצא במאגר" : "Donor not found in registry"}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {he
                ? "לא נמצאו דיווחים על תרומות מישות מדינית זרה עבור המזהה המבוקש. ייתכן שהקישור שגוי או שהגוף אינו מופיע ברשם."
                : "No foreign-state-entity donation filings were found for this identifier. The link may be mistyped or the entity is not in the register."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Link
              href="/donors"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              {he ? "לרשימת כל התורמים" : "Browse all donors"}
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-muted-foreground hover:text-white transition-colors"
            >
              {he ? "חזרה לדף הראשי" : "Back to home"}
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  const typeLabels: Record<string, { en: string; he: string }> = {
    government: { en: "Government Agency", he: "סוכנות ממשלתית" },
    embassy: { en: "Embassy", he: "שגרירות" },
    un_agency: { en: "UN Agency", he: "סוכנות האו״ם" },
    ngo: { en: "NGO", he: "ארגון לא-ממשלתי" },
    foundation: { en: "Foundation", he: "קרן" },
    religious: { en: "Religious Organization", he: "ארגון כנסייתי" },
    country: { en: "Country", he: "מדינה" },
    other: { en: "Other", he: "אחר" },
  }

  return (
    <div className="p-4 sm:p-6 space-y-6" dir={isRTL ? "rtl" : "ltr"}>
      {/* Breadcrumb navigation */}
      <nav
        aria-label={he ? "ניווט מיקום" : "Breadcrumb"}
        className="no-print flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link href="/" className="hover:text-white transition-colors">
          {he ? "ראשי" : "Home"}
        </Link>
        <span aria-hidden="true">{isRTL ? "←" : "→"}</span>
        <Link href="/donors" className="hover:text-white transition-colors">
          {he ? "מי מממן" : "Who Funds"}
        </Link>
        <span aria-hidden="true">{isRTL ? "←" : "→"}</span>
        <span className="text-neutral-200 font-medium truncate max-w-[260px]">{donorName}</span>
      </nav>

      {/* Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => router.back()}
          className="no-print mt-1 rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          aria-label={he ? "חזרה" : "Back"}
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 shrink-0">
                {country ? (
                  <span className="text-2xl">{getCountryFlag(country)}</span>
                ) : (
                  <User className="h-6 w-6 text-blue-500" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight break-words">{donorName}</h1>
                {englishSubtitle && (
                  <p className="text-sm text-muted-foreground">{englishSubtitle}</p>
                )}
              </div>
            </div>
            <div className="no-print flex items-center gap-2 shrink-0">
              <Link
                href={`/network?focus=donor:${encodeURIComponent(donorId)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20 hover:text-blue-200 transition-colors shrink-0"
              >
                <Network className="h-3.5 w-3.5" />
                {he ? "מפת קשרים" : "Connections"}
              </Link>
              <ShareLinkButton title={donorName} />
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted-foreground">
            {country && (
              <div className="flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" />
                <span>{getCountryLabel(country, locale)}</span>
              </div>
            )}
            {entityType && typeLabels[entityType] && (
              <div className="flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5" />
                <span>{he ? typeLabels[entityType].he : typeLabels[entityType].en}</span>
              </div>
            )}
            {entityInfo?.parentId && (
              <div className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" />
                <span>
                  {he ? "שייך ל:" : "Part of:"}{" "}
                  {CANONICAL_ENTITIES[entityInfo.parentId]?.nameHe ||
                    CANONICAL_ENTITIES[entityInfo.parentId]?.nameEn ||
                    entityInfo.parentId}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
                  <DollarSign className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {he ? "סה״כ תרומות" : "Total Donated"}
                  </p>
                  <p className="text-xl font-bold tabular-nums">
                    {formatCurrency(stats.totalAmount, "ILS", localeStr)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10">
                  <TrendingUp className="h-5 w-5 text-emerald-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {he ? "מספר דיווחים" : "Filings"}
                  </p>
                  <p className="text-xl font-bold tabular-nums">{stats.donationCount.toLocaleString(localeStr)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10">
                  <Building2 className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {he ? "עמותות שמומנו" : "Funded NGOs"}
                  </p>
                  <p className="text-xl font-bold tabular-nums">{stats.uniqueOrgs}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
                  <Calendar className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {he ? "שנות פעילות" : "Active Years"}
                  </p>
                  <p className="text-xl font-bold tabular-nums">
                    {stats.years.length > 0 ? `${stats.years[0]}-${stats.years[stats.years.length - 1]}` : "-"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts & Top Recipient NGOs */}
      {stats && stats.byYear.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <DonationTrends data={stats.byYear} />
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>{he ? "לאילו עמותות הועבר הכסף" : "Top Recipient Organizations"}</CardTitle>
                <CardDescription>
                  {he ? "לפי סכום תרומות מצטבר" : "By cumulative reported amount"}
                </CardDescription>
              </div>
              <Link
                href={`/organizations?donor=${encodeURIComponent(donorId)}`}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 shrink-0"
              >
                {he
                  ? `הצג את כל ${stats.uniqueOrgs} העמותות ברשימה ←`
                  : `View all ${stats.uniqueOrgs} NGOs →`}
              </Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {stats.topOrgs.map((org, i) => (
                  <Link
                    key={org.number}
                    href={`/organizations/${org.number}`}
                    className="flex w-full items-center justify-between gap-4 rounded-lg p-3 hover:bg-accent/50 transition-colors text-start"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-xs font-bold text-emerald-500 shrink-0">
                        {i + 1}
                      </div>
                      <span className="text-sm font-medium truncate">{org.name}</span>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-sm font-semibold tabular-nums">
                        {formatCurrency(org.amount, "ILS", localeStr)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {org.count} {he ? "דיווחים" : "filings"}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Collapsible Verbatim Raw Spellings & Unification Rules */}
      <DonorAuditTrailSection profile={donorForensicProfile} locale={locale} />

      {/* Donations table */}
      <Card>
        <CardHeader>
          <CardTitle>{he ? "רשימת דיווחי תרומות" : "Reported Donations"}</CardTitle>
          <CardDescription>
            {he
              ? `${donorDonations.length} דיווחים רבעוניים מרשם העמותות`
              : `${donorDonations.length} quarterly filings from the Registrar`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DonationsTable donations={donorDonations} pageSize={10} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <CardDisclaimer />
            <ReportErrorButton context={`${he ? "תיק תורם" : "Donor dossier"}: ${donorName} (${donorId})`} />
          </div>
        </CardContent>
      </Card>

      {/* Clean navigation to core screens */}
      <div className="border-t border-border pt-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Link
            href="/donors"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <User className="h-4 w-4" />
            {he ? "כל התורמים" : "All Donors"}
          </Link>
          <Link
            href="/organizations"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Building2 className="h-4 w-4" />
            {he ? "מי מקבל" : "Who Receives"}
          </Link>
          <Link
            href={`/network?focus=donor:${encodeURIComponent(donorId)}`}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Network className="h-4 w-4" />
            {he ? "מפת קשרים" : "Connections"}
          </Link>
          <Link
            href="/methodology"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            {he ? "מקורות ומתודולוגיה" : "Sources & Methodology"}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function DonorPage() {
  return (
    <DataProvider>
      <DonorContent />
    </DataProvider>
  )
}
