// Twice-daily Kindnesss pull, also callable by an authenticated founder for recovery.
// 1) asks the Kindnesss outbox to deliver pending enquiries (signed, to kindnesss-enquiry-receiver)
// 2) reads the aggregate summary feed and stores a snapshot. No sending, no CRM or campaign changes.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { KINDNESS_HABITS_BUSINESS_ID } from "../_shared/kindnessHabitsFeed.ts";
import { authorizeFounderOrAdmin } from "../_shared/callerAuth.ts";
import { pullKindnesssOutbox, readKindnesssFeed } from "../_shared/kindnesssPull.ts";
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, reason: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ ok: false, reason: "service_unavailable" }, 503);
  const given = req.headers.get("x-liftor-sync-token") ?? "";
  if (!given) {
    const auth = await authorizeFounderOrAdmin(req, corsHeaders);
    if ("error" in auth) return auth.error;
  }
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  if (given) {
    const { data: sched, error } = await admin.from("kindnesss_pull_schedule").select("token, enabled").eq("id", 1).maybeSingle();
    if (error) return json({ ok: false, reason: "schedule_unavailable" }, 503);
    if (!sched?.enabled || !safeEqual(given, sched.token)) return json({ ok: false, reason: "unauthorized" }, 401);
  }
  const outbox = await pullKindnesssOutbox((Deno.env.get("LIFTOR_WORKER_TOKEN") ?? "").trim());
  const feed = await readKindnesssFeed((Deno.env.get("LIFTOR_FEED_KEY") ?? "").trim());
  const errorCode = outbox.error ?? feed.error;
  const { error } = await admin.from("kindnesss_summary_snapshots").insert({
    business_id: KINDNESS_HABITS_BUSINESS_ID, summary: feed.summary,
    status: errorCode ? "failed" : "ok", error_code: errorCode, outbox_status: outbox.status,
  });
  if (error) return json({ ok: false, error: "snapshot_store_failed" }, 503);
  return json({ ok: !errorCode, outbox_status: outbox.status, feed_status: feed.error ? "failed" : "ok", error: errorCode }, errorCode ? 502 : 200);
});
