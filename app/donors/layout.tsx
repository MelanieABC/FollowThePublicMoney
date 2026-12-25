import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "מי מממן — מדינות וגופים זרים",
  description: "דירוג מדינות וגופים זרים שמימנו עמותות בישראל לפי רשם העמותות, כולל איחוד משרדים ושגרירויות.",
}

export default function DonorsLayout({ children }: { children: React.ReactNode }) {
  return children
}
