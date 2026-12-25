import type { Metadata } from "next"
import OrganizationPageClient from "@/components/pages/org-page-client"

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
      title: "תיק עמותה",
      description: "פירוט מימון זר, תמיכות ממשלתיות ומקורות רשמיים לעמותה בישראל.",
    }
  }
  return {
    title: `עמותה ע״ר ${cleanId} — תיק מימון ומקורות`,
    description: `תרומות מישויות מדיניות זרות, תמיכות ממשלתיות ומסמכים רשמיים עבור עמותה ע״ר ${cleanId} מתוך data.gov.il ומפתח התקציב.`,
    openGraph: {
      title: `עמותה ע״ר ${cleanId} | עקוב אחרי הכסף הציבורי`,
      description: `תרומות מישויות מדיניות זרות, תמיכות ממשלתיות ומקורות רשמיים עבור עמותה ע״ר ${cleanId}.`,
    },
  }
}

export default function OrganizationPage() {
  return <OrganizationPageClient />
}
