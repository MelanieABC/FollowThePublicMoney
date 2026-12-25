"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLocale } from "@/lib/i18n/locale-context"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Search,
  Building2,
  Users,
  Network,
  FileText,
  GitMerge,
  ChevronLeft,
  ChevronRight,
  BookMarked,
  Menu,
  X,
} from "lucide-react"
import { useState } from "react"

type NavItem = { href: string; icon: typeof LayoutDashboard; labelKey: string }
type NavSection = { sectionKey: string; items: NavItem[] }

const navSections: NavSection[] = [
  // Clean-slate v1 MVP scope: 8 verified foreign-donations routes across 3 sections.
  {
    sectionKey: "start",
    items: [
      { href: "/", icon: LayoutDashboard, labelKey: "home" },
      { href: "/super-search", icon: Search, labelKey: "superSearch" },
    ],
  },
  {
    sectionKey: "entities",
    items: [
      { href: "/donors", icon: Users, labelKey: "donors" },
      { href: "/organizations", icon: Building2, labelKey: "organizations" },
      { href: "/network", icon: Network, labelKey: "network" },
      { href: "/entity-unification", icon: GitMerge, labelKey: "entityUnification" },
    ],
  },
  {
    sectionKey: "about",
    items: [
      { href: "/methodology", icon: BookMarked, labelKey: "methodology" },
      { href: "/docs", icon: FileText, labelKey: "docs" },
    ],
  },
]

const sectionLabels: Record<string, { en: string; he: string }> = {
  start: { en: "Start", he: "התחלה" },
  entities: { en: "Who funds whom", he: "מי מממן את מי" },
  about: { en: "How we know", he: "איך אנחנו יודעים" },
}

export function Sidebar() {
  const pathname = usePathname()
  const { t, isRTL } = useLocale()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const CollapseIcon = isRTL
    ? collapsed ? ChevronLeft : ChevronRight
    : collapsed ? ChevronRight : ChevronLeft

  const navContent = (
    <>
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 border-b border-[rgb(38,38,38)] px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/20">
          <span className="text-sm font-bold text-white">FTM</span>
        </div>
        {!collapsed && (
          <div className="flex flex-col overflow-hidden">
            <span className="truncate text-sm font-semibold text-white">
              {isRTL ? "עקוב אחרי הכסף הציבורי" : "Follow the Public Money"}
            </span>
            <span className="truncate text-xs text-[rgb(163,163,163)]">
              {isRTL ? "שקיפות תרומות זרות" : "Foreign Donation Transparency"}
            </span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3">
        {navSections.map((section) => {
          const sectionLabel = sectionLabels[section.sectionKey]
          return (
            <div key={section.sectionKey} className="mb-3">
              {!collapsed && section.sectionKey !== "start" && (
                <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[rgb(115,115,115)]">
                  {isRTL ? sectionLabel.he : sectionLabel.en}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`)
                  const Icon = item.icon
                  const label = (t.nav as Record<string, string>)[item.labelKey] ?? item.labelKey

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200",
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
            </div>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-[rgb(38,38,38)] p-4">
        {!collapsed && (
          <div className="text-xs text-[rgb(115,115,115)] space-y-0.5">
            <p>{isRTL ? "נתונים: data.gov.il" : "Source: data.gov.il"}</p>
            <p>
              {isRTL ? (
                <>
                  חלק מהנתונים:{" "}
                  <a
                    href="https://next.obudget.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[rgb(163,163,163)]"
                  >
                    מפתח התקציב
                  </a>{" "}
                  —{" "}
                  <a
                    href="https://www.hasadna.org.il"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[rgb(163,163,163)]"
                  >
                    הסדנא לידע ציבורי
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
                  </a>{" "}
                  by{" "}
                  <a
                    href="https://www.hasadna.org.il"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[rgb(163,163,163)]"
                  >
                    Public Knowledge Workshop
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
      {/* Mobile hamburger button — only visible below lg */}
      <button
        onClick={() => setMobileOpen(true)}
        className={cn(
          "lg:hidden fixed bottom-4 end-4 z-40 shadow-lg shadow-black/50",
          "flex h-10 w-10 items-center justify-center rounded-xl",
          "bg-[rgb(22,22,22)] border border-[rgb(56,56,56)]",
          "text-neutral-200 hover:text-white hover:border-[rgb(59,130,246)] transition-all"
        )}
        aria-label={isRTL ? "פתח תפריט" : "Open menu"}
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside
        aria-hidden={!mobileOpen}
        className={cn(
          "lg:hidden fixed inset-y-0 start-0 z-50 flex flex-col w-64",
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

      {/* Desktop sidebar — hidden on mobile */}
      <aside
        className={cn(
          "hidden lg:relative lg:flex lg:flex-col border-e transition-all duration-300",
          "bg-[rgb(10,10,10)] border-[rgb(38,38,38)]",
          collapsed ? "w-16" : "w-64"
        )}
      >
        {navContent}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "absolute -end-3 top-20 flex h-6 w-6 items-center justify-center",
            "rounded-full border bg-[rgb(20,20,20)] border-[rgb(46,46,46)]",
            "text-[rgb(163,163,163)] hover:text-white hover:border-[rgb(59,130,246)] transition-all"
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <CollapseIcon className="h-3 w-3" />
        </button>
      </aside>
    </>
  )
}
