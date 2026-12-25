-- Follow The Public Money — knowledge-graph core schema (Phase 1)
-- Run this once in the Supabase SQL editor (or via the Supabase CLI).
-- pgvector (embeddings) is intentionally deferred to a later migration (Phase 4).

create extension if not exists pg_trgm;

-- ── Source catalogue: drives "last updated" badges + freshness labels ──
create table if not exists data_sources (
  key          text primary key,
  label_he     text not null,
  label_en     text not null,
  url          text,
  freshness    text not null default 'live'
               check (freshness in ('live','scheduled','snapshot','manual')),
  last_refresh timestamptz
);

-- ── Canonical entity: unifies organization / donor / person ──
create table if not exists entities (
  id         text primary key,            -- 'org:<ngo_number>' | 'donor:<canonical_id>' | 'person:<slug>'
  kind       text not null check (kind in ('org','donor','person')),
  ngo_number text,
  name_he    text,
  name_en    text,
  country    text,
  type       text,                         -- entity sub-type (e.g. donor entity type)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists entities_kind_idx    on entities (kind);
create index if not exists entities_ngo_idx      on entities (ngo_number);
create index if not exists entities_name_he_trgm on entities using gin (name_he gin_trgm_ops);
create index if not exists entities_name_en_trgm on entities using gin (name_en gin_trgm_ops);

-- ── Raw name variants pointing at a canonical entity, with stored confidence ──
create table if not exists entity_aliases (
  id          bigint generated always as identity primary key,
  entity_id   text not null references entities(id) on delete cascade,
  raw_name    text not null,
  source      text not null default '',
  confidence  text not null default 'exact' check (confidence in ('exact','likely','partial')),
  reviewed_by text,
  created_at  timestamptz not null default now(),
  unique (entity_id, raw_name, source)
);
create index if not exists entity_aliases_entity_idx on entity_aliases (entity_id);
create index if not exists entity_aliases_raw_trgm   on entity_aliases using gin (raw_name gin_trgm_ops);

-- ── Typed relationships with provenance (the graph edges) ──
create table if not exists entity_links (
  id          bigint generated always as identity primary key,
  from_entity text not null references entities(id) on delete cascade,
  to_entity   text not null references entities(id) on delete cascade,
  rel         text not null,               -- 'donated_to' | 'contracts_with' | 'director_of' | ...
  amount_ils  numeric,
  year        int,
  source      text not null default '',
  source_url  text,
  observed_on date,
  confidence  text not null default 'exact' check (confidence in ('exact','likely','partial')),
  created_at  timestamptz not null default now(),
  unique (from_entity, to_entity, rel, year, source)
);
create index if not exists entity_links_from_idx on entity_links (from_entity);
create index if not exists entity_links_to_idx   on entity_links (to_entity);
create index if not exists entity_links_rel_idx  on entity_links (rel);

-- ── Dated raw snapshots: the evidence layer (prove what a source said, when) ──
create table if not exists source_snapshots (
  id          bigint generated always as identity primary key,
  source      text not null,
  resource_id text,
  fetched_at  timestamptz not null default now(),
  row_count   int,
  payload     jsonb
);
create index if not exists source_snapshots_source_idx on source_snapshots (source, fetched_at desc);

-- ── Seed the source catalogue (last_refresh is filled by each ETL run) ──
insert into data_sources (key, label_he, label_en, url, freshness) values
  ('donations',   'data.gov.il — תרומות מישויות מדיניות זרות', 'data.gov.il — Foreign donations', 'https://data.gov.il/', 'live'),
  ('obudget',     'מפתח התקציב', 'Open Budget', 'https://next.obudget.org/', 'live'),
  ('lobbyists',   'רשם השדלנים בכנסת', 'Knesset Lobbyists Registry', 'https://main.knesset.gov.il/About/Lobbyist/Pages/Lobbyist.aspx', 'live'),
  ('eu_fts',      'מערכת השקיפות של האיחוד האירופי', 'EU Financial Transparency System', 'https://ec.europa.eu/budget/financial-transparency-system/', 'scheduled'),
  ('irs990',      'ProPublica — IRS 990', 'ProPublica Nonprofit Explorer', 'https://projects.propublica.org/nonprofits/', 'live'),
  ('comptroller', 'מבקר המדינה', 'State Comptroller of Israel', 'https://www.mevaker.gov.il/', 'manual')
on conflict (key) do nothing;

-- ── Access control (RLS): anyone may READ; only the service role may WRITE ──
-- The app reads with the public (publishable/anon) key under these read-only
-- policies. The ETL writes with the service-role key, which bypasses RLS.
do $$
declare t text;
begin
  foreach t in array array['entities','entity_aliases','entity_links','source_snapshots','data_sources']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "public read" on %I', t);
    execute format('create policy "public read" on %I for select to anon, authenticated using (true)', t);
  end loop;
end $$;
