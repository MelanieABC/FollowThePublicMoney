-- 0002 — Multi-relational forensic graph (Layer A)
-- Run once in the Supabase SQL editor, after 0001.

-- Allow government bodies and political parties as entity kinds.
alter table entities drop constraint if exists entities_kind_check;
alter table entities
  add constraint entities_kind_check
  check (kind in ('org','donor','person','gov','party'));

-- Classify every edge as a money flow or a control relationship.
alter table entity_links
  add column if not exists edge_class text not null default 'money'
  check (edge_class in ('money','control'));

-- Existing donation edges are money flows.
update entity_links set edge_class = 'money' where rel = 'donated_to';

create index if not exists entity_links_class_idx on entity_links (edge_class);
create index if not exists entity_links_rel_class_idx on entity_links (rel, edge_class);
