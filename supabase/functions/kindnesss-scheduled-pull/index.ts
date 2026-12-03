// Twice-daily Kindnesss pull, called only by pg_cron with the locked schedule token.
// 1) asks the Kindnesss outbox to deliver pending enquiries (signed, to kindnesss-enquiry-receiver)
// 2) reads the aggregate summary feed and stores a snapshot. No sending, no CRM or campaign changes.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import {
  KINDNESS_HABITS_BUSINESS_ID,
  KINDNESS_HABITS_FEED_URL,
  parseKindnessHabitsSummary,
} from "../_shared/kindnessHabitsFeed.ts";

const OUTBOX_URL = "https://joinkindnesss.com/api/public/liftor-outbox";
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

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const given = req.headers.get("x-liftor-sync-token") ?? "";
  const { data: sched } = await admin.from("kindnesss_pull_schedule").select("token, enabled").eq("id", 1).maybeSingle();
  if (!sched?.enabled || !given || !safeEqual(given, sched.token)) return json({ ok: false, reason: "unauthorized" }, 401);

  let outboxStatus: number | null = null;
  const workerToken = (Deno.env.get("LIFTOR_WORKER_TOKEN") ?? "").trim();
  if (workerToken) {
    try {
      const r = await fetch(OUTBOX_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${workerToken}` },
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      outboxStatus = r.status;
      await r.body?.cancel();
    } catch {
      outboxStatus = 0;
    }
  }

  let status: "ok" | "failed" = "failed";
  let errorCode: string | null = null;
  let summary: unknown = null;
  const feedKey = (Deno.env.get("LIFTOR_FEED_KEY") ?? "").trim();
  if (!feedKey) errorCode = "feed_key_not_configured";
  else {
    try {
      const r = await fetch(KINDNESS_HABITS_FEED_URL, {
        headers: { "x-liftor-feed-key": feedKey, Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      const text = await r.text();
      if (!r.ok) errorCode = r.status === 401 || r.status === 403 ? "feed_key_rejected" : "feed_unavailable";
      else if (text.length > 65536) errorCode = "invalid_feed_response";
      else {
        const parsed = parseKindnessHabitsSummary(JSON.parse(text));
        if (parsed.ok) { status = "ok"; summary = parsed.summary; } else errorCode = "invalid_feed_response";
      }
    } catch {
      errorCode = errorCode ?? "feed_unavailable";
    }
  }

  await admin.from("kindnesss_summary_snapshots").insert({
    business_id: KINDNESS_HABITS_BUSINESS_ID, summary, status, error_code: errorCode, outbox_status: outboxStatus,
  });
  return json({ ok: true, outbox_status: outboxStatus, feed_status: status, error: errorCode });
});
