"use client"

import { useEffect, useState, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { fetchOrganizationByNumber, OrganizationDetails } from "@/lib/data/organizations"
import { DonationsTable } from "@/components/data/donations-table"
import { DonationTrends } from "@/components/charts/donation-trends"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCurrency, groupBy, sum } from "@/lib/utils"
import {
  SourceCard,
  CardDisclaimer,
  StatusBadge,
  AttributionBadge,
} from "@/components/legal/legal-components"
import type { SourceInfo } from "@/lib/legal/display-types"
import {
  Building2,
  MapPin,
  Calendar,
  FileText,
  Tag,
  ArrowRight,
  ArrowLeft,
  Users,
  TrendingUp,
  DollarSign,
  ExternalLink,
  Zap,
  Fingerprint,
  Network,
  GitMerge,
  Globe2,
} from "lucide-react"
import { fetchOrgFinancialProfile } from "@/lib/data/open-budget"
import { detectRedFlags } from "@/lib/data/red-flags"
import type { OrgFinancialProfile } from "@/lib/data/types-extended"
import type { IRS990Profile } from "@/lib/data/irs990"
import type { EntityForensicDossier } from "@/lib/data/entity-forensic-dossier"
import { computeOrgForensicIndex } from "@/lib/data/forensic-metrics"
import { FinancialProfile } from "@/components/org/financial-profile"
import { RedFlagsPanel } from "@/components/org/red-flags-panel"
import { GovSupportsPanel } from "@/components/org/gov-supports-panel"
import { OrgForensicAuditSection } from "@/components/forensic/org-forensic-audit-section"
import type { GovSupportSummary } from "@/lib/data/gov-supports"

