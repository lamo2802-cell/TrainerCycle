import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Connects a rider's Strava. Two steps, so a link made by someone else can't tie a Strava account to the
// wrong rider:
//   GET   Strava sends the browser here. Nothing is saved: the one-time code goes straight on to the
//         Settings page, always on our own site, after the # so it isn't sent to any server on the way.
//   POST  { code, scope } from the Settings page, once it has checked that this browser asked for the
//         connection. The rider is whoever is signed in, never anything in the link.
// Deployed without JWT checking, because Strava's redirect carries none; POST checks the rider's token below.

const CLIENT_ID = Deno.env.get("STRAVA_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("STRAVA_CLIENT_SECRET") ?? "";
const SETTINGS = "https://trainercycle.com/settings.html";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  if (req.method === "GET") {
    const from = new URL(req.url).searchParams, on = new URLSearchParams();
    on.set("strava", from.get("error") ? "denied" : from.get("code") ? "finish" : "error");
    for (const k of ["code", "state", "scope"]) if (from.get(k)) on.set(k, from.get(k)!);
    return new Response(null, { status: 302, headers: { Location: `${SETTINGS}#${on}`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  if (req.method !== "POST") return reply({ error: "method" }, 405);

  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
    const { data: me } = await admin.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
    if (!me?.user) return reply({ error: "signed_out" }, 401);

    const body = await req.json().catch(() => null);
    const code = body?.code, scope = typeof body?.scope === "string" ? body.scope.slice(0, 200) : null;
    if (typeof code !== "string" || !code || code.length > 200) return reply({ error: "bad_request" }, 400);
    // Strava lets people untick "upload activities" on the consent screen. Without activity:write
    // every upload fails with 403, so don't store a connection that can't work.
    if (scope !== null && !scope.split(",").includes("activity:write")) return reply({ error: "noscope" }, 400);

    const resp = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, code, grant_type: "authorization_code" }),
    });
    if (!resp.ok) { console.error("Strava token exchange failed:", resp.status); return reply({ error: "strava" }, 502); }
    const got = await resp.json();

    const { error } = await admin.from("strava_connections").upsert({
      user_id: me.user.id,
      strava_athlete_id: got.athlete?.id ?? null,
      athlete_firstname: got.athlete?.firstname ?? null,
      athlete_lastname: got.athlete?.lastname ?? null,
      access_token: got.access_token,
      refresh_token: got.refresh_token,
      expires_at: got.expires_at,
      scope, // what the rider allowed: activity:read_all is needed to import runs (strava-import)
      connected_at: new Date().toISOString(),
    });
    if (error) { console.error("strava-oauth-callback: save failed:", error.message); return reply({ error: "server" }, 500); }
    return reply({ connected: true });
  } catch (err) {
    console.error("strava-oauth-callback error:", err);
    return reply({ error: "server" }, 500);
  }
});
