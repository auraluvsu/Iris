-- Synced app data. One row per card, list, Pomodoro count or setting.
-- Needs Neon Auth and the Data API to be enabled first (they create neon_auth."user",
-- auth.uid() and the authenticated role). See docs/neon.md.

begin;

create table public.records (
  -- Filled in from the caller's token, so the client never sends it.
  user_id uuid not null default auth.uid() references neon_auth."user" (id) on delete cascade,
  kind text not null check (kind in ('card', 'list', 'session', 'setting')),
  id text not null check (length(id) between 1 and 200),
  -- Anyone can sign up, so cap what one row can hold.
  data jsonb not null check (octet_length(data::text) <= 262144),
  primary key (user_id, kind, id)
);

-- Without a matching policy, RLS denies everything. `force` applies it to the table owner too.
alter table public.records enable row level security;
alter table public.records force row level security;

revoke all on public.records from public, anonymous, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.records to authenticated;

-- auth.uid() is null without a signed-in user, and null never equals a user_id.
create policy records_select_own on public.records
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy records_insert_own on public.records
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy records_update_own on public.records
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy records_delete_own on public.records
  for delete to authenticated
  using (user_id = (select auth.uid()));

commit;
