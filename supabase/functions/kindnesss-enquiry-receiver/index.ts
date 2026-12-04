import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { handleKindnesssUnifiedEnquiry } from "../_shared/kindnesssUnifiedReceiver.ts";
import { KINDNESSS_BUSINESS_ID } from "../_shared/kindnesssEnquiryHandoff.ts";
import { createUnifiedInboundStore } from "../_shared/unifiedInboundStore.ts";

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, reason: "method_not_allowed" }, 405);

  // Both gates are deliberately opt-in. Missing schema/secrets fail closed with no send.
  const enabledFlag = Deno.env.get("KINDNESSS_HANDOFF_RECEIVER_ENABLED");
  // Kindnesss-only switch so turning this on never activates Smartlead fan-in.
  const fanInEnabledFlag = enabledFlag;
  if (enabledFlag !== "true" || fanInEnabledFlag !== "true") {
    return json({ ok: false, reason: "receiver_disabled" }, 503);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json({ ok: false, reason: "receiver_unavailable" }, 503);

  const rawBody = await req.text();
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const result = await handleKindnesssUnifiedEnquiry(rawBody, {
    source: req.headers.get("x-liftor-source"),
    timestamp: req.headers.get("x-liftor-timestamp"),
    signature: req.headers.get("x-liftor-signature"),
  }, {
    enabledFlag,
    fanInEnabledFlag,
    secret: Deno.env.get("LIFTOR_WEBHOOK_SECRET"),
    store: createUnifiedInboundStore(admin),
  });
  if (result.status >= 200 && result.status < 300) {
    // Signature and schema already verified above; store the enquirer's details founder-only.
    try {
      const e = JSON.parse(rawBody);
      const { error } = await admin.from("kindnesss_commercial_enquiries").upsert({
        business_id: KINDNESSS_BUSINESS_ID,
        enquiry_id: e.enquiry_id,
        event_id: e.event_id,
        contact_name: e.contact_name ?? null,
        contact_email: String(e.contact_email).trim().toLowerCase(),
        organisation_name: e.organisation_name ?? null,
        role_title: e.role_title ?? null,
        country: e.country ?? null,
        enquiry_type: e.enquiry_type ?? null,
        // Already screened by the handoff core for child/private content.
        message: typeof e.message === "string" ? e.message.slice(0, 8000) : null,
        consent_contact: e.consent_contact === true,
        occurred_at: e.occurred_at,
      }, { onConflict: "event_id", ignoreDuplicates: true });
      // Fail visibly so Kindnesss retries; the receipt claim keeps it idempotent.
      if (error) return json({ ok: false, reason: "enquiry_store_failed" }, 503);
    } catch {
      return json({ ok: false, reason: "enquiry_store_failed" }, 503);
    }
  }
  return json(result.body, result.status);
});
