"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { useLocale } from "@/lib/i18n/locale-context"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Building2,
  Users,
  Network,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react"

type NavItem = {
  href: string
  icon: typeof LayoutDashboard
  labelHe: string
  labelEn: string
}

const navItems: NavItem[] = [
  { href: "/", icon: LayoutDashboard, labelHe: "ראשי וחיפוש", labelEn: "Overview & Search" },
  { href: "/donors", icon: Users, labelHe: "מי מממן", labelEn: "Who Funds" },
  { href: "/organizations", icon: Building2, labelHe: "מי מקבל", labelEn: "Who Receives" },
  { href: "/network", icon: Network, labelHe: "מפת קשרים", labelEn: "Connections" },
  { href: "/methodology", icon: BookMarked, labelHe: "מקורות ואמינות", labelEn: "Sources & Trust" },
]

export function Sidebar() {
  const pathname = usePathname()
  const { isRTL } = useLocale()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onOpen = () => setMobileOpen(true)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false)
    }
    window.addEventListener("ftpm:open-mobile-nav", onOpen)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("ftpm:open-mobile-nav", onOpen)
      window.removeEventListener("keydown", onKey)
    }
  }, [])

  const CollapseIcon = isRTL
    ? collapsed
      ? ChevronLeft
      : ChevronRight
    : collapsed
      ? ChevronRight
      : ChevronLeft

  const navContent = (
    <>
      {/* Clickable Logo */}
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className="flex h-16 items-center gap-3 border-b border-[rgb(38,38,38)] px-4 hover:bg-[rgb(18,18,18)] transition-colors"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/20">
          <span className="text-sm font-bold text-white">FTM</span>
        </div>
        {!collapsed && (
          <div className="flex flex-col overflow-hidden">
            <span className="truncate text-sm font-semibold text-white">
              {isRTL ? "עקוב אחרי הכסף הציבורי" : "Follow the Public Money"}
            </span>
            <span className="truncate text-xs text-[rgb(163,163,163)]">
              {isRTL ? "מימון זר לעמותות בישראל" : "Foreign Funding of Israeli NGOs"}
            </span>
          </div>
        )}
      </Link>

      {/* Navigation — 5 crisp, non-overlapping screens */}
      <nav className="flex-1 overflow-y-auto p-3">
        <div className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`)
            const Icon = item.icon
            const label = isRTL ? item.labelHe : item.labelEn

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-blue-500/10 text-blue-400 shadow-sm"
                    : "text-[rgb(163,163,163)] hover:bg-[rgb(38,38,38)] hover:text-white"
                )}
                title={collapsed ? label : undefined}
              >
                <Icon className={cn("h-4.5 w-4.5 shrink-0", isActive && "text-blue-400")} />
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-[rgb(38,38,38)] p-4">
        {!collapsed && (
          <div className="text-xs text-[rgb(115,115,115)] space-y-0.5">
            <p>{isRTL ? "מקור ראשי: data.gov.il" : "Primary source: data.gov.il"}</p>
            <p>
              {isRTL ? (
                <>
                  נתונים נוספים:{" "}
                  <a
                    href="https://next.obudget.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[rgb(163,163,163)]"
                  >
                    מפתח התקציב
                  </a>
                </>
              ) : (
                <>
                  Additional data:{" "}
                  <a
                    href="https://next.obudget.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[rgb(163,163,163)]"
                  >
                    Open Budget
                  </a>
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </>
  )

  return (
    <>
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        aria-hidden={!mobileOpen}
        className={cn(
          "no-print lg:hidden fixed inset-y-0 start-0 z-50 flex flex-col w-64",
          "bg-[rgb(10,10,10)] border-e border-[rgb(38,38,38)]",
          "transition-transform duration-300",
          mobileOpen
            ? "translate-x-0 visible"
            : cn(
                "invisible pointer-events-none",
                isRTL ? "translate-x-full" : "-translate-x-full"
              )
        )}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "absolute top-4 end-4",
            "flex h-7 w-7 items-center justify-center rounded-lg",
            "text-[rgb(163,163,163)] hover:text-white transition-colors"
          )}
          aria-label={isRTL ? "סגור תפריט" : "Close menu"}
        >
          <X className="h-4 w-4" />
        </button>
        {navContent}
      </aside>

      <aside
        className={cn(
          "no-print hidden lg:relative lg:flex lg:flex-col border-e transition-all duration-300",
          "bg-[rgb(10,10,10)] border-[rgb(38,38,38)]",
          collapsed ? "w-16" : "w-64"
        )}
      >
        {navContent}

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "absolute -end-3 top-20 flex h-6 w-6 items-center justify-center",
            "rounded-full border bg-[rgb(20,20,20)] border-[rgb(46,46,46)]",
            "text-[rgb(163,163,163)] hover:text-white hover:border-[rgb(59,130,246)] transition-all"
          )}
          aria-label={
            collapsed
              ? isRTL
                ? "הרחב תפריט צד"
                : "Expand sidebar"
              : isRTL
                ? "כווץ תפריט צד"
                : "Collapse sidebar"
          }
        >
          <CollapseIcon className="h-3 w-3" />
        </button>
      </aside>
    </>
  )
}
