"use client"

import { useState, useMemo } from "react"
import { useLocale } from "@/lib/i18n/locale-context"
import { categories, matchRules, getMatchRulesByCategory } from "@/lib/data/docs-data"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  BookOpen,
  Search,
  ChevronRight,
  ChevronDown,
  Tag,
  FileText,
  Clock,
  Code,
  Folder,
  FolderOpen,
  AlertTriangle,
} from "lucide-react"

export default function DocsPage() {
  const { t, locale, isRTL } = useLocale()
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set())

  // Filter categories and rules based on search
  const filteredCategories = useMemo(() => {
    if (!searchQuery) return categories
    const query = searchQuery.toLowerCase()
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(query) ||
        cat.nameHe.includes(query) ||
        cat.description.toLowerCase().includes(query) ||
        getMatchRulesByCategory(cat.id).some(
          (rule) =>
            rule.pattern.toLowerCase().includes(query) ||
            rule.description.toLowerCase().includes(query)
        )
    )
  }, [searchQuery])

  const toggleCategory = (catId: string) => {
    const newExpanded = new Set(expandedCategories)
    if (newExpanded.has(catId)) {
      newExpanded.delete(catId)
    } else {
      newExpanded.add(catId)
    }
    setExpandedCategories(newExpanded)
  }

  const selectedCategoryData = selectedCategory
    ? categories.find((c) => c.id === selectedCategory)
    : null
  const selectedCategoryRules = selectedCategory
    ? getMatchRulesByCategory(selectedCategory)
    : []

  return (
    <div className="flex flex-col lg:flex-row h-full">
      {/* Sidebar - Categories */}
      <aside className="w-full lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-e border-border bg-card/50 p-4 max-h-[40vh] lg:max-h-none overflow-y-auto">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <BookOpen className="h-5 w-5" />
            {t.docs.title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t.docs.subtitle}</p>
        </div>

        {/* Search */}
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.docs.searchDocs}
              className={cn(
                "w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3",
                "text-sm placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring"
              )}
              dir={isRTL ? "rtl" : "ltr"}
            />
          </div>
        </div>

        {/* Category tree */}
        <nav className="space-y-1">
          <div className="mb-2 px-2 text-xs font-medium uppercase text-muted-foreground">
            {t.docs.categories}
          </div>
          {filteredCategories.map((category) => {
            const rules = getMatchRulesByCategory(category.id)
            const isExpanded = expandedCategories.has(category.id)
            const isSelected = selectedCategory === category.id

            return (
              <div key={category.id}>
                <button
                  onClick={() => {
                    toggleCategory(category.id)
                    setSelectedCategory(category.id)
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm transition-colors",
                    isSelected
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-accent text-foreground"
                  )}
                >
                  {isExpanded ? (
                    <FolderOpen className="h-4 w-4" style={{ color: category.color }} />
                  ) : (
                    <Folder className="h-4 w-4" style={{ color: category.color }} />
                  )}
                  <span className="flex-1 text-start truncate">
                    {locale === "he" ? category.nameHe : category.name}
                  </span>
                  <span className="text-xs text-muted-foreground">{rules.length}</span>
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>

                {/* Rules under category */}
                {isExpanded && rules.length > 0 && (
                  <div className="ms-4 mt-1 space-y-0.5 border-s border-border ps-2">
                    {rules.map((rule) => (
                      <button
                        key={rule.id}
                        onClick={() => setSelectedCategory(category.id)}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Tag className="h-3 w-3" />
                        <span className="truncate">{rule.id}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto p-6">
        {/* Live-engine disclosure — always visible, not collapsible.
            This rule set is checked before the larger canonicalization rule set
            (lib/data/donor-canonicalization.ts) and determines real dashboard
            output, so it must not read as passive reference documentation. */}
        <div className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <p className="flex items-center gap-1.5 font-medium text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {t.docs.liveEngineNoticeTitle}
          </p>
          <p className="mt-1 text-xs text-amber-200/80">{t.docs.liveEngineNotice}</p>
        </div>

        {selectedCategoryData ? (
          <div className="space-y-6">
            {/* Category header */}
            <div>
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-lg"
                  style={{ backgroundColor: selectedCategoryData.color + "20" }}
                >
                  <Folder
                    className="h-5 w-5"
                    style={{ color: selectedCategoryData.color }}
                  />
                </div>
                <div>
                  <h1 className="text-2xl font-bold">
                    {locale === "he"
                      ? selectedCategoryData.nameHe
                      : selectedCategoryData.name}
                  </h1>
                  <p className="text-muted-foreground">
                    {locale === "he"
                      ? selectedCategoryData.descriptionHe
                      : selectedCategoryData.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Match rules */}
            <div>
              <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
                <Code className="h-5 w-5" />
                {t.docs.matchRules}
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">
                  {selectedCategoryRules.length}
                </span>
              </h2>

              {selectedCategoryRules.length > 0 ? (
                <div className="grid gap-4">
                  {selectedCategoryRules.map((rule) => (
                    <Card key={rule.id}>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-base">{rule.id}</CardTitle>
                            <CardDescription>
                              {locale === "he" ? rule.descriptionHe : rule.description}
                            </CardDescription>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {rule.updatedAt === "unknown" ? t.docs.dateUnknown : rule.updatedAt}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {/* Pattern */}
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                            {t.docs.pattern}
                          </label>
                          <div className="rounded-lg bg-muted/50 p-3 font-mono text-sm">
                            {rule.pattern}
                          </div>
                        </div>

                        {/* Examples */}
                        {rule.examples.length > 0 && (
                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                              {t.docs.examples}
                            </label>
                            <div className="flex flex-wrap gap-2">
                              {rule.examples.map((example, index) => (
                                <span
                                  key={index}
                                  className="rounded-full bg-secondary px-3 py-1 text-xs"
                                >
                                  {example}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <FileText className="mb-3 h-10 w-10 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      {locale === "he"
                        ? "אין כללי התאמה לקטגוריה זו עדיין"
                        : "No match rules for this category yet"}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        ) : (
          // Welcome state
          <div className="flex h-full flex-col items-center justify-center text-center">
            <BookOpen className="mb-4 h-16 w-16 text-muted-foreground" />
            <h2 className="text-xl font-semibold">
              {locale === "he" ? "ברוכים הבאים לתיעוד" : "Welcome to Documentation"}
            </h2>
            <p className="mt-2 max-w-md text-muted-foreground">
              {locale === "he"
                ? "בחר קטגוריה מהתפריט כדי לצפות בכללי ההתאמה ותיעוד הנתונים"
                : "Select a category from the menu to view match rules and data documentation"}
            </p>

            {/* Quick stats */}
            <div className="mt-8 flex gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">{categories.length}</div>
                <div className="text-sm text-muted-foreground">
                  {locale === "he" ? "קטגוריות" : "Categories"}
                </div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">{matchRules.length}</div>
                <div className="text-sm text-muted-foreground">
                  {locale === "he" ? "כללי התאמה" : "Match Rules"}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
