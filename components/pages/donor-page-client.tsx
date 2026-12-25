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
import {
  SourceCard,
  CardDisclaimer,
  AttributionBadge,
  RawValueDisplay,
} from "@/components/legal/legal-components"
import type { SourceInfo, AttributionBasis } from "@/lib/legal/display-types"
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
  Info,
  Zap,
  Users,
  Fingerprint,
  Network,
} from "lucide-react"

function DonorContent() {
  const params = useParams()
  const router = useRouter()
  const { donations, isLoading } = useData()
  const { locale, isRTL } = useLocale()

  const donorId = decodeURIComponent(params.id as string)

  // Get canonical entity info
  const entityInfo = CANONICAL_ENTITIES[donorId]

  // Filter donations from this donor
  const donorDonations = useMemo(() => {
    return donations.filter((d) => d.donorId === donorId)
  }, [donations, donorId])

  const donorForensicProfile = useMemo(() => {
    if (donorDonations.length === 0) return null
    return computeDonorForensicIndex(donorDonations).get(donorId) ?? null
  }, [donorDonations, donorId])

  // Compute stats
  const stats = useMemo(() => {
    if (donorDonations.length === 0) return null
    const totalAmount = sum(donorDonations, (d) => d.amountILS)
    const uniqueOrgs = new Set(donorDonations.map((d) => d.recipientOrgNumber)).size
    const years = [...new Set(donorDonations.map((d) => d.year))].sort()

    // By year for trend chart
    const byYear = Object.entries(groupBy(donorDonations, (d) => d.year))
      .map(([year, items]) => ({
        year: Number(year),
        amount: sum(items, (d) => d.amountILS),
        count: items.length,
      }))
      .sort((a, b) => a.year - b.year)

    // Top recipient organizations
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
          count: 1
        })
      }
    }
    const topOrgs = Array.from(orgTotals.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)

    return { totalAmount, uniqueOrgs, years, byYear, topOrgs, donationCount: donorDonations.length }
  }, [donorDonations])

  const BackIcon = isRTL ? ArrowRight : ArrowLeft

  // Get display info
  const donorName = entityInfo
    ? (locale === "he" ? entityInfo.nameHe : entityInfo.nameEn) || entityInfo.nameEn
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
    religious: { en: "Religious Organization", he: "ארגון דתי" },
    country: { en: "Country", he: "מדינה" },
    other: { en: "Other", he: "אחר" },
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => router.back()}
          className="mt-1 rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10">
              {country ? (
                <span className="text-2xl">{getCountryFlag(country)}</span>
              ) : (
                <User className="h-6 w-6 text-blue-500" />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{donorName}</h1>
              {entityInfo && entityInfo.nameEn !== donorName && (
                <p className="text-sm text-muted-foreground">{entityInfo.nameEn}</p>
              )}
            </div>
          </div>

          {/* Donor details */}
          <div className="flex flex-wrap gap-4 mt-4 text-sm text-muted-foreground">
            {country && (
              <div className="flex items-center gap-1.5">
                <Globe className="h-4 w-4" />
                <span>{getCountryLabel(country, locale)}</span>
              </div>
            )}
            {entityType && typeLabels[entityType] && (
              <div className="flex items-center gap-1.5">
                <Tag className="h-4 w-4" />
                <span>{locale === "he" ? typeLabels[entityType].he : typeLabels[entityType].en}</span>
              </div>
            )}
            {entityInfo?.parentId && (
              <div className="flex items-center gap-1.5">
                <Building2 className="h-4 w-4" />
                <span>
                  {locale === "he" ? "שייך ל:" : "Part of:"}{" "}
                  {CANONICAL_ENTITIES[entityInfo.parentId]?.nameHe ||
                   CANONICAL_ENTITIES[entityInfo.parentId]?.nameEn ||
                   entityInfo.parentId}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Source Card and Attribution Info */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Info className="h-4 w-4" />
              {locale === "he" ? "מידע על השיוך" : "Attribution Information"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4">
              <span className="text-muted-foreground">{locale === "he" ? "שם כפי שדווח:" : "Name as reported:"}</span>
              <span className="font-mono bg-muted px-2 py-0.5 rounded text-xs">
                {donorDonations[0]?.rawDonorName || donorId}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-muted-foreground">{locale === "he" ? "שם תצוגה מאוחד:" : "Unified display name:"}</span>
              <span className="font-medium">{donorName}</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-muted-foreground">{locale === "he" ? "מדינת שיוך:" : "Attributed country:"}</span>
              <span>{country ? getCountryLabel(country, locale) : (locale === "he" ? "לא אותר" : "Not found")}</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-muted-foreground">{locale === "he" ? "בסיס שיוך:" : "Attribution basis:"}</span>
              <AttributionBadge basis={entityInfo ? "canonical-verified" : "needs-manual-review"} />
            </div>
            <CardDisclaimer />
          </CardContent>
        </Card>
        <SourceCard sources={[
          {
            primarySource: locale === "he" ? "דיווח רבעוני לרשם" : "Quarterly Report to Registrar",
            sourceType: "quarterly-report",
            retrievalDate: new Date().toLocaleDateString(locale === "he" ? "he-IL" : "en-US"),
            sourceStatus: "official",
            relianceLevel: "reporting",
          },
        ] as SourceInfo[]} />
      </div>

      {/* Standardization Audit Trail, Official Type Comparison & Verbatim Spellings */}
      <DonorAuditTrailSection profile={donorForensicProfile} locale={locale} />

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
                    {locale === "he" ? "סה״כ תרומות" : "Total Donated"}
                  </p>
                  <p className="text-xl font-bold">
                    {formatCurrency(stats.totalAmount, "ILS", locale === "he" ? "he-IL" : "en-US")}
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
                    {locale === "he" ? "מספר תרומות" : "Donations"}
                  </p>
                  <p className="text-xl font-bold">{stats.donationCount.toLocaleString()}</p>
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
                    {locale === "he" ? "ארגונים נתמכים" : "Organizations"}
                  </p>
                  <p className="text-xl font-bold">{stats.uniqueOrgs}</p>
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
                    {locale === "he" ? "שנות פעילות" : "Active Years"}
                  </p>
                  <p className="text-xl font-bold">
                    {stats.years.length > 0
                      ? `${stats.years[0]}-${stats.years[stats.years.length - 1]}`
                      : "-"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts */}
      {stats && stats.byYear.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <DonationTrends data={stats.byYear} />
          <Card>
            <CardHeader>
              <CardTitle>{locale === "he" ? "ארגונים נתמכים" : "Recipient Organizations"}</CardTitle>
              <CardDescription>
                {locale === "he" ? "לפי סכום תרומות" : "By total amount received"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {stats.topOrgs.map((org, i) => (
                  <button
                    key={org.number}
                    onClick={() => router.push(`/organizations/${org.number}`)}
                    className="flex w-full items-center justify-between gap-4 rounded-lg p-3 hover:bg-accent/50 transition-colors text-start"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-xs font-bold text-emerald-500">
                        {i + 1}
                      </div>
                      <span className="text-sm font-medium truncate max-w-[200px]">{org.name}</span>
                    </div>
                    <div className="text-end">
                      <div className="text-sm font-semibold">
                        {formatCurrency(org.amount, "ILS", locale === "he" ? "he-IL" : "en-US")}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {org.count} {locale === "he" ? "תרומות" : "donations"}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Donations table */}
      <Card>
        <CardHeader>
          <CardTitle>{locale === "he" ? "רשימת תרומות" : "Donation List"}</CardTitle>
          <CardDescription>
            {locale === "he"
              ? `כל התרומות מתורם זה (${donorDonations.length})`
              : `All donations from this donor (${donorDonations.length})`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DonationsTable donations={donorDonations} pageSize={10} />
        </CardContent>
      </Card>

      {/* Cross-reference navigation — money circles */}
      <div className="mt-8 border-t border-border pt-6">
        <h3 className="text-sm font-semibold text-muted-foreground mb-3">
          {locale === "he" ? "חקור עוד" : "Explore More"}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Link
            href={`/super-search?q=${encodeURIComponent(donorName)}`}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Zap className="h-4 w-4" />
            {locale === "he" ? "חיפוש על" : "Super Search"}
          </Link>
          <Link
            href={`/entity/donor:${encodeURIComponent(donorId)}`}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Fingerprint className="h-4 w-4" />
            {locale === "he" ? "פרופיל ישות מאוחד" : "Unified Entity Profile"}
          </Link>
          <Link
            href="/entity-unification"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Users className="h-4 w-4" />
            {locale === "he" ? "איחוד והבחנת תורמים" : "Entity Unification"}
          </Link>
          <Link
            href="/network"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Network className="h-4 w-4" />
            {locale === "he" ? "גרף רשת" : "Network Graph"}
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
