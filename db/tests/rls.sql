-- Checks that Row-Level Security keeps users apart. Everything is rolled back.
-- Run: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/tests/rls.sql
\set ON_ERROR_STOP on
\o /dev/null

begin;

insert into neon_auth."user" (id, name, email, "emailVerified") values
  ('00000000-0000-4000-8000-00000000000a', 'A', 'rls-a@example.invalid', true),
  ('00000000-0000-4000-8000-00000000000b', 'B', 'rls-b@example.invalid', true);

-- As user A, the way the Data API runs a request.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a"}', true);
insert into public.records (kind, id, data) values ('card', 'a1', '{"title":"secret"}');

-- As user B.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b"}', true);
-- The same kind and id as A's row must not collide.
insert into public.records (kind, id, data) values ('card', 'a1', '{"title":"mine"}');

do $$
declare
  n int;
  user_a constant uuid := '00000000-0000-4000-8000-00000000000a';
begin
  assert (select count(*) from public.records) = 1, 'B sees rows other than their own';

  update public.records set data = '{}' where user_id = user_a;
  get diagnostics n = row_count;
  assert n = 0, 'B updated a row of A';

  delete from public.records where user_id = user_a;
  get diagnostics n = row_count;
  assert n = 0, 'B deleted a row of A';

  begin
    insert into public.records (user_id, kind, id, data) values (user_a, 'card', 'x', '{}');
    raise exception 'B inserted a row for A' using errcode = 'assert_failure';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.records set user_id = user_a, id = 'x';
    raise exception 'B gave a row to A' using errcode = 'assert_failure';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Signed in with no user id in the token.
select set_config('request.jwt.claims', '{}', true);
do $$
begin
  assert (select count(*) from public.records) = 0, 'a token without a user sees rows';
end $$;

-- Not signed in at all.
reset role;
set local role anonymous;
do $$
begin
  perform 1 from public.records;
  raise exception 'anonymous can read records' using errcode = 'assert_failure';
exception when insufficient_privilege then null;
end $$;

-- Deleting an account deletes its data, and only its data.
reset role;
delete from neon_auth."user" where id = '00000000-0000-4000-8000-00000000000a';
do $$
begin
  assert (
    select count(*) from public.records where user_id = '00000000-0000-4000-8000-00000000000a'
  ) = 0, 'data of a deleted account was kept';
  assert (
    select data ->> 'title' from public.records
    where user_id = '00000000-0000-4000-8000-00000000000b'
  ) = 'mine', 'data of another account changed';
end $$;

rollback;
\o
\echo 'RLS checks passed'
