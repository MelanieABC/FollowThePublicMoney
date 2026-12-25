import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "מפת קשרים וזרימת הכסף",
  description: "זרימת הכסף ממדינות זרות לעמותות בישראל, מעגלי קשרים ממוקדים ומנכ״לים הפעילים ביותר מעמותה אחת.",
}

export default function NetworkLayout({ children }: { children: React.ReactNode }) {
  return children
}
