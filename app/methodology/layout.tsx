import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "מקורות, מתודולוגיה ואמינות",
  description: "מקורות הנתונים הרשמיים, שיטת ניקוי החריגים, איחוד כתיבי תורמים, מגבלות ידועות ודיווח על טעויות.",
}

export default function MethodologyLayout({ children }: { children: React.ReactNode }) {
  return children
}
