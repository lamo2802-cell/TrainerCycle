import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Uploads a TCX file (built client-side, same as the manual export) to the signed-in
// user's Strava account, refreshing their access token first if it's expired.
// Rides are set to sport type VirtualRide so their distance isn't counted as outdoor riding.
// Strava's trainer flag is its "Indoor" tag, and that hides the map. So Live Ride rides, which have no
// route, carry it, and TrainerCycle World rides, which do, go up without it.

const CLIENT_ID = Deno.env.get("STRAVA_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("STRAVA_CLIENT_SECRET") ?? "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Waits for Strava to turn the upload into an activity, then marks it as a virtual ride.
// Best effort: the ride is on Strava either way, so failures are only logged.
async function markVirtual(token: string, uploadId: number, trainer: boolean) {
  const auth = { Authorization: `Bearer ${token}` };
  let activityId: number | null = null;
  for (let i = 0; i < 8 && !activityId; i++) {
    await sleep(1500);
    const r = await fetch(`https://www.strava.com/api/v3/uploads/${uploadId}`, { headers: auth });
    if (!r.ok) { console.error("strava-upload: upload status failed:", r.status); return null; }
    const u = await r.json();
    if (u.error) { console.error("strava-upload: upload processing error:", u.error); return null; }
    activityId = u.activity_id || null;
  }
  if (!activityId) { console.error("strava-upload: activity not ready, not marked virtual, upload", uploadId); return null; }
  const put = await fetch(`https://www.strava.com/api/v3/activities/${activityId}`, {
    method: "PUT",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ sport_type: "VirtualRide", trainer }),
  });
  if (!put.ok) console.error("strava-upload: couldn't set VirtualRide:", put.status, await put.text());
  return { activityId, virtual: put.ok };
}

async function refreshTokenIfNeeded(supabaseAdmin: any, userId: string, conn: any) {
  const now = Math.floor(Date.now() / 1000);
  if (conn.expires_at > now + 60) return conn; // still valid

  const resp = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: conn.refresh_token,
    }),
  });
  if (!resp.ok) {
    console.error("strava-upload: token refresh failed:", resp.status, await resp.text());
    throw new Error("Failed to refresh Strava token");
  }
  const data = await resp.json();

  await supabaseAdmin.from("strava_connections").update({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at,
  }).eq("user_id", userId);

  return { ...conn, access_token: data.access_token, expires_at: data.expires_at };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader ?? "" } } }
    );
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: conn, error: connError } = await supabaseAdmin
      .from("strava_connections").select("*").eq("user_id", user.id).maybeSingle();
    if (connError || !conn) {
      return new Response(JSON.stringify({ error: "Strava not connected" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const freshConn = await refreshTokenIfNeeded(supabaseAdmin, user.id, conn);

    const { tcx, name, virtual } = await req.json();
    if (!tcx) {
      return new Response(JSON.stringify({ error: "Missing tcx content" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const hasRoute = String(tcx).includes("<Position>");
    const form = new FormData();
    form.append("file", new Blob([tcx], { type: "application/xml" }), "ride.tcx");
    form.append("data_type", "tcx");
    form.append("name", name || "TrainerCycle Ride");
    if (virtual !== false) {
      if (!hasRoute) form.append("trainer", "1");
      form.append("sport_type", "VirtualRide");
    }

    const uploadResp = await fetch("https://www.strava.com/api/v3/uploads", {
      method: "POST",
      headers: { Authorization: `Bearer ${freshConn.access_token}` },
      body: form,
    });
    const uploadData = await uploadResp.json();

    if (!uploadResp.ok) {
      console.error("strava-upload: Strava rejected upload:", uploadResp.status, JSON.stringify(uploadData), "athlete:", conn.strava_athlete_id);
      return new Response(JSON.stringify({ error: uploadData, strava_status: uploadResp.status }), {
        status: uploadResp.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let marked: { activityId: number; virtual: boolean } | null = null;
    try {
      if (virtual !== false && uploadData.id) marked = await markVirtual(freshConn.access_token, uploadData.id, !hasRoute);
    } catch (e) { console.error("strava-upload: markVirtual threw:", e); }

    return new Response(JSON.stringify({ success: true, upload: uploadData, activity_id: marked?.activityId ?? null, virtual: !!marked?.virtual }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("strava-upload error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
