/**
 * Reusable CSV export utility with BOM for Hebrew/Excel compatibility.
 * Every export MUST include a Source column — without source = no value.
 */

export interface CSVExportOptions {
  filename: string
  headers: string[]
  rows: (string | number | null | undefined)[][]
}

/**
 * Escapes a cell value for CSV: wraps in quotes, doubles internal quotes.
 */
function escapeCSV(value: string | number | null | undefined): string {
  const str = String(value ?? "")
  return `"${str.replace(/"/g, '""')}"`
}

/**
 * Triggers a CSV download in the browser.
 * Prepends UTF-8 BOM so Hebrew text renders correctly in Excel.
 */
export function exportToCSV({ filename, headers, rows }: CSVExportOptions): void {
  const csvContent = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) => row.map(escapeCSV).join(",")),
  ].join("\n")

  const blob = new Blob(["\ufeff" + csvContent], {
    type: "text/csv;charset=utf-8",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${filename}-${new Date().toISOString().split("T")[0]}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
