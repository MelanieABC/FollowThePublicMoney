import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "מי מקבל — עמותות בישראל",
  description: "דירוג עמותות בישראל שקיבלו מימון מישויות מדיניות זרות, כולל תלות בתורם מוביל, קפיצות שנתיות ותמיכות ממשלתיות.",
}

export default function OrganizationsLayout({ children }: { children: React.ReactNode }) {
  return children
}
