-- One private scheduler for Fieldnote. Apply once after schema.sql.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;
create schema if not exists fieldnote;
revoke all on schema fieldnote from public, anon, authenticated;

-- No grants to the Data API. Only the Edge Function reads these tables.
create table if not exists fieldnote.channels (
  user_id uuid not null references auth.users(id) on delete cascade,
  target text not null,
  subscription jsonb,
  primary key (user_id, target),
  check ((target = 'email' and subscription is null) or
         (target <> 'email' and subscription is not null))
);
create unique index if not exists single_device on fieldnote.channels(target) where target <> 'email';

-- Keep only a short-lived delivery receipt, never a second event or message body.
create table if not exists fieldnote.receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  fingerprint text not null,
  claimed_at timestamptz not null default now(),
  attempts smallint not null default 1,
  finished boolean not null default false,
  primary key(user_id, fingerprint)
);
create index if not exists receipt_age on fieldnote.receipts(claimed_at);
revoke all on all tables in schema fieldnote from public, anon, authenticated;
alter table fieldnote.channels enable row level security;
alter table fieldnote.receipts enable row level security;

-- A job-specific random credential, separate from Supabase's service key.
do $$
begin
  if not exists (select from vault.secrets where name='fieldnote_dispatch') then
    perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'fieldnote_dispatch');
  end if;
end $$;

create or replace function fieldnote.tick() returns bigint
language plpgsql set search_path = '' as $$
begin
  delete from fieldnote.receipts where claimed_at < now() - interval '3 days';
  if not exists (select from fieldnote.channels) then return null; end if;
  return net.http_post(
    url := 'https://ayfawfuxvlnirezdbcec.supabase.co/functions/v1/fieldnote-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-fieldnote-job',
      (select decrypted_secret from vault.decrypted_secrets where name='fieldnote_dispatch')),
    body := '{"action":"dispatch"}'::jsonb, timeout_milliseconds := 55000
  );
end $$;
revoke all on function fieldnote.tick() from public, anon, authenticated;
select cron.schedule('fieldnote-reminders','*/5 * * * *','select fieldnote.tick()');
commit;
