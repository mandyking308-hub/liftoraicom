// Holiday guard for Kindnesss campaign 4664652 (founder decision 4 Dec 2026):
// - stage "holiday" (daily cron token): pause on Christmas break / UK bank holidays;
//   resume next working day ONLY if this guard did the pausing (never restarts a manual pause).
// - stage "set_mailbox_limit" (same locked token): set each campaign mailbox to 25/day, read back.
// Never adds/removes leads, never changes sequence, schedule or senders.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { isSendingHoliday, shouldAttemptCampaignResume, ukDate } from "../_shared/ukSendingHolidays.ts";

const CID = "4664652";
const BASE = "https://server.smartlead.ai/api/v1";
const DAILY_LIMIT = 25;
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const safeEqual = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function sl(key: string, path: string, init?: RequestInit) {
  const sep = path.includes("?") ? "&" : "?";
  try {
    const r = await fetch(`${BASE}${path}${sep}api_key=${encodeURIComponent(key)}`, { ...init, headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(25000) });
    const t = await r.text(); let data: any; try { data = JSON.parse(t); } catch { data = t.slice(0, 200); }
    return { ok: r.ok, status: r.status, data };
  } catch { return { ok: false, status: 0, data: "network_error" }; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, reason: "method_not_allowed" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const key = Deno.env.get("SMARTLEAD_API_KEY") ?? "";
  let body: any = {}; try { body = await req.json(); } catch { /* */ }
  const stage = body?.stage;
  if (stage !== "holiday" && stage !== "set_mailbox_limit") return json({ ok: false, reason: "invalid_stage" }, 400);

  const { data: g, error } = await db.from("smartlead_holiday_guard").select("*").eq("provider_campaign_id", CID).maybeSingle();
  if (error || !g) return json({ ok: false, reason: "guard_unavailable" }, 503);
  const given = req.headers.get("x-liftor-sync-token") ?? "";
  if (!g.enabled || !given || !safeEqual(given, g.token)) return json({ ok: false, reason: "unauthorized" }, 401);
  if (!key) return json({ ok: false, reason: "provider_key_missing" }, 503);

  if (stage === "set_mailbox_limit") {
    const acc = await sl(key, `/campaigns/${CID}/email-accounts`);
    if (!acc.ok || !Array.isArray(acc.data)) return json({ ok: false, reason: "accounts_read_failed", status: acc.status }, 502);
    let changed = 0, already = 0; const failed: string[] = [];
    const todo = acc.data.filter((a: any) => Number(a.message_per_day) !== DAILY_LIMIT);
    already = acc.data.length - todo.length;
    const batch = todo.slice(0, Math.min(40, Number(body?.max ?? 40)));
    for (let i = 0; i < batch.length; i += 8) {
      await Promise.all(batch.slice(i, i + 8).map(async (a: any) => {
        const r = await sl(key, `/email-accounts/${a.id}`, { method: "POST", body: JSON.stringify({ max_email_per_day: DAILY_LIMIT }) });
        if (r.ok) changed++; else { failed.push(String(a.from_email)); console.log("limit_update_failed", r.status, JSON.stringify(r.data).slice(0, 150)); }
      }));
    }
    console.log("limit_batch", { total: acc.data.length, already, changed, failed: failed.length });
    if (todo.length > batch.length) return json({ ok: failed.length === 0, total: acc.data.length, changed, already, failed, remaining: todo.length - batch.length - failed.length });
    const back = await sl(key, `/campaigns/${CID}/email-accounts`);
    const notAt25 = Array.isArray(back.data) ? back.data.filter((a: any) => Number(a.message_per_day) !== DAILY_LIMIT).map((a: any) => a.from_email) : null;
    return json({ ok: failed.length === 0 && notAt25?.length === 0, total: acc.data.length, changed, already, failed, not_at_limit_after_readback: notAt25 });
  }

  const today = ukDate(new Date());
  const h = isSendingHoliday(today);
  const scheduledResumeOn = g.scheduled_resume_on ? String(g.scheduled_resume_on).slice(0, 10) : null;
  const camp = await sl(key, `/campaigns/${CID}`);
  const status = String(camp.data?.status ?? "");
  const resume = shouldAttemptCampaignResume({
    day: today,
    providerStatus: status,
    pausedByGuard: Boolean(g.paused_by_guard),
    scheduledResumeOn,
  });
  let action = "none", result: any = null;
  if (!camp.ok) action = "status_read_failed";
  else if (h.holiday && status === "ACTIVE") {
    const r = await sl(key, `/campaigns/${CID}/status`, { method: "POST", body: JSON.stringify({ status: "PAUSED" }) });
    action = r.ok ? "paused" : "pause_failed"; result = r.status;
    if (r.ok) await db.from("smartlead_holiday_guard").update({ paused_by_guard: true, paused_at: new Date().toISOString() }).eq("provider_campaign_id", CID);
  } else if (resume) {
    const r = await sl(key, `/campaigns/${CID}/status`, { method: "POST", body: JSON.stringify({ status: "START" }) });
    action = r.ok ? "resumed" : "resume_failed"; result = r.status;
    if (r.ok) await db.from("smartlead_holiday_guard").update({ paused_by_guard: false, scheduled_resume_on: null, resumed_at: new Date().toISOString() }).eq("provider_campaign_id", CID);
  } else if (!h.holiday && status !== "PAUSED" && (g.paused_by_guard || scheduledResumeOn)) {
    action = "cleared_flag_status_changed_elsewhere";
    await db.from("smartlead_holiday_guard").update({ paused_by_guard: false, scheduled_resume_on: null }).eq("provider_campaign_id", CID);
  } else if (status === "PAUSED" && scheduledResumeOn && today < scheduledResumeOn) {
    action = "scheduled_resume_pending";
  }
  const last = { day: today, holiday: h.holiday, reason: h.reason, provider_status: status, action, provider_http: result, scheduled_resume_on: scheduledResumeOn };
  await db.from("smartlead_holiday_guard").update({ last_checked_at: new Date().toISOString(), last_result: last }).eq("provider_campaign_id", CID);
  return json({ ok: !action.endsWith("failed"), ...last }, action.endsWith("failed") ? 502 : 200);
});
