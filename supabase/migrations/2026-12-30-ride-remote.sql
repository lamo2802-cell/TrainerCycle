-- Phone remote (ride-remote.js): a ride and the phone that steers it talk over the private Realtime channel
-- ride:<user id>. Only that rider may listen to it or send on it. Broadcast only, so nothing is stored.
create policy "ride remote: listen to your own rides" on realtime.messages for select to authenticated using (
  realtime.messages.extension = 'broadcast' and (select realtime.topic()) = 'ride:' || (select auth.uid())::text
);
create policy "ride remote: send to your own rides" on realtime.messages for insert to authenticated with check (
  realtime.messages.extension = 'broadcast' and (select realtime.topic()) = 'ride:' || (select auth.uid())::text
);
