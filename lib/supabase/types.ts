// Row shapes for the knowledge-graph tables (see supabase/migrations/0001_init.sql).

export type EntityKind = "org" | "donor" | "person" | "gov" | "party"
export type Confidence = "exact" | "likely" | "partial"
export type Freshness = "live" | "scheduled" | "snapshot" | "manual"

export interface EntityRow {
  id: string
  kind: EntityKind
  ngo_number: string | null
  name_he: string | null
  name_en: string | null
  country: string | null
  type: string | null
}

export interface EntityAliasRow {
  entity_id: string
  raw_name: string
  source: string
  confidence: Confidence
}

export interface EntityLinkRow {
  from_entity: string
  to_entity: string
  rel: string
  amount_ils: number | null
  year: number | null
  source: string
  source_url: string | null
  confidence: Confidence
  edge_class?: string | null
}

export interface DataSourceRow {
  key: string
  label_he: string
  label_en: string
  url: string | null
  freshness: Freshness
  last_refresh: string | null
}
