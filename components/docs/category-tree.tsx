"use client";

import { useState } from "react";
import { useLocale } from "@/lib/i18n/locale-context";
import { ChevronRight, Folder, FolderOpen, FileText, Plus } from "lucide-react";

export interface DocCategory {
  id: string;
  name: string;
  nameHe?: string;
  children?: DocCategory[];
  docCount?: number;
}

interface CategoryTreeProps {
  categories: DocCategory[];
  selectedId?: string;
  onSelect: (category: DocCategory) => void;
  onAddCategory?: (parentId: string | null) => void;
  expandedIds?: Set<string>;
}

export function CategoryTree({
  categories,
  selectedId,
  onSelect,
  onAddCategory,
  expandedIds: controlledExpandedIds,
}: CategoryTreeProps) {
  const { locale } = useLocale();
  const [localExpandedIds, setLocalExpandedIds] = useState<Set<string>>(new Set(["root"]));
  
  const expandedIds = controlledExpandedIds || localExpandedIds;

  const toggleExpanded = (id: string) => {
    if (!controlledExpandedIds) {
      setLocalExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    }
  };

  const renderCategory = (category: DocCategory, depth: number = 0) => {
    const isExpanded = expandedIds.has(category.id);
    const isSelected = selectedId === category.id;
    const hasChildren = category.children && category.children.length > 0;
    const name = locale === "he" && category.nameHe ? category.nameHe : category.name;

    return (
      <div key={category.id}>
        <div
          className={`group flex items-center gap-1 py-1.5 px-2 rounded-md cursor-pointer transition-colors ${
            isSelected
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          }`}
          style={{ paddingInlineStart: `${depth * 12 + 8}px` }}
        >
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleExpanded(category.id);
              }}
              className="p-0.5 rounded hover:bg-muted transition-colors"
            >
              <ChevronRight
                className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-90" : ""}`}
              />
            </button>
          ) : (
            <span className="w-5" />
          )}
          
          <button
            onClick={() => onSelect(category)}
            className="flex-1 flex items-center gap-2 text-start"
          >
            {hasChildren ? (
              isExpanded ? (
                <FolderOpen className="w-4 h-4" />
              ) : (
                <Folder className="w-4 h-4" />
              )
            ) : (
              <FileText className="w-4 h-4" />
            )}
            <span className="text-sm truncate">{name}</span>
            {category.docCount !== undefined && category.docCount > 0 && (
              <span className="text-xs text-muted-foreground">
                ({category.docCount})
              </span>
            )}
          </button>

          {onAddCategory && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddCategory(category.id);
              }}
              className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-muted transition-all"
              title="Add subcategory"
            >
              <Plus className="w-3 h-3" />
            </button>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div>
            {category.children!.map((child) => renderCategory(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="py-2">
      {categories.map((category) => renderCategory(category))}
      
      {onAddCategory && (
        <button
          onClick={() => onAddCategory(null)}
          className="w-full flex items-center gap-2 py-1.5 px-2 mt-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      )}
    </div>
  );
}
