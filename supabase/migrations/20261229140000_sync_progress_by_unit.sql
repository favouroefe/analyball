-- Analyball migration 5: sync progress counts generic units (e.g. teams), plus notes.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Never edit a migration after it has run; write a new one instead.
--
-- Why: the free API plan only serves pages 1-3 of /players, so the players sync now
-- works team by team. Progress is "teams done", not "pages done", so the columns get
-- names that don't lie. Renaming keeps the existing values and the checks on them.

begin;

alter table public.sync_runs rename column last_page_done to progress_done;
alter table public.sync_runs rename column total_pages    to progress_total;
alter table public.sync_runs rename constraint sync_runs_pages_check to sync_runs_progress_check;

-- Warnings worth keeping, e.g. a team with more players than the plan lets us fetch.
-- Never contains secrets.
alter table public.sync_runs add column notes text;

commit;
