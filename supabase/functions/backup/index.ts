import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// A nightly copy of every rider's data, kept in the private storage bucket "backups". pg_cron calls it
// (header x-cron-secret, see supabase/migrations/2027-01-01-security-fixes.sql). Restoring: supabase/BACKUPS.md.
//   POST + x-cron-secret                  take a backup, then drop old ones
//   POST { action:"list" }                admins (app_admins): what's there
//   POST { action:"download", name }      admins: a link that works for a minute
// The sign-in keys for Strava, phone notifications and calendar feeds are left out, so a backup that got
// loose couldn't be used to get into anything. Riders would connect those again.

const BUCKET = "backups";
const PAGE = 100;
const KEEP_DAYS = 30;     // every night for this long
const KEEP_MONTHS = 12;   // then the first of each month
const TABLES: { name: string; key: string; select?: string; filter?: string }[] = [
  { name: "completed_rides", key: "id" },
  { name: "strength_sets", key: "id" },
  { name: "settings", key: "id", filter: "key=not.in.(calendar_feed_token,tredict_token)" },
  { name: "workouts", key: "id" },
  { name: "strength_workouts", key: "id" },
  { name: "training_plans", key: "id" },
  { name: "subscriptions", key: "user_id" },
  { name: "strava_connections", key: "user_id", select: "user_id,strava_athlete_id,athlete_firstname,athlete_lastname,scope,connected_at" },
  { name: "allowed_emails", key: "email" },
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const URL_ = Deno.env.get("SUPABASE_URL") ?? "", KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

// One table as a JSON array, written out as it arrives. Rides hold second-by-second samples (33 MB of text
// in January 2027), so they're never all in memory (256 MB) or read into objects (2 seconds of processor time).
async function dump(t: typeof TABLES[number], put: (b: Uint8Array | string) => Promise<void>) {
  let rows = 0, total = Infinity;
  await put("[");
  while (rows < total) {
    const r = await fetch(`${URL_}/rest/v1/${t.name}?select=${t.select ?? "*"}&order=${t.key}&limit=${PAGE}&offset=${rows}${t.filter ? "&" + t.filter : ""}`,
      { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Prefer: "count=exact" } });
    if (!r.ok || !r.body) throw new Error(`${t.name}: ${r.status}`);
    const m = /^(?:\d+-(\d+)|\*)\/(\d+)$/.exec(r.headers.get("content-range") ?? "");
    if (!m) throw new Error(`${t.name}: no row count`);
    total = Number(m[2]);
    const upTo = m[1] === undefined ? rows : Number(m[1]) + 1;
    if (upTo <= rows) { await r.body.cancel(); break; }
    if (rows) await put(",");
    // The page without its own [ and ]: the first byte is skipped and the last one held back.
    let first = true, held: Uint8Array | null = null;
    for await (let b of r.body) {
      if (!b.length) continue;
      if (first) { if (b[0] !== 91) throw new Error(`${t.name}: not a list`); b = b.subarray(1); first = false; if (!b.length) continue; }
      if (held) await put(held);
      await put(b.subarray(0, -1));
      held = b.slice(-1);
    }
    if (!held || held[0] !== 93) throw new Error(`${t.name}: cut short`);
    rows = upTo;
  }
  if (rows !== total) throw new Error(`${t.name}: got ${rows} of ${total} rows`);
  await put("]");
  return rows;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  const admin = createClient(URL_, KEY, { auth: { persistSession: false } });
  const store = admin.storage.from(BUCKET);
  // deno-lint-ignore no-explicit-any
  const list = async () => {
    const { data, error } = await store.list("", { limit: 1000, sortBy: { column: "name", order: "desc" } });
    if (error) throw error;
    return (data ?? []).filter((f: any) => /^\d{4}-\d\d-\d\d\.json\.gz$/.test(f.name))
      .map((f: any) => ({ name: f.name as string, at: (f.updated_at ?? f.created_at) as string, size: Number(f.metadata?.size) || 0 }));
  };

  try {
    const given = req.headers.get("x-cron-secret");
    if (given !== null) {
      const { data: want } = await admin.rpc("reminder_secret", { secret_name: "reminders_cron_secret" });
      if (!want || given !== want) return reply({ error: "not_found" }, 404);

      const { data: people, error: peopleError } = await admin.rpc("backup_accounts");
      if (peopleError || !Array.isArray(people)) throw new Error("accounts: " + peopleError?.message);
      const counts: Record<string, number> = { accounts: people.length };
      const now = new Date(), name = now.toISOString().slice(0, 10) + ".json.gz";
      const zip = new CompressionStream("gzip"), out = zip.writable.getWriter(), enc = new TextEncoder();
      const packed = new Response(zip.readable).blob();
      packed.catch(() => {}); // a failure is thrown by the writing side below
      const put = async (b: Uint8Array | string) => { await out.write(typeof b === "string" ? enc.encode(b) : b); };
      try {
        await put(`{"taken_at":${JSON.stringify(now.toISOString())},"accounts":${JSON.stringify(people)},"tables":{`);
        for (const [i, t] of TABLES.entries()) {
          await put((i ? "," : "") + JSON.stringify(t.name) + ":");
          counts[t.name] = await dump(t, put);
        }
        await put(`},"counts":${JSON.stringify(counts)}}`);
        await out.close();
      } catch (err) { await out.abort(err).catch(() => {}); throw err; }
      const gz = await packed;
      const { error } = await store.upload(name, gz, { contentType: "application/gzip", upsert: true });
      if (error) throw error;

      // Only after the new one is safely stored.
      const day = (n: number) => new Date(now.getTime() - n * 86400000).toISOString().slice(0, 10);
      const drop = (await list()).map((f) => f.name).filter((n) => n.slice(0, 10) < day(KEEP_DAYS) && !(n.slice(8, 10) === "01" && n.slice(0, 10) >= day(KEEP_MONTHS * 31)));
      if (drop.length) await store.remove(drop);
      return reply({ name, size: gz.size, counts, dropped: drop.length });
    }

    const { data: me } = await admin.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
    if (!me?.user) return reply({ error: "signed_out" }, 401);
    const { data: ok } = await admin.from("app_admins").select("user_id").eq("user_id", me.user.id).maybeSingle();
    if (!ok) return reply({ error: "not_allowed" }, 403);
    const body = await req.json().catch(() => ({}));
    if (body?.action === "list") return reply({ backups: await list() });
    if (body?.action === "download" && /^\d{4}-\d\d-\d\d\.json\.gz$/.test(body.name ?? "")) {
      const { data, error } = await store.createSignedUrl(body.name, 60, { download: "trainercycle-" + body.name });
      if (error) throw error;
      return reply({ url: data.signedUrl });
    }
    return reply({ error: "bad_request" }, 400);
  } catch (err) {
    console.error("backup error:", err instanceof Error ? err.message : err);
    return reply({ error: "server" }, 500);
  }
});
