import type { Metadata, Viewport } from "next"
import "./globals.css"
import { LocaleProvider } from "@/lib/i18n/locale-context"
import { DataProvider } from "@/lib/data/data-provider"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"
import { LegalTopBanner } from "@/components/legal/legal-components"
import { MotionProvider, PageTransition } from "@/components/ui/motion-primitives"

export const metadata: Metadata = {
  title: {
    default: "Follow the Public Money | עקוב אחרי הכסף הציבורי",
    template: "%s | Follow the Public Money",
  },
  description:
    "דשבורד שקיפות ציבורי לתרומות מישויות מדיניות זרות לעמותות בישראל — נתונים רשמיים מלאים מ-data.gov.il, מפתח התקציב ו-ProPublica IRS 990.",
  keywords: [
    "donations",
    "transparency",
    "Israel",
    "foreign donations",
    "NGO",
    "תרומות",
    "שקיפות",
    "עמותות",
    "ישויות מדיניות זרות",
    "כסף ציבורי",
    "data.gov.il",
    "Open Budget",
  ],
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://followthemoney.co.il"),
  openGraph: {
    title: "Follow the Public Money | עקוב אחרי הכסף הציבורי",
    description:
      "דשבורד שקיפות ציבורי לתרומות מישויות מדיניות זרות לארגונים בישראל — איחוד ישויות, הבחנת תורמים וגרף קשרים מבוסס נתונים רשמיים בלבד.",
    siteName: "Follow the Public Money",
    locale: "he_IL",
    alternateLocale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Follow the Public Money | עקוב אחרי הכסף הציבורי",
    description:
      "Public transparency dashboard for foreign state-entity donations to Israeli NGOs. Official registry data only.",
  },
  robots: {
    index: true,
    follow: true,
  },
}

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="he" dir="rtl" suppressHydrationWarning data-scroll-behavior="smooth">
      <body className="font-sans overflow-x-hidden">
        <MotionProvider>
          <LocaleProvider>
            <DataProvider>
              {/* Legal disclaimer banner - always visible, not collapsible */}
              <LegalTopBanner />
              <div className="flex min-h-[calc(100vh-76px)] bg-[rgb(10,10,10)]">
                <Sidebar />
                <div className="flex flex-1 flex-col min-w-0">
                  <Header />
                  <main className="flex-1 overflow-auto bg-[rgb(10,10,10)]">
                    <PageTransition>{children}</PageTransition>
                  </main>
                </div>
              </div>
            </DataProvider>
          </LocaleProvider>
        </MotionProvider>
      </body>
    </html>
  )
}
