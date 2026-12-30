-- The two quick sessions finished in about half the time in their name. Quick Core gains two moves and
-- Quick Full Body a third set of each, so they last about 10 and 12 minutes. Safe to re-run.
update public.strength_workouts set exercises = '[
  {"key": "plank", "name": "Plank", "sets": 2, "reps": 1, "restSeconds": 30, "notes": "Hold 30-40 seconds"},
  {"key": "situp", "name": "Sit-up", "sets": 2, "reps": 15, "restSeconds": 30, "notes": ""},
  {"key": "mountain_climber", "name": "Mountain Climber", "sets": 2, "reps": 20, "restSeconds": 30, "notes": "20 total, 10 each side"},
  {"key": "glute_bridge", "name": "Glute Bridge", "sets": 2, "reps": 15, "restSeconds": 30, "notes": "Squeeze glutes at the top"}
]'::jsonb where id = 'prebuilt-quick-core-10' and user_id is null;
update public.strength_workouts set exercises = '[
  {"key": "squat", "name": "Squat", "sets": 3, "reps": 12, "restSeconds": 30, "notes": "Bodyweight or holding dumbbells"},
  {"key": "pushup", "name": "Push-up", "sets": 3, "reps": 10, "restSeconds": 30, "notes": "Knees down if needed"},
  {"key": "glute_bridge", "name": "Glute Bridge", "sets": 3, "reps": 15, "restSeconds": 30, "notes": ""}
]'::jsonb where id = 'prebuilt-quick-fullbody-12' and user_id is null;
