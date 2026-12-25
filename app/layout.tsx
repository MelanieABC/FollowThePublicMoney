import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import "./globals.css"
import { LocaleProvider } from "@/lib/i18n/locale-context"
import { DataProvider } from "@/lib/data/data-provider"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { LegalTopBanner } from "@/components/legal/legal-components"
import { MotionProvider, PageTransition } from "@/components/ui/motion-primitives"
import { SITE_URL } from "@/lib/site-config"

const hebrewSans = localFont({
  src: [
    { path: "./fonts/hebrew-regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/hebrew-bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-hebrew-sans",
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "עקוב אחרי הכסף הציבורי | Follow the Public Money",
    template: "%s | עקוב אחרי הכסף הציבורי",
  },
  description:
    "מי מממן את העמותות בישראל? בדקו כל עמותה או מדינה זרה מתוך הנתונים הרשמיים של רשם העמותות (data.gov.il), מפתח התקציב ו-ProPublica.",
  keywords: [
    "תרומות",
    "שקיפות",
    "עמותות",
    "ישויות מדיניות זרות",
    "כסף ציבורי",
    "data.gov.il",
    "מפתח התקציב",
    "donations",
    "transparency",
    "Israel",
    "NGO",
  ],
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: "עקוב אחרי הכסף הציבורי | מי מממן את העמותות בישראל?",
    description:
      "בדקו כל עמותה או מדינה זרה מתוך הנתונים הרשמיים של רשם העמותות ומפתח התקציב — בשפה פשוטה ובשקיפות מלאה.",
    siteName: "עקוב אחרי הכסף הציבורי",
    locale: "he_IL",
    alternateLocale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "עקוב אחרי הכסף הציבורי | מי מממן את העמותות בישראל?",
    description:
      "בדקו כל עמותה או מדינה זרה מתוך הנתונים הרשמיים של רשם העמותות ומפתח התקציב.",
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
    <html
      lang="he"
      dir="rtl"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={hebrewSans.variable}
    >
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
                  <Footer />
                </div>
              </div>
            </DataProvider>
          </LocaleProvider>
        </MotionProvider>
      </body>
    </html>
  )
}
