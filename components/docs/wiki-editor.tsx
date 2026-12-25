"use client";

import { useState } from "react";
import { useLocale } from "@/lib/i18n/locale-context";
import { translations } from "@/lib/i18n/translations";
import { Edit3, Eye, Save, X, Clock, ChevronDown } from "lucide-react";

interface WikiEditorProps {
  initialContent: string;
  onSave: (content: string) => void;
  onCancel: () => void;
  history?: Array<{ version: number; date: string; author: string; content: string }>;
}

export function WikiEditor({ initialContent, onSave, onCancel, history = [] }: WikiEditorProps) {
  const { locale } = useLocale();
  const t = translations[locale];
  const [content, setContent] = useState(initialContent);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [showHistory, setShowHistory] = useState(false);

  const renderMarkdown = (text: string) => {
    // Simple markdown rendering
    return text
      .split("\n\n")
      .map((paragraph, i) => {
        // Headers
        if (paragraph.startsWith("### ")) {
          return (
            <h3 key={i} className="text-lg font-semibold text-foreground mt-6 mb-3">
              {paragraph.slice(4)}
            </h3>
          );
        }
        if (paragraph.startsWith("## ")) {
          return (
            <h2 key={i} className="text-xl font-semibold text-foreground mt-8 mb-4">
              {paragraph.slice(3)}
            </h2>
          );
        }
        if (paragraph.startsWith("# ")) {
          return (
            <h1 key={i} className="text-2xl font-bold text-foreground mt-8 mb-4">
              {paragraph.slice(2)}
            </h1>
          );
        }
        // Lists
        if (paragraph.startsWith("- ") || paragraph.startsWith("* ")) {
          const items = paragraph.split("\n").filter(Boolean);
          return (
            <ul key={i} className="list-disc list-inside space-y-1 text-muted-foreground mb-4">
              {items.map((item, j) => (
                <li key={j}>{item.slice(2)}</li>
              ))}
            </ul>
          );
        }
        // Code blocks
        if (paragraph.startsWith("```")) {
          const code = paragraph.slice(3, -3);
          return (
            <pre key={i} className="bg-muted/50 p-4 rounded-lg overflow-x-auto mb-4">
              <code className="text-sm text-foreground">{code}</code>
            </pre>
          );
        }
        // Regular paragraph
        return (
          <p key={i} className="text-muted-foreground mb-4 leading-relaxed">
            {paragraph}
          </p>
        );
      });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode("edit")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors ${
              mode === "edit"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <Edit3 className="w-4 h-4" />
            {t.docs.edit}
          </button>
          <button
            onClick={() => setMode("preview")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors ${
              mode === "preview"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <Eye className="w-4 h-4" />
            {t.docs.preview}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {history.length > 0 && (
            <div className="relative">
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <Clock className="w-4 h-4" />
                {t.docs.history}
                <ChevronDown className={`w-4 h-4 transition-transform ${showHistory ? "rotate-180" : ""}`} />
              </button>
              {showHistory && (
                <div className="absolute end-0 top-full mt-2 w-64 bg-card border border-border rounded-lg shadow-lg z-50">
                  <div className="p-2 max-h-64 overflow-y-auto">
                    {history.map((entry) => (
                      <button
                        key={entry.version}
                        onClick={() => {
                          setContent(entry.content);
                          setShowHistory(false);
                        }}
                        className="w-full text-start p-2 rounded hover:bg-muted transition-colors"
                      >
                        <div className="text-sm font-medium text-foreground">
                          v{entry.version}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {entry.date} - {entry.author}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <button
            onClick={onCancel}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
            {t.common.cancel}
          </button>
          <button
            onClick={() => onSave(content)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Save className="w-4 h-4" />
            {t.common.save}
          </button>
        </div>
      </div>

      {/* Editor / Preview */}
      <div className="flex-1 overflow-auto">
        {mode === "edit" ? (
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full h-full p-6 bg-background text-foreground font-mono text-sm resize-none focus:outline-none"
            placeholder={t.docs.startWriting}
            dir={locale === "he" ? "rtl" : "ltr"}
          />
        ) : (
          <div className="p-6" dir={locale === "he" ? "rtl" : "ltr"}>
            {renderMarkdown(content)}
          </div>
        )}
      </div>
    </div>
  );
}
