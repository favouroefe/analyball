-- Analyball migration 4: a 'stopped' status for sync runs.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Never edit a migration after it has run; write a new one instead.
--
-- 'stopped' = halted on purpose before finishing (to keep a quota reserve, or a page limit).
-- 'failed'  = something went wrong. Both can be resumed from last_page_done.

begin;

alter table public.sync_runs
  drop constraint sync_runs_status_check,
  add constraint sync_runs_status_check check (status in ('running', 'succeeded', 'stopped', 'failed'));

commit;
