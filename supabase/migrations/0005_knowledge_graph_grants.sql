-- Table-level privileges for the knowledge-graph tables from 0001_init.
--
-- 0001_init enables RLS and adds a "public read" policy, but never GRANTs
-- anything. RLS and GRANT are separate checks and Postgres applies the GRANT
-- first, so without this every access fails with "permission denied for table
-- entities" — including the service role, which bypasses RLS but not GRANT.
-- That is why the donations ETL could build 654 entities in memory and then
-- fail on the first write.
--
-- Same fix as 0004 applied to the snapshot-archive tables; the two sets of
-- tables were added by different migrations and only 0004 carried its grants.

-- The ETL writes; nothing else does. It also deletes on re-run, so the graph
-- can be rebuilt from source rather than accumulating stale edges.
grant select, insert, update, delete on public.data_sources    to service_role;
grant select, insert, update, delete on public.entities        to service_role;
grant select, insert, update, delete on public.entity_aliases  to service_role;
grant select, insert, update, delete on public.entity_links    to service_role;
grant select, insert, update, delete on public.source_snapshots to service_role;

grant usage, select on all sequences in schema public to service_role;

-- Public read, matching the "public read" RLS policy 0001_init already created.
-- The policy decides which rows; this decides whether the role can see the
-- table at all. Both are required.
grant select on public.data_sources     to anon, authenticated;
grant select on public.entities         to anon, authenticated;
grant select on public.entity_aliases   to anon, authenticated;
grant select on public.entity_links     to anon, authenticated;
grant select on public.source_snapshots to anon, authenticated;

-- Deliberately NOT granted: any write to anon or authenticated. The browser
-- reads; only the ETL running under the service role writes.
