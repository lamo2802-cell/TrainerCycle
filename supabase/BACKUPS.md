# Backups

The `backup` function saves every rider's data each night at 02:40 UTC to the private storage bucket
`backups`, as `YYYY-MM-DD.json.gz`. It keeps 30 nights, then the first of each month for a year. The newest
one can be downloaded from `admin.html` by the people in `app_admins`. They live in the same Supabase
project as the data, so download one now and then and keep it somewhere else.

Inside: `taken_at`, `counts`, `accounts` (id, email, created) and `tables` (the rows of each table).
Left out: Strava, notification and calendar-feed keys, passwords, and the function secrets.

## Putting rows back

In the order `workouts, strength_workouts, training_plans, settings, subscriptions, completed_rides,
strength_sets`, with the table's array from the file as `$1`:

    insert into public.completed_rides
    select * from jsonb_populate_recordset(null::public.completed_rides, $1::jsonb)
    on conflict do nothing;

That only adds what's missing. `strength_sets.id` is generated, so its insert needs `overriding system value`
before `select`. In a brand-new project the accounts have to exist first, with the same ids (the auth admin
API's create user takes an `id`), and riders then set a new password or use Google.
