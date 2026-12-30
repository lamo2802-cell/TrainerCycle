import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Sign in on a TV by phone. Deployed without JWT checking, because the TV isn't signed in yet: "look" and
// "approve" check the rider's own token below.
//   start    TV     -> { code, secret }. The code goes in the QR code; the secret never leaves the TV.
//   look     phone  -> what is asking, so the rider can check it before saying yes
//   approve  phone  -> ties the code to the signed-in rider
//   poll     TV     -> once approved, a one-time token the TV swaps for a session of its own
// A code works once and for ten minutes (tv_signins.expires_at). Seeing the code isn't enough to get in:
// only the TV holding the secret can collect the sign-in.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
const MAX_OPEN = 500; // codes waiting at once, across everyone

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
function newCode() {
  let out = "";
  while (out.length < 8) {
    const b = crypto.getRandomValues(new Uint8Array(1))[0];
    if (b < 248) out += LETTERS[b % 31]; // 248 = 8 x 31, so every letter is equally likely
  }
  return out;
}
// Only ever one of these, so a made-up browser name can't put words on the rider's phone.
function deviceName(ua: string) {
  if (/AFT[A-Z0-9]/.test(ua)) return "a Fire TV";
  if (/Android TV|GoogleTV|SMART-TV|SmartTV|Tizen|Web0S|webOS|BRAVIA|HbbTV|CrKey/i.test(ua)) return "a TV";
  if (/Silk\//.test(ua)) return "an Amazon Silk browser";
  return "a web browser";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  let body: { action?: unknown; code?: unknown; secret?: unknown };
  try { body = await req.json() ?? {}; } catch (_) { return reply({ error: "bad_request" }, 400); }
  const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
  const now = new Date().toISOString();

  if (body.action === "start") {
    await admin.from("tv_signins").delete().lt("expires_at", now);
    const { count, error: countError } = await admin.from("tv_signins").select("code", { count: "exact", head: true });
    if (countError) return reply({ error: "server" }, 500);
    if ((count ?? 0) >= MAX_OPEN) return reply({ error: "busy" }, 429);
    const code = newCode(), secret = hex(crypto.getRandomValues(new Uint8Array(32)));
    const { error } = await admin.from("tv_signins").insert({ code, secret_hash: await sha256(secret), device: deviceName(req.headers.get("user-agent") ?? "") });
    if (error) return reply({ error: "server" }, 500);
    return reply({ code, secret, seconds: 600 });
  }

  if (body.action === "poll") {
    if (typeof body.secret !== "string" || !/^[0-9a-f]{64}$/.test(body.secret)) return reply({ error: "bad_request" }, 400);
    const hash = await sha256(body.secret);
    // Taking an approved row deletes it, so two polls at once can't both get a sign-in.
    const { data: won, error } = await admin.from("tv_signins").delete().eq("secret_hash", hash).gt("expires_at", now).not("user_id", "is", null).select("user_id").maybeSingle();
    if (error) return reply({ error: "server" }, 500);
    if (!won) {
      const { data: open, error: openError } = await admin.from("tv_signins").select("code").eq("secret_hash", hash).gt("expires_at", now).maybeSingle();
      if (openError) return reply({ error: "server" }, 500);
      return reply({ state: open ? "waiting" : "expired" });
    }
    const { data: who } = await admin.auth.admin.getUserById(won.user_id);
    if (!who?.user?.email) return reply({ state: "expired" });
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: who.user.email }); // sends no email
    if (linkError || !link?.properties?.hashed_token) return reply({ state: "expired" });
    return reply({ state: "approved", token_hash: link.properties.hashed_token });
  }

  if (body.action === "look" || body.action === "approve") {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data: me } = await admin.auth.getUser(token);
    if (!me?.user) return reply({ error: "signed_out" }, 401);
    const code = typeof body.code === "string" ? body.code : "";
    if (!/^[A-Z2-9]{8}$/.test(code)) return reply({ state: "expired" });
    const { data: row, error } = body.action === "look"
      ? await admin.from("tv_signins").select("device").eq("code", code).gt("expires_at", now).is("user_id", null).maybeSingle()
      : await admin.from("tv_signins").update({ user_id: me.user.id }).eq("code", code).gt("expires_at", now).is("user_id", null).select("device").maybeSingle();
    if (error) return reply({ error: "server" }, 500);
    return reply(row ? { state: body.action === "look" ? "waiting" : "approved", device: row.device } : { state: "expired" });
  }

  return reply({ error: "bad_request" }, 400);
});
