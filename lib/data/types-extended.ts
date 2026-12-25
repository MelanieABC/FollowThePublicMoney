// lib/data/types-extended.ts

/** Financial profile from Open Budget (next.obudget.org) */
export interface OrgFinancialProfile {
  orgNumber: string
  name: string
  nameEn: string | null
  ceo: string | null
  yearlyTurnover: number | null
  fieldOfActivity: string | null
  fieldOfActivityDisplay: string | null
  medianTurnoverInField: number | null
  rankInField: number | null
  properManagement: boolean
  hasArticle46: boolean
  yearEstablished: number | null
  registrationDate: string | null
  numEmployees: number | null
  numVolunteers: number | null
  address: string | null
  city: string | null
  objective: string | null
  receivedAmountSupports: number | null
  receivedAmountContracts: number | null
  statusActive: boolean
  lastReportYear: number | null
}

/** A real Facebook political ad record */
export interface FacebookPoliticalAd {
  id: string
  adCreationTime: string
  adDeliveryStartTime: string
  adDeliveryStopTime: string | null
  pageName: string
  pageId: string
  fundingEntity: string
  adSnapshotUrl: string
  currency: string
  spendLower: number
  spendUpper: number
  impressionsLower: number
  impressionsUpper: number
  demographicDistribution: {
    age: string
    gender: string
    percentage: number
  }[]
  deliveryByRegion: {
    region: string
    percentage: number
  }[]
  languages: string[]
  adCreativeBody: string | null
  adCreativeLinkTitle: string | null
}

/** Red flag severity */
export type RedFlagSeverity = "info" | "warning" | "critical"

/** A detected anomaly / red flag */
export interface RedFlag {
  id: string
  type: RedFlagType
  severity: RedFlagSeverity
  title: string
  titleHe: string
  description: string
  descriptionHe: string
  evidence: Record<string, string | number | boolean>
}

export type RedFlagType =
  | "high_income_no_foreign_donations"
  | "high_income_no_gov_support"
  | "no_article_46"
  | "income_vs_field_median"
  | "political_campaigns_declared"
  | "active_facebook_ads"
  | "low_transparency"
  | "cross_border_different_disclaimers"
