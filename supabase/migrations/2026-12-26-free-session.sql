-- One free session before the trial: a rider who has never subscribed can save their first
-- TrainerCycle ride or strength session. The client asks has_free_session() too (auth.js), and
-- treats an error as "no", so the site works the same as before until this is applied.
create or replace function public.has_free_session() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
    and not exists (select 1 from public.subscriptions s where s.user_id = (select auth.uid()) and s.status <> 'none')
    and not exists (select 1 from public.completed_rides r where r.user_id = (select auth.uid()) and r.source = 'trainercycle');
$$;
revoke all on function public.has_free_session() from public, anon;
grant execute on function public.has_free_session() to authenticated;

create policy "insert first completed_ride free" on public.completed_rides for insert to authenticated with check (
  (select auth.uid()) = user_id and source = 'trainercycle' and sport in ('ride', 'strength') and public.has_free_session()
);

-- The sets of that session, for riders who have never subscribed.
create policy "insert free session strength_sets" on public.strength_sets for insert to authenticated with check (
  (select auth.uid()) = user_id
  and not exists (select 1 from public.subscriptions s where s.user_id = (select auth.uid()) and s.status <> 'none')
  and exists (select 1 from public.completed_rides r where r.id = session_id and r.user_id = (select auth.uid()) and r.sport = 'strength')
);
