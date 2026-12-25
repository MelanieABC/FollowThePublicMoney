-- FollowThePublicMoney-IL — snapshot archive
--
-- WHY THIS EXISTS
-- data.gov.il publishes CURRENT STATE ONLY. When an NGO corrects a previously
-- filed amount, or a row is withdrawn, the earlier version is simply gone — the
-- publisher keeps no history and neither does anyone else. Every day we do not
-- snapshot is a day of history that cannot be recovered later.
--
-- That makes `changes` the point of this schema, not a nice-to-have: it is the
-- only place where "what they reported yesterday vs. today" can ever be seen.
--
-- DESIGN RULE (non-negotiable)
-- raw_rows is immutable. Nothing derived is ever written back into it. Every
-- number the dashboard shows must be recomputable from raw_rows alone, so that
-- a member of the public can check our work — and so that when we discover a
-- matching rule was wrong, we can re-run history instead of losing it.

-- ─────────────────────────────────────────────────────────────────────────────
-- snapshots — one row per fetch of one resource
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.snapshots (
  id              bigint generated always as identity primary key,
  -- data.gov.il resource_id (a UUID in practice, kept as text so other sources
  -- with different id shapes can share this table later).
  resource_id     text        not null,
  -- Human-readable label, e.g. "foreign donations" — convenience only.
  resource_label  text,
  source_url      text        not null,
  fetched_at      timestamptz not null default now(),
  -- Row count as reported by the API (result.total), and as actually stored.
  -- A mismatch means a paging bug or a mid-fetch change at the source; both are
  -- worth seeing rather than silently averaging away.
  reported_total  integer,
  stored_rows     integer     not null default 0,
  -- Hash over the full ordered payload. Identical hash to the previous snapshot
  -- means nothing changed, so change detection can exit early.
  content_hash    text        not null,
  -- Anything the fetch wants to record: API envelope fields, paging notes,
  -- the exact query used. Kept loose on purpose.
  meta            jsonb       not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);

comment on table public.snapshots is
  'One row per fetch of one source resource. content_hash lets change detection skip unchanged fetches.';

create index if not exists snapshots_resource_fetched_idx
  on public.snapshots (resource_id, fetched_at desc);

-- Guard against accidentally storing the same fetch twice.
create unique index if not exists snapshots_resource_hash_key
  on public.snapshots (resource_id, content_hash, fetched_at);

-- ─────────────────────────────────────────────────────────────────────────────
-- raw_rows — every row exactly as received. NEVER UPDATED.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.raw_rows (
  id           bigint generated always as identity primary key,
  snapshot_id  bigint  not null references public.snapshots(id) on delete cascade,
  -- Position within the snapshot, so original ordering is reproducible.
  row_index    integer not null,
  -- The source's own row id when it has one (data.gov.il gives each row an _id).
  -- Not unique across snapshots: the same _id reappears in every fetch.
  source_row_id text,
  -- The row verbatim, including the publisher's tilde encoding and any typos.
  -- Normalization belongs in the application layer, never here.
  payload      jsonb   not null,
  -- Hash of payload, used to diff this row against the same row in the
  -- previous snapshot without comparing whole JSON documents.
  row_hash     text    not null,
  created_at   timestamptz not null default now()
);

comment on table public.raw_rows is
  'Immutable. The row exactly as the source published it — tildes, typos and all. Everything else is derived from this.';
comment on column public.raw_rows.payload is
  'Verbatim source row. Do not normalize, do not correct, do not overwrite.';

create index if not exists raw_rows_snapshot_idx on public.raw_rows (snapshot_id);
create index if not exists raw_rows_hash_idx     on public.raw_rows (row_hash);
create index if not exists raw_rows_source_id_idx on public.raw_rows (source_row_id);
-- Lets us query inside the payload without extracting columns first.
create index if not exists raw_rows_payload_gin  on public.raw_rows using gin (payload);

create unique index if not exists raw_rows_snapshot_index_key
  on public.raw_rows (snapshot_id, row_index);

-- Enforce immutability at the database level, not by convention. An UPDATE or
-- DELETE against raw_rows is always a bug: history is append-only, and a
-- snapshot is removed only by deleting the snapshot itself (cascade).
create or replace function public.raw_rows_is_append_only()
returns trigger
language plpgsql
as $$
begin
  raise exception
    'raw_rows is append-only: % is not permitted. Insert a new snapshot instead.',
    tg_op;
end;
$$;

drop trigger if exists raw_rows_no_update on public.raw_rows;
create trigger raw_rows_no_update
  before update on public.raw_rows
  for each row execute function public.raw_rows_is_append_only();

