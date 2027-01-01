-- Who may download backups. Kept apart from subscriptions.status 'owner', which only means "no billing".
-- No policies: only the backup function (service role) reads it. Rows are added by hand, not in this file.
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;
grant select on public.app_admins to service_role;

-- The backups: a private bucket with no policies, so riders can't list or open anything in it.
insert into storage.buckets (id, name, public) values ('backups', 'backups', false) on conflict (id) do nothing;

-- Every night at 02:40 UTC (backup function).
select cron.schedule('backup', '40 2 * * *', $cron$
  select net.http_post(
    url := 'https://uqevjhysxzkivmjwggvu.supabase.co/functions/v1/backup',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 140000);
$cron$);

-- The admin page's functions already refuse anyone who isn't an owner; people who aren't signed in
-- have no reason to call them at all.
revoke execute on function public.get_admin_stats() from public, anon;
revoke execute on function public.get_admin_user_list(text) from public, anon;
grant execute on function public.get_admin_stats() to authenticated;
grant execute on function public.get_admin_user_list(text) to authenticated;
