-- Sign in on a TV by phone (tv-signin edge function). One row for each code a TV is showing, for ten
-- minutes at most. Row level security is on with no policies: only the function (service role) gets in.
create table if not exists public.tv_signins (
  code text primary key,
  secret_hash text not null unique,
  device text not null,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table public.tv_signins enable row level security;
revoke all on public.tv_signins from anon, authenticated;
grant select, insert, update, delete on public.tv_signins to service_role;
