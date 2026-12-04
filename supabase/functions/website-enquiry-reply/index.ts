/**
 * Website enquiry conversations: founder-only draft -> approve -> send from the
 * single reserved enquiry mailbox (website_enquiry_settings). AI drafts only on
 * request. Send is a separate explicit step, enforced by sending_enabled, never
 * retried, and only hard bounces block (confirmations to opt-outs are allowed).
 */
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import nodemailer from "npm:nodemailer@6.9.16";
import { authorizeFounderOrAdmin } from "../_shared/callerAuth.ts";
import { callAIGateway } from "../_shared/aiGateway.ts";

const headers = { ...corsHeaders, "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...headers, "Content-Type": "application/json" } });
const SEND_CONFIRM = "SEND THIS REPLY";
const OPEN = ["draft", "approved", "sending", "send_unknown"];

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("draft"), enquiry_id: z.string().uuid() }),
  z.object({ action: z.literal("write"), enquiry_id: z.string().uuid() }),
  z.object({ action: z.literal("save"), message_id: z.string().uuid(), subject: z.string().trim().min(1).max(300), body: z.string().trim().min(1).max(10000) }),
  z.object({ action: z.literal("approve"), message_id: z.string().uuid() }),
  z.object({ action: z.literal("reject"), message_id: z.string().uuid() }),
  z.object({ action: z.literal("send"), message_id: z.string().uuid(), confirm: z.literal(SEND_CONFIRM) }),
  z.object({ action: z.literal("mark_not_sent"), message_id: z.string().uuid() }),
  z.object({ action: z.literal("mark_sent"), message_id: z.string().uuid() }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const auth = await authorizeFounderOrAdmin(req, headers as any);
  if ("error" in auth) return auth.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request", details: parsed.error.flatten().fieldErrors }, 400);
  const p = parsed.data;
  const admin = auth.createAdminClient();
  const now = () => new Date().toISOString();

  try {
    const { data: settings, error: se } = await admin.from("website_enquiry_settings").select("reply_mailbox_email,sending_enabled").eq("id", 1).maybeSingle();
    if (se || !settings) return json({ error: "Enquiry mailbox settings could not be read." }, 503);
    const mailbox = String(settings.reply_mailbox_email).toLowerCase();

    const loadEnquiry = async (id: string) => {
      const { data, error } = await admin.from("kindnesss_commercial_enquiries")
        .select("id,business_id,contact_id,contact_name,contact_email,organisation_name,role_title,enquiry_type,message,occurred_at").eq("id", id).maybeSingle();
      if (error) throw new Error("enquiry_lookup_failed");
      return data;
    };
    const loadMsg = async (id: string) => {
      const { data, error } = await admin.from("website_enquiry_messages").select("*").eq("id", id).maybeSingle();
      if (error) throw new Error("message_lookup_failed");
      return data;
    };
    const subjectFor = (e: any, biz: string) => `Re: Your enquiry to ${biz}`;

    if (p.action === "draft" || p.action === "write") {
      const e = await loadEnquiry(p.enquiry_id);
      if (!e) return json({ error: "Enquiry not found." }, 404);
      const { data: open } = await admin.from("website_enquiry_messages").select("id").eq("enquiry_row_id", e.id).in("status", OPEN).limit(1);
      if (open?.length) return json({ ok: true, message_id: open[0].id, reused: true });
      const { data: biz } = await admin.from("businesses").select("name").eq("id", e.business_id).maybeSingle();
      const bizName = biz?.name ?? "Kindnesss";
      const { data: history } = await admin.from("website_enquiry_messages").select("direction,body,status").eq("enquiry_row_id", e.id).in("status", ["sent", "received"]).order("created_at");
      let body = "";
      if (p.action === "draft") {
        const thread = (history ?? []).map((m: any) => `${m.direction === "outbound" ? "Us" : "Them"}: ${m.body}`).join("\n\n");
        const ai = await callAIGateway({
          business_id: e.business_id, user_id: auth.user_id, action_type: "website_enquiry_draft", task_category: "drafting",
          request_type: "website_enquiry_draft", approval_required: true, risk_level: "low",
          model: "openai/gpt-6.1-terra",
          messages: [
            { role: "system", content: `You write warm, concise, professional email replies for ${bizName} to people who contacted it through its website. Answer what they asked using only facts in the enquiry; never invent prices, dates, links or promises. If unsure, offer a short call or ask a clarifying question. Plain text, no subject line, sign off as "The ${bizName} team". Never ask for children's or personal details.` },
            { role: "user", content: `Enquirer: ${e.contact_name ?? ""}${e.organisation_name ? `, ${e.organisation_name}` : ""}${e.role_title ? ` (${e.role_title})` : ""}\nEnquiry type: ${e.enquiry_type ?? "general"}\n${e.message ? `Their message:\n${e.message}` : "Their message text was not received. Thank them for getting in touch about this enquiry type, briefly say how we can help, and ask what they would like to discuss or offer a short call. Do not pretend to know what they wrote."}${thread ? `\n\nConversation so far:\n${thread}` : ""}\n\nWrite the reply.` },
          ],
        });
        if (ai.status !== "completed") return json({ error: ai.status === "rate_limited" ? "AI is busy, try again shortly." : ai.status === "payment_required" ? "AI credits have run out." : "AI could not prepare a draft." }, ai.http_status >= 400 ? ai.http_status : 502);
        body = String(ai.data?.choices?.[0]?.message?.content ?? "").trim();
        if (!body) return json({ error: "AI returned an empty draft." }, 502);
      }
      const { data: ins, error } = await admin.from("website_enquiry_messages").insert({
        enquiry_row_id: e.id, business_id: e.business_id, contact_id: e.contact_id, direction: "outbound", status: "draft",
        subject: subjectFor(e, bizName), body: body || `Hello ${e.contact_name?.split(" ")[0] ?? ""},\n\n\n\nThe ${bizName} team`,
        from_email: mailbox, to_email: e.contact_email, ai_generated: p.action === "draft", created_by: auth.user_id,
      }).select("id").single();
      if (error) return json({ error: "Draft could not be saved." }, 409);
      return json({ ok: true, message_id: ins.id });
    }

    const m = await loadMsg(p.message_id);
    if (!m) return json({ error: "Reply not found." }, 404);
    const move = async (from: string[], patch: Record<string, unknown>) => {
      const { data, error } = await admin.from("website_enquiry_messages").update({ ...patch, updated_at: now() }).eq("id", m.id).in("status", from).select("id");
      if (error) throw new Error("update_failed");
      return !!data?.length;
    };

    if (p.action === "save") return (await move(["draft", "approved"], { subject: p.subject, body: p.body, status: "draft", approved_by: null, approved_at: null }))
      ? json({ ok: true }) : json({ error: "Only unsent replies can be edited." }, 409);
    if (p.action === "approve") return (await move(["draft"], { status: "approved", approved_by: auth.user_id, approved_at: now() }))
      ? json({ ok: true, sent: false }) : json({ error: "Only drafts can be approved." }, 409);
    if (p.action === "reject") return (await move(["draft", "approved"], { status: "rejected" })) ? json({ ok: true }) : json({ error: "This reply can't be discarded now." }, 409);
    if (p.action === "mark_not_sent") return (await move(["send_unknown"], { status: "approved", error: "founder_confirmed_not_sent" })) ? json({ ok: true }) : json({ error: "Not awaiting a check." }, 409);
    if (p.action === "mark_sent") return (await move(["send_unknown"], { status: "sent", sent_at: now(), error: "founder_confirmed_sent" })) ? json({ ok: true }) : json({ error: "Not awaiting a check." }, 409);

    // send
    if (!settings.sending_enabled) return json({ error: "Website enquiry sending is switched off." }, 403);
    if (m.status !== "approved") return json({ error: "Approve the reply before sending." }, 409);
    if (String(m.from_email).toLowerCase() !== mailbox) return json({ error: "This reply is not from the enquiry mailbox." }, 409);
    const e = await loadEnquiry(m.enquiry_row_id);
    if (!e || e.contact_email.toLowerCase() !== String(m.to_email).toLowerCase()) return json({ error: "Recipient no longer matches the enquiry." }, 409);
    const { data: contacts, error: ce } = await admin.from("contacts").select("hard_bounced").ilike("email", e.contact_email);
    if (ce) return json({ error: "Couldn't check this address; nothing was sent." }, 503);
    if ((contacts ?? []).some((c: any) => c.hard_bounced)) return json({ error: "This address has bounced before, so no reply was sent." }, 409);

    const { data: gm, error: ge } = await admin.from("gsm_mailboxes").select("smartlead_email_account_id,sender_name,active,retired").ilike("email", mailbox).maybeSingle();
    if (ge || !gm?.smartlead_email_account_id || !gm.active || gm.retired) return json({ error: "The enquiry mailbox is not available." }, 409);
    const key = Deno.env.get("SMARTLEAD_API_KEY");
    if (!key) return json({ error: "Mailbox connection is not configured." }, 503);
    const acctRes = await fetch(`https://server.smartlead.ai/api/v1/email-accounts/${encodeURIComponent(gm.smartlead_email_account_id)}?api_key=${encodeURIComponent(key)}`);
    if (!acctRes.ok) return json({ error: `Mailbox details could not be read (${acctRes.status}). Nothing was sent.` }, 502);
    const acct = await acctRes.json();
    if (String(acct.from_email ?? "").toLowerCase() !== mailbox || !acct.smtp_host || !acct.password) return json({ error: "Mailbox connection details are incomplete. Nothing was sent." }, 502);

    if (!(await move(["approved"], { status: "sending" }))) return json({ error: "This reply is already being sent." }, 409);
    const domain = mailbox.split("@")[1];
    const messageId = `<${crypto.randomUUID()}@${domain}>`;
    try {
      const t = nodemailer.createTransport({
        host: acct.smtp_host, port: Number(acct.smtp_port ?? 465), secure: Number(acct.smtp_port ?? 465) === 465,
        auth: { user: acct.username ?? mailbox, pass: acct.password },
      });
      await t.sendMail({ from: { name: acct.from_name ?? gm.sender_name ?? "", address: mailbox }, to: e.contact_email, subject: m.subject, text: m.body, messageId });
    } catch (err: any) {
      const rejected = typeof err?.responseCode === "number" && err.responseCode >= 500 && err.command && err.command !== "DATA";
      console.error("website enquiry send failed", err?.code ?? "", err?.responseCode ?? "");
      await move(["sending"], rejected ? { status: "approved", error: `rejected_${err.responseCode}` } : { status: "send_unknown", error: "outcome_unknown" });
      return json({ error: rejected ? "The mail server refused this reply. Nothing was sent." : "We couldn't confirm whether it was sent. Check the mailbox before trying again." }, 502);
    }
    await move(["sending"], { status: "sent", sent_at: now(), provider_message_id: messageId, error: null });
    return json({ ok: true, sent: true });
  } catch (err) {
    console.error("website-enquiry-reply error", (err as Error).message);
    return json({ error: "Something went wrong; nothing was sent." }, 500);
  }
});