-- ─────────────────────────────────────────────────────────────────────────────
-- changes — what moved between two snapshots. The reason this schema exists.
-- ─────────────────────────────────────────────────────────────────────────────
create type public.change_type as enum ('new', 'modified', 'vanished');

create table if not exists public.changes (
  id                 bigint generated always as identity primary key,
  resource_id        text        not null,
  -- The two snapshots being compared. from_snapshot is null for the first ever
  -- snapshot of a resource (everything is 'new' with nothing to compare to).
  from_snapshot_id   bigint      references public.snapshots(id) on delete cascade,
  to_snapshot_id     bigint  not null references public.snapshots(id) on delete cascade,
  change_type        public.change_type not null,
  source_row_id      text,
  -- Both sides kept in full. 'vanished' has payload_after null; 'new' has
  -- payload_before null. For 'modified', changed_fields names what differed so
  -- the UI can show a field-level diff without re-deriving it.
  payload_before     jsonb,
  payload_after      jsonb,
  row_hash_before    text,
  row_hash_after     text,
  changed_fields     text[],
  detected_at        timestamptz not null default now()
);

comment on table public.changes is
  'Field-level diff between consecutive snapshots. The only record that a figure was revised or a row withdrawn — the source keeps no such history.';

create index if not exists changes_resource_detected_idx
  on public.changes (resource_id, detected_at desc);
create index if not exists changes_type_idx      on public.changes (change_type);
create index if not exists changes_source_row_idx on public.changes (source_row_id);
create index if not exists changes_to_snapshot_idx on public.changes (to_snapshot_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- judgements — "are these two the same entity?" as a recorded decision
-- ─────────────────────────────────────────────────────────────────────────────
-- Model adapted from nomenklatura (OpenSanctions, MIT). Two properties matter:
--   1. NEGATIVE WINS. If anyone has ever judged two things as NOT the same,
--      that beats any positive. Anti-fabrication default.
--   2. Canonical entities are DERIVED from this table, never stored as a
--      destructive merge — so every merge is reversible and explainable.
create type public.judgement_value as enum
  ('positive', 'negative', 'unsure', 'no_judgement');

create table if not exists public.judgements (
  id            bigint generated always as identity primary key,
  -- Free-text identifiers of the two things being compared (raw donor names,
  -- canonical ids, org numbers). Ordered canonically on insert (see constraint)
  -- so that (a,b) and (b,a) cannot both exist.
  entity_a      text not null,
  entity_b      text not null,
  judgement     public.judgement_value not null,
  -- Who decided: 'rule:<ruleId>' for automated proposals, 'human:<name>' for a
  -- reviewed decision, 'llm:<model>' for a machine proposal awaiting review.
  -- A judgement is publishable only when a human has confirmed it.
  decided_by    text not null,
  decided_at    timestamptz not null default now(),
  -- The specific rule or evidence behind the decision, so the public can see
  -- WHY two names were merged, not just that they were.
  rule_id       text,
  evidence      jsonb not null default '{}'::jsonb,
  note          text,
  constraint judgements_ordered_pair check (entity_a < entity_b)
);

comment on table public.judgements is
  'Recorded entity-matching decisions. Canonical groupings are derived from these, never stored as a destructive merge. Negative judgements override positive ones.';
comment on column public.judgements.decided_by is
  'rule:<id> | llm:<model> | human:<name>. Only human-confirmed judgements should drive published figures.';

create unique index if not exists judgements_pair_key
  on public.judgements (entity_a, entity_b);
create index if not exists judgements_entity_a_idx on public.judgements (entity_a);
create index if not exists judgements_entity_b_idx on public.judgements (entity_b);
create index if not exists judgements_value_idx    on public.judgements (judgement);

-- ─────────────────────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────────────────────
-- Everything here is public-record data with no PII, and the project's whole
-- premise is that anyone can audit it — so reads are open to anon. Writes are
-- restricted to the service role (the snapshot job), never the browser.
alter table public.snapshots  enable row level security;
alter table public.raw_rows   enable row level security;
alter table public.changes    enable row level security;
alter table public.judgements enable row level security;

create policy snapshots_public_read  on public.snapshots  for select to anon, authenticated using (true);
create policy raw_rows_public_read   on public.raw_rows   for select to anon, authenticated using (true);
create policy changes_public_read    on public.changes    for select to anon, authenticated using (true);
create policy judgements_public_read on public.judgements for select to anon, authenticated using (true);

-- No INSERT/UPDATE/DELETE policies are defined for anon or authenticated on
-- purpose. The service role bypasses RLS and is the only writer.
