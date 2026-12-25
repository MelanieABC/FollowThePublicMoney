"use client"

import type { OrgFinancialProfile } from "@/lib/data/types-extended"
import { useLocale } from "@/lib/i18n/locale-context"
import { formatCurrency } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DollarSign,
  Users,
  Shield,
  ShieldOff,
  ExternalLink,
} from "lucide-react"

interface FinancialProfileProps {
  profile: OrgFinancialProfile
}

export function FinancialProfile({ profile }: FinancialProfileProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"
  const fmt = (n: number) => formatCurrency(n, "ILS", isHe ? "he-IL" : "en-US")

  const ratioToMedian =
    profile.medianTurnoverInField && profile.yearlyTurnover
      ? Math.round((profile.yearlyTurnover / profile.medianTurnoverInField) * 10) / 10
      : null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <DollarSign className="h-5 w-5 text-amber-500" />
          {isHe ? "פרופיל כספי" : "Financial Profile"}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {isHe ? "מקור: מפתח התקציב (next.obudget.org)" : "Source: Open Budget (next.obudget.org)"}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {profile.yearlyTurnover != null && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {isHe ? "מחזור כספי שנתי" : "Yearly Turnover"}
            </span>
            <span className="text-lg font-bold">{fmt(profile.yearlyTurnover)}</span>
          </div>
        )}

        {ratioToMedian != null && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {isHe ? "יחס לחציון בתחום" : "Ratio to Field Median"}
            </span>
            <span className={`text-sm font-semibold ${ratioToMedian > 3 ? "text-amber-500" : "text-emerald-500"}`}>
              x{ratioToMedian}
            </span>
          </div>
        )}

        {profile.rankInField != null && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {isHe ? "דירוג בתחום" : "Rank in Field"}
            </span>
            <span className="text-sm font-semibold">#{profile.rankInField}</span>
          </div>
        )}

        {profile.fieldOfActivityDisplay && (
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm text-muted-foreground shrink-0">
              {isHe ? "תחום פעילות" : "Field"}
            </span>
            <span className="text-sm text-end break-words">{profile.fieldOfActivityDisplay}</span>
          </div>
        )}

        {profile.ceo && (
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm text-muted-foreground shrink-0">
              {isHe ? 'מנכ"ל' : "CEO"}
            </span>
            <span className="text-sm text-end break-words">{profile.ceo}</span>
          </div>
        )}

        <div className="flex gap-4">
          {profile.numEmployees != null && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              {profile.numEmployees} {isHe ? "עובדים" : "employees"}
            </div>
          )}
          {profile.numVolunteers != null && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              {profile.numVolunteers} {isHe ? "מתנדבים" : "volunteers"}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            profile.properManagement ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
          }`}>
            {profile.properManagement ? <Shield className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
            {isHe ? (profile.properManagement ? "ניהול תקין" : "ללא ניהול תקין") : (profile.properManagement ? "Proper Mgmt" : "No Proper Mgmt")}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            profile.hasArticle46 ? "bg-emerald-500/10 text-emerald-500" : "bg-zinc-500/10 text-zinc-400"
          }`}>
            {isHe ? (profile.hasArticle46 ? "סעיף 46" : "ללא סעיף 46") : (profile.hasArticle46 ? "Article 46" : "No Article 46")}
          </span>
        </div>

        <a
          href={`https://next.obudget.org/i/org/association/${profile.orgNumber}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 pt-1"
        >
          <ExternalLink className="h-3 w-3" />
          {isHe ? "צפה במפתח התקציב" : "View on Open Budget"}
        </a>
      </CardContent>
    </Card>
  )
}
