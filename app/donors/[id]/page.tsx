import type { Metadata } from "next"
import DonorPageClient from "@/components/pages/donor-page-client"
import { CANONICAL_ENTITIES } from "@/lib/data/donor-canonicalization"
import { FUNDER_RULES } from "@/lib/data/funder-unification"

const FUNDER_RULE_BY_ID = new Map(FUNDER_RULES.map((r) => [r.id, r]))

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

  const canon = CANONICAL_ENTITIES[cleanId]
  const rule = FUNDER_RULE_BY_ID.get(cleanId)
  const displayName = canon?.nameHe || rule?.nameHe || canon?.nameEn || rule?.nameEn || cleanId

  return {
    title: `${displayName} — תיק תורם`,
    description: `כל העמותות בישראל שקיבלו מימון מ-${displayName}, כולל פירוט לפי שנים וכתיבים גולמיים מרשם העמותות.`,
    openGraph: {
      title: `${displayName} | עקוב אחרי הכסף הציבורי`,
      description: `לאילו עמותות בישראל העביר ${displayName} מימון? נתונים רשמיים מ-data.gov.il.`,
    },
  }
}

export default function DonorPage() {
  return <DonorPageClient />
}
