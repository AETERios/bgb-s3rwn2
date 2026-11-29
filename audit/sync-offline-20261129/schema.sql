-- Applied to the existing AETERios project, 2026-11-29.
-- Browser clients use the publishable key; access requires the user's JWT.
create table public.shiguang_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload text not null check (octet_length(payload) <= 24000000),
  revision bigint not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now()
);
alter table public.shiguang_progress enable row level security;
revoke all on public.shiguang_progress from public, anon;
grant select, insert, update on public.shiguang_progress to authenticated;
create policy shiguang_own_read on public.shiguang_progress for select
  to authenticated using ((select auth.uid()) = user_id);
create policy shiguang_own_insert on public.shiguang_progress for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy shiguang_own_update on public.shiguang_progress for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
