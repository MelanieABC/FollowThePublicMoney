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
import { ShareLinkButton } from "@/components/ui/share-button"
import { formatCurrency, groupBy, sum } from "@/lib/utils"
import { SourceCard, CardDisclaimer, ReportErrorButton } from "@/components/legal/legal-components"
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
  Network,
  Globe2,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Search,
  Info,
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
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const orgId = params.id as string
  const [org, setOrg] = useState<OrganizationDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [financialProfile, setFinancialProfile] = useState<OrgFinancialProfile | null>(null)
  const [govSupports, setGovSupports] = useState<GovSupportSummary | null>(null)
  const [irs990Profile, setIrs990Profile] = useState<IRS990Profile | null>(null)
  const [dossier, setDossier] = useState<EntityForensicDossier | null>(null)
  const [showSources, setShowSources] = useState(false)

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
          r.ok ? r.json() : { dossier: null }
        ),
      ])

      setOrg(details)
      setFinancialProfile(financial)
      setGovSupports(govSupportsRes.summary ?? null)
      setDossier(entityProfileRes.dossier ?? null)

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

  const orgDonations = useMemo(() => {
    return donations.filter((d) => d.recipientOrgNumber === orgId)
  }, [donations, orgId])

  const orgForensicProfile = useMemo(() => {
    if (orgDonations.length === 0) return null
    return computeOrgForensicIndex(orgDonations).get(orgId) ?? null
  }, [orgDonations, orgId])

  const stats = useMemo(() => {
    if (orgDonations.length === 0) return null
    const totalAmount = sum(orgDonations, (d) => d.amountILS)
    const uniqueDonors = new Set(orgDonations.map((d) => d.donorId)).size
    const years = [...new Set(orgDonations.map((d) => d.year))].sort()

    const byYear = Object.entries(groupBy(orgDonations, (d) => d.year))
      .map(([year, items]) => ({
        year: Number(year),
        amount: sum(items, (d) => d.amountILS),
        count: items.length,
      }))
      .sort((a, b) => a.year - b.year)

    const donorTotals = new Map<string, { id: string; name: string; amount: number; count: number }>()
    for (const d of orgDonations) {
      const existing = donorTotals.get(d.donorId)
      if (existing) {
        existing.amount += d.amountILS
        existing.count++
      } else {
        donorTotals.set(d.donorId, {
          id: d.donorId,
          name: d.donorName,
          amount: d.amountILS,
          count: 1,
        })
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

  const orgName = org?.name || financialProfile?.name || orgDonations[0]?.recipientOrganization || orgId

  // Unknown / not-found NGO ID guard (avoid rendering raw slug as <h1>)
  if (!org && !financialProfile && orgDonations.length === 0) {
    return (
      <div className="p-4 sm:p-6 max-w-2xl mx-auto py-12" dir={isRTL ? "rtl" : "ltr"}>
        <Card className="p-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10">
            <Search className="h-6 w-6 text-emerald-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-white">
              {he ? "העמותה לא נמצאה במאגר" : "Organization not found in registry"}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {he
                ? "לא נמצאו רשומות עבור מספר העמותה המבוקש ברשם העמותות או במאגר התרומות הזרות. בדקו את מספר הע״ר או חפשו לפי שם."
                : "No records were found for this organization number in the Registrar of Associations or foreign donations dataset."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Link
              href="/organizations"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              {he ? "לרשימת כל העמותות" : "Browse all NGOs"}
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
        <Link href="/organizations" className="hover:text-white transition-colors">
          {he ? "מי מקבל" : "Who Receives"}
        </Link>
        <span aria-hidden="true">{isRTL ? "←" : "→"}</span>
        <span className="text-neutral-200 font-medium truncate max-w-[260px]">{orgName}</span>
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
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 shrink-0">
                <Building2 className="h-6 w-6 text-emerald-500" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight break-words">{orgName}</h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-0.5">
                  <span className="font-mono tabular-nums">ע״ר {orgId}</span>
                  {org?.englishName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-neutral-300">{org.englishName}</span>
                    </>
                  )}
                  {financialProfile?.properManagement !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          financialProfile.properManagement
                            ? "text-emerald-400 font-semibold"
                            : "text-amber-400"
                        }
                      >
                        {financialProfile.properManagement
                          ? he
                            ? "אישור ניהול תקין בתוקף"
                            : "Proper Management: Active"
                          : he
                            ? "ללא אישור ניהול תקין"
                            : "No Proper Management"}
                      </span>
                    </>
                  )}
                  {financialProfile?.hasArticle46 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-blue-400 font-semibold">
                        {he ? "סעיף 46 (מוכר לתרומות)" : "Art. 46 Tax-Deductible"}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href={`/network?focus=org:${encodeURIComponent(orgId)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20 hover:text-blue-200 transition-colors shrink-0"
              >
                <Network className="h-3.5 w-3.5" />
                {he ? "מפת קשרים" : "Connections"}
              </Link>
              <ShareLinkButton title={orgName} />
              <button
                type="button"
                onClick={() => setShowSources((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-[rgb(16,16,16)] px-3 py-1.5 text-xs text-muted-foreground hover:text-white transition-colors shrink-0"
                aria-expanded={showSources}
              >
                {he ? "פירוט מקורות" : "Source details"}
                {showSources ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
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
                  {he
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
                  {he ? "מנכ״ל: " : "CEO: "}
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

      {/* Collapsible Source Attribution Panel */}
      {showSources && (
        <SourceCard
          sources={
            [
              {
                primarySource: he ? "רשם העמותות (data.gov.il)" : "Registrar of Associations (data.gov.il)",
                sourceType: "quarterly-report",
                retrievalDate: new Date().toLocaleDateString(localeStr),
                sourceStatus: "official",
                relianceLevel: "reporting",
              },
              {
                primarySource: "GuideStar Israel / Open Budget",
                sourceType: "guidestar",
                retrievalDate: new Date().toLocaleDateString(localeStr),
                sourceStatus: "secondary",
                relianceLevel: "supplementary",
              },
            ] as SourceInfo[]
          }
        />
      )}

      {/* Key Stats */}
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
                    {he ? "סה״כ מימון זר מדווח" : "Total Foreign Funding"}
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
                    {he ? "מספר דיווחים" : "Reported Donations"}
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
                  <Users className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {he ? "גופים מממנים" : "Unique Donors"}
                  </p>
                  <p className="text-xl font-bold tabular-nums">{stats.uniqueDonors}</p>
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
                    {he ? "שנות דיווח" : "Reporting Years"}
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

      {/* Plain-Language Forensic Snapshot & Official Cross-Registry Findings */}
      <OrgForensicAuditSection
        orgId={orgId}
        profile={orgForensicProfile}
        activeYearsCount={stats?.years.length ?? 0}
        financialProfile={financialProfile}
        govSupports={govSupports}
        dossier={dossier}
        locale={locale}
      />

      {/* Red Flags (only renders when factual flags exist) */}
      <RedFlagsPanel flags={computedRedFlags} />

      {/* Charts: Yearly Trend & Top Donors (clickable) */}
      {stats && stats.byYear.length > 0 && (
        <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
          <DonationTrends data={stats.byYear} />
          <Card>
            <CardHeader>
              <CardTitle>{he ? "תורמים מובילים" : "Top Donors"}</CardTitle>
              <CardDescription>
                {he ? "לחיצה על תורם מציגה את פירוט תרומותיו" : "Click a donor to view their full funding profile"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {stats.topDonors.map((donor, i) => (
                  <Link
                    key={donor.id}
                    href={`/donors/${encodeURIComponent(donor.id)}`}
                    className="flex items-center justify-between gap-4 rounded-lg p-3 hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-xs font-bold text-blue-500 shrink-0">
                        {i + 1}
                      </div>
                      <span className="text-sm font-medium truncate">{donor.name}</span>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-sm font-semibold tabular-nums">
                        {formatCurrency(donor.amount, "ILS", localeStr)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {donor.count} {he ? "דיווחים" : "filings"}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Goals (when reported) */}
      {org?.goals && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{he ? "מטרות העמותה (לפי הרשם)" : "Registered Goals"}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed">{org.goals}</p>
          </CardContent>
        </Card>
      )}

      {/* Government Supports */}
      {govSupports && <GovSupportsPanel summary={govSupports} />}

      {/* Financial Profile + ProPublica IRS 990 Cross-Border Match */}
      {(financialProfile || irs990Profile) && (
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
          {financialProfile && <FinancialProfile profile={financialProfile} />}
          {irs990Profile && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Globe2 className="h-4 w-4 text-sky-400" />
                  {he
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
                        {he
                          ? `הכנסות מדווחות (${irs990Profile.latestFiling.taxYear})`
                          : `Reported Revenue (${irs990Profile.latestFiling.taxYear})`}
                      </p>
                      <p className="mt-1 font-semibold tabular-nums">
                        ${irs990Profile.latestFiling.totalRevenue.toLocaleString("en-US")}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">
                        {he ? "נכסים נטו" : "Net Assets"}
                      </p>
                      <p className="mt-1 font-semibold tabular-nums">
                        ${irs990Profile.latestFiling.netAssets.toLocaleString("en-US")}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {he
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
                  {he ? "צפה בדוח המלא ב-ProPublica" : "View full filing on ProPublica"}
                </a>
                <CardDisclaimer />
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Donations table or neutral factual zero-foreign-funding notice */}
      {orgDonations.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs sm:text-sm text-sky-100">
          <Info className="h-4 w-4 text-sky-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-white">
              {he
                ? "לא נמצאו דיווחים על תרומות מישויות מדיניות זרות"
                : "No reported donations from foreign state entities"}
            </p>
            <p className="text-sky-100/80 leading-relaxed">
              {he
                ? "עמותה זו רשומה בישראל, ולא נמצאו עבורה דיווחים על תרומות מישויות מדיניות זרות במאגר רשם העמותות. ייתכן שהעמותה ממומנת מתרומות פרטיות, מהכנסות עצמיות או מתמיכות ממשלתיות בלבד."
                : "This organization is registered in Israel, and no foreign-state-entity donations were found for it in the Registrar dataset. It may be funded by private donors, earned revenue, or domestic government supports."}
            </p>
          </div>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{he ? "כל דיווחי התרומות הזרות" : "All Reported Foreign Donations"}</CardTitle>
            <CardDescription>
              {he
                ? `${orgDonations.length} דיווחים רבעוניים ממאגר רשם העמותות`
                : `${orgDonations.length} quarterly filings from the Registrar dataset`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DonationsTable donations={orgDonations} pageSize={10} />
          </CardContent>
        </Card>
      )}

      {/* Right of reply / error reporting */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <CardDisclaimer />
        <ReportErrorButton context={`${he ? "תיק עמותה" : "NGO dossier"}: ${orgName} (ע״ר ${orgId})`} />
      </div>

      {/* Clean navigation to core screens */}
      <div className="border-t border-border pt-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Link
            href="/organizations"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Building2 className="h-4 w-4" />
            {he ? "כל העמותות" : "All Organizations"}
          </Link>
          <Link
            href="/donors"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground hover:text-white hover:border-blue-500/50 transition-colors"
          >
            <Users className="h-4 w-4" />
            {he ? "מי מממן" : "Who Funds"}
          </Link>
          <Link
            href={`/network?focus=org:${encodeURIComponent(orgId)}`}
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

export default function OrganizationPage() {
  return (
    <DataProvider>
      <OrganizationContent />
    </DataProvider>
  )
}
