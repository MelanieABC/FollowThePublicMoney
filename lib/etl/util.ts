// Shared ETL helpers for loading the knowledge graph.

const CHUNK = 1000

export async function upsertChunked(
   
  table: any,
  rows: Record<string, unknown>[],
  onConflict: string,
  label: string,
  log: (msg: string) => void = () => {}
): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const slice = rows.slice(i, i + CHUNK)
    const { error } = await table.upsert(slice, { onConflict, ignoreDuplicates: false })
    if (error) throw new Error(`${label} upsert failed at ${i}: ${error.message}`)
  }
  log(`  ${label}: ${rows.length} upserted`)
}

/** Canonical entity row (consistent column set across all ETLs). */
export function entityRow(
  id: string,
  kind: string,
  fields: { ngo_number?: string | null; name_he?: string | null; name_en?: string | null; country?: string | null; type?: string | null } = {}
): Record<string, unknown> {
  return {
    id,
    kind,
    ngo_number: fields.ngo_number ?? null,
    name_he: fields.name_he ?? null,
    name_en: fields.name_en ?? null,
    country: fields.country ?? null,
    type: fields.type ?? null,
  }
}
