-- Table-level privileges for the snapshot archive.
--
-- The project was created with "Automatically expose new tables" disabled, which
-- is the setting we want: new tables get no privileges until granted here, on
-- purpose. RLS policies alone are not enough — Postgres checks the GRANT first,
-- so without this the snapshot job fails with 42501 even though it uses the
-- service role.

-- The snapshot job writes; nothing else does.
grant select, insert on public.snapshots  to service_role;
grant select, insert on public.raw_rows   to service_role;
grant select, insert on public.changes    to service_role;
grant select, insert, update, delete on public.judgements to service_role;

grant usage, select on all sequences in schema public to service_role;

-- Public read. The RLS policies from 0001 still apply on top of this; the grant
-- only makes the tables visible to the role at all.
grant select on public.snapshots  to anon, authenticated;
grant select on public.raw_rows   to anon, authenticated;
grant select on public.changes    to anon, authenticated;
grant select on public.judgements to anon, authenticated;

-- Deliberately NOT granted: insert/update/delete to anon or authenticated, and
-- update/delete on snapshots, raw_rows and changes to anyone. The archive is
-- append-only — see the raw_rows trigger in 0001.
