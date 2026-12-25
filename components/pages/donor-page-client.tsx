"use client"

import { useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { CANONICAL_ENTITIES } from "@/lib/data/donor-canonicalization"
import { computeDonorForensicIndex } from "@/lib/data/forensic-metrics"
import { DonorAuditTrailSection } from "@/components/forensic/donor-audit-trail-section"
import { getCountryLabel, getCountryFlag } from "@/lib/data/countries"
import { DonationsTable } from "@/components/data/donations-table"
import { DonationTrends } from "@/components/charts/donation-trends"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCurrency, groupBy, sum } from "@/lib/utils"
import { CardDisclaimer } from "@/components/legal/legal-components"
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
} from "lucide-react"

function DonorContent() {
  const params = useParams()
  const router = useRouter()
  const { donations, isLoading } = useData()
  const { locale, isRTL } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const donorId = decodeURIComponent(params.id as string)
  const entityInfo = CANONICAL_ENTITIES[donorId]

  const donorDonations = useMemo(() => {
    return donations.filter((d) => d.donorId === donorId)
  }, [donations, donorId])

  const donorForensicProfile = useMemo(() => {
    if (donorDonations.length === 0) return null
    return computeDonorForensicIndex(donorDonations).get(donorId) ?? null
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
    : donorDonations[0]?.donorName || donorId
  const country = entityInfo?.countryId
  const entityType = entityInfo?.type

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
        className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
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
          className="mt-1 rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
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
                {entityInfo && entityInfo.nameEn !== donorName && (
                  <p className="text-sm text-muted-foreground">{entityInfo.nameEn}</p>
                )}
              </div>
            </div>
            <Link
              href={`/network?focus=donor:${encodeURIComponent(donorId)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20 hover:text-blue-200 transition-colors shrink-0"
            >
              <Network className="h-3.5 w-3.5" />
              {he ? "מפת קשרים" : "Connections"}
            </Link>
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
          <div className="mt-3">
            <CardDisclaimer />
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