function OrganizationContent() {
  const params = useParams()
  const router = useRouter()
  const { donations, isLoading: dataLoading } = useData()
  const { locale, isRTL } = useLocale()

  const orgId = params.id as string
  const [org, setOrg] = useState<OrganizationDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [financialProfile, setFinancialProfile] = useState<OrgFinancialProfile | null>(null)
  const [govSupports, setGovSupports] = useState<GovSupportSummary | null>(null)
  const [irs990Profile, setIrs990Profile] = useState<IRS990Profile | null>(null)
  const [dossier, setDossier] = useState<EntityForensicDossier | null>(null)
  const [dossierSourceMode, setDossierSourceMode] = useState<string | null>(null)

  // Fetch organization details from verified official registries
  useEffect(() => {
    async function load() {
      setIsLoading(true)

      const [details, financial, govSupportsRes, entityProfileRes] = await Promise.all([
        fetchOrganizationByNumber(orgId),
        fetchOrgFinancialProfile(orgId),
        fetch(`/api/gov-supports?orgNumber=${orgId}`).then((r) =>
          r.ok ? r.json() : { summary: null }
        ),
        fetch(`/api/entity-profile?id=${encodeURIComponent(orgId)}`).then((r) =>
          r.ok ? r.json() : { dossier: null, sourceMode: null }
        ),
      ])

      setOrg(details)
      setFinancialProfile(financial)
      setGovSupports(govSupportsRes.summary ?? null)
      setDossier(entityProfileRes.dossier ?? null)
      setDossierSourceMode(entityProfileRes.sourceMode ?? null)

      const lookupName = details?.englishName || details?.name || financial?.name || ""
      if (lookupName) {
        try {
          const cbRes = await fetch(`/api/cross-border?q=${encodeURIComponent(lookupName)}`)
          if (cbRes.ok) {
            const cbJson = await cbRes.json()
            setIrs990Profile(cbJson.profile ?? null)
          }
        } catch {
          setIrs990Profile(null)
        }
      }

      setIsLoading(false)
    }
    load()
  }, [orgId])

  // Filter donations to this organization
  const orgDonations = useMemo(() => {
    return donations.filter((d) => d.recipientOrgNumber === orgId)
  }, [donations, orgId])

  const orgForensicProfile = useMemo(() => {
    if (orgDonations.length === 0) return null
    return computeOrgForensicIndex(orgDonations).get(orgId) ?? null
  }, [orgDonations, orgId])

  // Compute stats
  const stats = useMemo(() => {
    if (orgDonations.length === 0) return null
    const totalAmount = sum(orgDonations, (d) => d.amountILS)
    const uniqueDonors = new Set(orgDonations.map((d) => d.donorId)).size
    const years = [...new Set(orgDonations.map((d) => d.year))].sort()

    // By year for trend chart
    const byYear = Object.entries(groupBy(orgDonations, (d) => d.year))
      .map(([year, items]) => ({
        year: Number(year),
        amount: sum(items, (d) => d.amountILS),
        count: items.length,
      }))
      .sort((a, b) => a.year - b.year)

    // Top donors
    const donorTotals = new Map<string, { name: string; amount: number; count: number }>()
    for (const d of orgDonations) {
      const existing = donorTotals.get(d.donorId)
      if (existing) {
        existing.amount += d.amountILS
        existing.count++
      } else {
        donorTotals.set(d.donorId, { name: d.donorName, amount: d.amountILS, count: 1 })
      }
    }
    const topDonors = Array.from(donorTotals.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)

    return { totalAmount, uniqueDonors, years, byYear, topDonors, donationCount: orgDonations.length }
  }, [orgDonations])

  const computedRedFlags = useMemo(() => {
    if (!financialProfile) return []
    return detectRedFlags({
      orgNumber: orgId,
      financialProfile,
      foreignDonations: orgDonations,
      govSupportTotal: govSupports?.totalPaid ?? undefined,
    })
  }, [orgId, financialProfile, orgDonations, govSupports])

  const BackIcon = isRTL ? ArrowRight : ArrowLeft

  if (isLoading || dataLoading) {
    return (
      <div className="p-4 sm:p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-[300px]" />
      </div>
    )
  }

  const orgName = org?.name || orgDonations[0]?.recipientOrganization || orgId

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => router.back()}
          className="mt-1 rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 shrink-0">
                <Building2 className="h-6 w-6 text-emerald-500" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight break-words">{orgName}</h1>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                  <span className="font-mono tabular-nums">#{orgId}</span>
                  {org?.englishName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-neutral-300">{org.englishName}</span>
                    </>
                  )}
                  {financialProfile?.properManagement !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={financialProfile.properManagement ? "text-emerald-400 font-semibold" : "text-amber-400"}>
                        {financialProfile.properManagement
                          ? (locale === "he" ? "אישור ניהול תקין בתוקף" : "Proper Management: Active")
                          : (locale === "he" ? "ללא אישור ניהול תקין" : "No Proper Management")}
                      </span>
                    </>
                  )}
                  {financialProfile?.hasArticle46 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-blue-400 font-semibold">
                        {locale === "he" ? "סעיף 46 (מוכר לתרומות)" : "Art. 46 Tax-Deductible"}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/entity/${orgId}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors whitespace-nowrap shrink-0"
              >
                <Fingerprint className="h-4 w-4" />
                {locale === "he" ? "לתיק הישות המאוחד" : "Unified Entity Dossier"}
              </Link>
            </div>
          </div>

          {/* Organization details */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted-foreground">
            {(org?.fullAddress || org?.city || financialProfile?.address) && (
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>{org?.fullAddress || financialProfile?.address || org?.city}</span>
              </div>
            )}
            {(org?.foundingYear || financialProfile?.yearEstablished) && (
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>
                  {locale === "he"
                    ? `הוקמה ב-${org?.foundingYear || financialProfile?.yearEstablished}`
                    : `Founded ${org?.foundingYear || financialProfile?.yearEstablished}`}
                </span>
              </div>
            )}
            {org?.classification && (
              <div className="flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>{org.classification}</span>
              </div>
            )}
            {financialProfile?.ceo && (
              <div className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>
                  {locale === "he" ? "מנכ״ל: " : "CEO: "}
                  <strong className="text-neutral-200 font-medium">{financialProfile.ceo}</strong>
                </span>
              </div>
            )}
            {financialProfile?.fieldOfActivityDisplay && (
              <div className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>{financialProfile.fieldOfActivityDisplay}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Source Card - Required on every detail page */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {/* Goals */}
          {org?.goals && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{locale === "he" ? "מטרות העמותה" : "Organization Goals"}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">{org.goals}</p>
                <CardDisclaimer />
              </CardContent>
            </Card>
          )}
        </div>
        <SourceCard sources={[
          {
            primarySource: locale === "he" ? "רשם העמותות" : "Registrar of Associations",
            sourceType: "quarterly-report",
            retrievalDate: new Date().toLocaleDateString(locale === "he" ? "he-IL" : "en-US"),
            sourceStatus: "official",
            relianceLevel: "reporting",
          },
          {
            primarySource: "GuideStar Israel",
            sourceType: "guidestar",
            retrievalDate: new Date().toLocaleDateString(locale === "he" ? "he-IL" : "en-US"),
            sourceStatus: "secondary",
            relianceLevel: "supplementary",
          },
        ] as SourceInfo[]} />
      </div>

      {/* Unified Forensic Metrics & Official Evidence Trail */}
      <OrgForensicAuditSection
        orgId={orgId}
        profile={orgForensicProfile}
        activeYearsCount={stats?.years.length ?? 0}
        financialProfile={financialProfile}
        govSupports={govSupports}
        dossier={dossier}
        dossierSourceMode={dossierSourceMode}
        locale={locale}
      />

      {/* Red Flags */}
      <RedFlagsPanel flags={computedRedFlags} />

      {/* Financial Profile + ProPublica IRS 990 Cross-Border Match */}
      {(financialProfile || irs990Profile) && (
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
          {financialProfile && <FinancialProfile profile={financialProfile} />}
          {irs990Profile && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Globe2 className="h-4 w-4 text-sky-400" />
                  {locale === "he"
                    ? "התאמה בארה״ב — ProPublica IRS 990"
                    : "US Nonprofit Match — ProPublica IRS 990"}
                </CardTitle>
                <CardDescription>
                  {irs990Profile.org.name} · EIN {irs990Profile.org.ein}
                  {irs990Profile.org.city || irs990Profile.org.state
                    ? ` · ${[irs990Profile.org.city, irs990Profile.org.state].filter(Boolean).join(", ")}`
                    : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {irs990Profile.latestFiling ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">
                        {locale === "he"
                          ? `הכנסות מדווחות (${irs990Profile.latestFiling.taxYear})`
                          : `Reported Revenue (${irs990Profile.latestFiling.taxYear})`}
                      </p>
                      <p className="mt-1 font-semibold tabular-nums">
                        ${irs990Profile.latestFiling.totalRevenue.toLocaleString("en-US")}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">
                        {locale === "he" ? "נכסים נטו" : "Net Assets"}
                      </p>
                      <p className="mt-1 font-semibold tabular-nums">
                        ${irs990Profile.latestFiling.netAssets.toLocaleString("en-US")}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {locale === "he"
                      ? "נמצאה התאמה לפי שם ב-ProPublica ללא טפסי 990 מפורטים."
                      : "Name-based match found in ProPublica with no detailed 990 filings."}
                  </p>
                )}
                <a
                  href={`https://projects.propublica.org/nonprofits/organizations/${irs990Profile.org.ein}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {locale === "he" ? "צפה בדוח המלא ב-ProPublica" : "View full filing on ProPublica"}
                </a>
                <CardDisclaimer />
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Government Supports */}
      {govSupports && <GovSupportsPanel summary={govSupports} />}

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
                    {locale === "he" ? "סה״כ תרומות" : "Total Received"}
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
                  <Users className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {locale === "he" ? "תורמים ייחודיים" : "Unique Donors"}
                  </p>
                  <p className="text-xl font-bold">{stats.uniqueDonors}</p>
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
        <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
          <DonationTrends data={stats.byYear} />
          <Card>
            <CardHeader>
              <CardTitle>{locale === "he" ? "תורמים מובילים" : "Top Donors"}</CardTitle>
              <CardDescription>
                {locale === "he" ? "לפי סכום תרומות" : "By total amount donated"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {stats.topDonors.map((donor, i) => (
                  <div
                    key={donor.name}
                    className="flex items-center justify-between gap-4 rounded-lg p-3 hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-xs font-bold text-blue-500">
                        {i + 1}
                      </div>
                      <span className="text-sm font-medium truncate max-w-[200px]">{donor.name}</span>
                    </div>
                    <div className="text-end">
                      <div className="text-sm font-semibold">
                        {formatCurrency(donor.amount, "ILS", locale === "he" ? "he-IL" : "en-US")}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {donor.count} {locale === "he" ? "תרומות" : "donations"}
                      </div>
                    </div>
                  </div>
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
              ? `כל התרומות שהתקבלו מגופים זרים (${orgDonations.length})`
              : `All donations received from foreign entities (${orgDonations.length})`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DonationsTable donations={orgDonations} pageSize={10} />
        </CardContent>
      </Card>

      {/* Cross-reference navigation */}
      <div className="mt-8 border-t border-border pt-6">
        <h3 className="text-sm font-semibold text-muted-foreground mb-3">
          {locale === "he" ? "חקור עוד" : "Explore More"}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Link
            href={`/super-search?q=${encodeURIComponent(orgName)}`}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Zap className="h-4 w-4" />
            {locale === "he" ? "חיפוש על" : "Super Search"}
          </Link>
          <Link
            href={`/entity/${orgId}`}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Fingerprint className="h-4 w-4" />
            {locale === "he" ? "פרופיל ישות מאוחד" : "Unified Entity Profile"}
          </Link>
          <Link
            href="/entity-unification"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <GitMerge className="h-4 w-4" />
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

export default function OrganizationPage() {
  return (
    <DataProvider>
      <OrganizationContent />
    </DataProvider>
  )
}
