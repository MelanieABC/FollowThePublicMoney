import type { Metadata } from "next"
import { redirect } from "next/navigation"
import DonorPageClient from "@/components/pages/donor-page-client"
import {
  getFunderRuleById,
  resolveCanonicalDonorId,
} from "@/lib/data/funder-unification"

export async function generateStaticParams() {
  return [{ id: "_placeholder" }]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const cleanId = decodeURIComponent(id)
  if (!cleanId || cleanId === "_placeholder") {
    return {
      title: "תיק תורם",
      description: "פירוט תרומות מישות מדינית זרה לעמותות בישראל מתוך רשם העמותות.",
    }
  }

  const rule = getFunderRuleById(cleanId)
  const displayName = rule?.nameHe || rule?.nameEn || resolveCanonicalDonorId(cleanId)

  return {
    title: `${displayName} — תיק תורם`,
    description: `כל העמותות בישראל שקיבלו מימון מ-${displayName}, כולל פירוט לפי שנים וכתיבים גולמיים מרשם העמותות.`,
    openGraph: {
      title: `${displayName} | עקוב אחרי הכסף הציבורי`,
      description: `לאילו עמותות בישראל העביר ${displayName} מימון? נתונים רשמיים מ-data.gov.il.`,
    },
  }
}

export default async function DonorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const cleanId = decodeURIComponent(id)
  if (cleanId && cleanId !== "_placeholder") {
    const canonicalId = resolveCanonicalDonorId(cleanId)
    if (canonicalId && canonicalId !== cleanId) {
      redirect(`/donors/${encodeURIComponent(canonicalId)}`)
    }
  }
  return <DonorPageClient />
}
