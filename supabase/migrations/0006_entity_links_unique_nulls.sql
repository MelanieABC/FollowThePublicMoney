-- 0006_entity_links_unique_nulls.sql
-- Prevents duplicate entity_links rows when `year` is NULL (e.g. CEO links from lib/etl/ceo.ts).
-- Deduplicates any existing duplicate rows before recreating the constraint with NULLS NOT DISTINCT.

DELETE FROM entity_links a
USING entity_links b
WHERE a.ctid > b.ctid
  AND a.from_entity = b.from_entity
  AND a.to_entity = b.to_entity
  AND a.rel = b.rel
  AND a.year IS NOT DISTINCT FROM b.year
  AND a.source = b.source;

ALTER TABLE entity_links
  DROP CONSTRAINT IF EXISTS entity_links_from_entity_to_entity_rel_year_source_key;

ALTER TABLE entity_links
  ADD CONSTRAINT entity_links_from_entity_to_entity_rel_year_source_key
  UNIQUE NULLS NOT DISTINCT (from_entity, to_entity, rel, year, source);
