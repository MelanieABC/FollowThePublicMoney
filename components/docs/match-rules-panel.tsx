"use client";

import { useState } from "react";
import { useLocale } from "@/lib/i18n/locale-context";
import { translations } from "@/lib/i18n/translations";
import type { MatchRule } from "@/lib/data/types";
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  History, 
  Tag, 
  Clock,
  ChevronRight,
  Filter
} from "lucide-react";

interface MatchRulesPanelProps {
  rules: MatchRule[];
  onAddRule?: (rule: Omit<MatchRule, "id" | "createdAt" | "updatedAt">) => void;
  onEditRule?: (id: string, rule: Partial<MatchRule>) => void;
  onDeleteRule?: (id: string) => void;
  readOnly?: boolean;
}

export function MatchRulesPanel({
  rules,
  onAddRule,
  onEditRule,
  onDeleteRule,
  readOnly = true,
}: MatchRulesPanelProps) {
  const { locale } = useLocale();
  const t = translations[locale];
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedRule, setExpandedRule] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRule, setNewRule] = useState({ pattern: "", category: "", description: "" });

  // Get unique categories
  const categories = Array.from(new Set(rules.map((r) => r.category)));

  // Filter rules
  const filteredRules = rules.filter((rule) => {
    const matchesSearch =
      !searchQuery ||
      rule.pattern.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rule.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rule.descriptionHe?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || rule.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleAddRule = () => {
    if (onAddRule && newRule.pattern && newRule.category) {
      onAddRule({ ...newRule, descriptionHe: "", examples: [] });
      setNewRule({ pattern: "", category: "", description: "" });
      setShowAddForm(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">{t.docs.matchRules}</h2>
          {!readOnly && (
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t.docs.addRule}
            </button>
          )}
        </div>

        {/* Search and Filter */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.docs.searchRules}
              className="w-full ps-9 pe-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              dir={locale === "he" ? "rtl" : "ltr"}
            />
          </div>
          <div className="relative">
            <select
              value={selectedCategory || ""}
              onChange={(e) => setSelectedCategory(e.target.value || null)}
              className="appearance-none ps-3 pe-8 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">{t.docs.allCategories}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <Filter className="absolute end-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Add Rule Form */}
      {showAddForm && !readOnly && (
        <div className="p-4 border-b border-border bg-muted/30">
          <div className="space-y-3">
            <input
              type="text"
              value={newRule.pattern}
              onChange={(e) => setNewRule({ ...newRule, pattern: e.target.value })}
              placeholder={t.docs.patternPlaceholder}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <input
              type="text"
              value={newRule.category}
              onChange={(e) => setNewRule({ ...newRule, category: e.target.value })}
              placeholder={t.docs.categoryPlaceholder}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <textarea
              value={newRule.description}
              onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
              placeholder={t.docs.descriptionPlaceholder}
              rows={2}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleAddRule}
                className="px-3 py-1.5 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                {t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules List */}
      <div className="flex-1 overflow-auto">
        {filteredRules.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            {t.docs.noRulesFound}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredRules.map((rule) => (
              <div
                key={rule.id}
                className="group hover:bg-muted/30 transition-colors"
              >
                <button
                  onClick={() => setExpandedRule(expandedRule === rule.id ? null : rule.id)}
                  className="w-full p-4 text-start"
                >
                  <div className="flex items-start gap-3">
                    <ChevronRight
                      className={`w-4 h-4 mt-1 text-muted-foreground transition-transform ${
                        expandedRule === rule.id ? "rotate-90" : ""
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <code className="px-2 py-0.5 bg-primary/10 text-primary rounded text-sm font-mono">
                          {rule.pattern}
                        </code>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-muted rounded text-xs text-muted-foreground">
                          <Tag className="w-3 h-3" />
                          {rule.category}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">
                        {locale === "he" && rule.descriptionHe
                          ? rule.descriptionHe
                          : rule.description}
                      </p>
                    </div>
                    {!readOnly && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditRule?.(rule.id, rule);
                          }}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteRule?.(rule.id);
                          }}
                          className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </button>

                {/* Expanded Details */}
                {expandedRule === rule.id && (
                  <div className="px-4 pb-4 ps-11">
                    <div className="p-4 bg-muted/50 rounded-lg space-y-3">
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-1">
                          {t.docs.description}
                        </div>
                        <p className="text-sm text-foreground">
                          {locale === "he" && rule.descriptionHe
                            ? rule.descriptionHe
                            : rule.description}
                        </p>
                      </div>
                      {(rule as any).subMatches && (rule as any).subMatches.length > 0 && (
                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-2">
                            {t.docs.subMatches}
                          </div>
                          <div className="space-y-1">
                            {((rule as any).subMatches as any[]).map((sub: any, i: number) => (
                              <div
                                key={i}
                                className="flex items-center gap-2 text-sm"
                              >
                                <code className="px-1.5 py-0.5 bg-background rounded text-xs font-mono text-primary">
                                  {sub.pattern}
                                </code>
                                <span className="text-muted-foreground">→</span>
                                <span className="text-foreground">{sub.subCategory}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t border-border">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {t.docs.updated}: {new Date(rule.updatedAt).toLocaleDateString(locale)}
                        </span>
                        {(rule as any).history && Array.isArray((rule as any).history) && (
                          <span className="flex items-center gap-1">
                            <History className="w-3 h-3" />
                            {(rule as any).history.length} {t.docs.versions}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
