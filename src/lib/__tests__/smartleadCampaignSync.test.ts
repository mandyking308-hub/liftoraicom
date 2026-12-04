import { describe, it, expect } from "vitest";
import {
  assertMapping, backoffMs, dedupeKey, isRetryable, mapCampaignSnapshot, sanitizeSenders, summarizeHistory,
} from "../../../supabase/functions/_shared/smartleadCampaignSync";

const BIZ = "640de582-a112-4d16-a221-03c27f00c6ec";

describe("smartlead campaign sync logic", () => {
  it("maps a paused draft with 3 pending leads and zero activity", () => {
    const s = mapCampaignSnapshot(
      { name: "K", status: "DRAFTED", track_settings: ["DONT_EMAIL_OPEN"], max_leads_per_day: 3 },
      { sent_count: "0", open_count: "0", reply_count: "0", campaign_lead_stats: { total: 3, notStarted: 3 } },
    );
    expect(s).toMatchObject({ campaign_status: "DRAFTED", total_leads: 3, not_started: 3, sent_count: 0, open_count: 0, reply_count: 0, max_leads_per_day: 3 });
  });
  it("keeps missing metrics null, never zero", () => {
    const s = mapCampaignSnapshot({}, {});
    expect(s.sent_count).toBeNull();
    expect(s.total_leads).toBeNull();
  });
  it("strips sender passwords and credentials", () => {
    const out = sanitizeSenders([{ id: 1, from_email: "a@b.c", password: "x", imap_password: "y", smtp_host: "h", is_smtp_success: true }]);
    const s = JSON.stringify(out);
    expect(s).not.toContain("password");
    expect(s).not.toContain("smtp_host");
    expect(out[0].smtp_ok).toBe(true);
  });
  it("summarizes empty history as no sends/replies", () => {
    expect(summarizeHistory([])).toMatchObject({ sent_count: 0, reply_count: 0, open_count: null, last_reply_at: null });
  });
  it("summarizes sent + reply history", () => {
    const r = summarizeHistory([
      { type: "SENT", message_id: "m1", time: "2026-10-09T09:00:00Z", open_count: 1 },
      { type: "REPLY", message_id: "m2", time: "2026-10-09T10:00:00Z", email_body: "<p>Hi, interested</p>" },
    ]);
    expect(r).toMatchObject({ sent_count: 1, reply_count: 1, last_reply_preview: "Hi, interested", open_count: 1 });
  });
  it("dedupes by provider message id", () => {
    expect(dedupeKey({ message_id: "abc", type: "SENT" })).toBe(dedupeKey({ message_id: "abc", type: "SENT", time: "x" }));
  });
  it("rejects wrong-business and unmapped campaigns", () => {
    expect(assertMapping(BIZ, "1", [])).toEqual({ ok: false, error: "campaign_not_mapped" });
    expect(assertMapping(BIZ, "4103531", [{ business_id: "other", provider_campaign_id: "4103531", mapping_status: "mapped" }]))
      .toEqual({ ok: false, error: "campaign_mapped_to_other_business" });
    expect(assertMapping(BIZ, "4103531", [{ business_id: BIZ, provider_campaign_id: "4103531", mapping_status: "mapped" }])).toEqual({ ok: true });
  });
  it("retries only 429/5xx with bounded backoff", () => {
    expect(isRetryable(401)).toBe(false);
    expect(isRetryable(400)).toBe(false);
    expect(isRetryable(429)).toBe(true);
    expect(isRetryable(503)).toBe(true);
    expect(backoffMs(10)).toBe(8000);
  });
});

import { buildReplyPayload, trackingFlags } from "../../../supabase/functions/_shared/smartleadCampaignSync";
describe("reply payload + tracking flags", () => {
  it("builds the documented reply-email-thread body without the rejected lead_id field", () => {
    expect(buildReplyPayload("4714610528", "Thanks", "<m@x>", "2026-10-09T10:00:00Z", "abc-123"))
      .toEqual({ email_stats_id: "abc-123", email_body: "Thanks", reply_message_id: "<m@x>", reply_email_time: "2026-10-09T10:00:00.000Z" });
  });
  it("fails closed when reply id or time missing", () => {
    expect(() => buildReplyPayload("1", "x", null, "2026-10-09T10:00:00Z", "s")).toThrow();
    expect(() => buildReplyPayload("1", "x", "m", null, "s")).toThrow();
    expect(() => buildReplyPayload("1", "  ", "m", "2026-10-09T10:00:00Z", "s")).toThrow();
    expect(() => buildReplyPayload("1", "x", "m", "2026-10-09T10:00:00Z", null)).toThrow();
  });
  it("reads open and click flags independently", () => {
    expect(trackingFlags(["DONT_EMAIL_OPEN"])).toEqual({ opensTracked: false, clicksTracked: true });
    expect(trackingFlags(["DONT_EMAIL_OPEN", "DONT_LINK_CLICK"])).toEqual({ opensTracked: false, clicksTracked: false });
    expect(trackingFlags(null)).toEqual({ opensTracked: null, clicksTracked: null });
  });
});

import { deriveActivityEvents, suppressionFor } from "../../../supabase/functions/_shared/smartleadCampaignSync";
describe("activity event derivation", () => {
  it("creates no events from a not-started lead with empty history", () => {
    expect(deriveActivityEvents("1", { status: "STARTED", is_unsubscribed: false }, [])).toEqual([]);
  });
  it("derives sent/open/click/reply with stable keys", () => {
    const h = [
      { type: "SENT", message_id: "m1", time: "t1", email_seq_number: 1, open_count: 2, click_count: 1 },
      { type: "REPLY", message_id: "m2", time: "t2", email_body: "<p>Yes</p>" },
    ];
    const a = deriveActivityEvents("1", {}, h).map((e) => e.event_type);
    expect(a).toEqual(["first_email_sent", "email_open_approximate", "email_link_click", "email_reply"]);
    expect(deriveActivityEvents("1", {}, h).map((e) => e.dedupe_key)).toEqual(deriveActivityEvents("1", {}, h).map((e) => e.dedupe_key));
  });
  it("unsubscribe and blocked suppress; reply stops follow-ups", () => {
    const ev = deriveActivityEvents("9", { is_unsubscribed: true, status: "BLOCKED", lead_category_id: 1 }, []).map((e) => e.event_type);
    expect(ev).toEqual(["lead_unsubscribed", "lead_blocked_or_bounced", "lead_status_changed", "lead_category_updated"]);
    expect(suppressionFor("lead_unsubscribed")).toBe("do_not_contact");
    expect(suppressionFor("email_reply")).toBe("stop_followups");
    expect(suppressionFor("email_open_approximate")).toBeNull();
  });
});

import { classifyReply as _classify, deriveActivityEvents as _derive } from "../../../supabase/functions/_shared/smartleadCampaignSync";
describe("reply sorting", () => {
  it("treats a delivery failure notice as a bounce, not a reply", () => {
    expect(_classify({ from: "MAILER-DAEMON@x.com", subject: "Undeliverable: Hello" })).toBe("bounce");
    const ev = _derive("1", {}, [{ type: "REPLY", message_id: "m1", from: "postmaster@x.com", subject: "Delivery Status Notification (Failure)" }]);
    expect(ev.map((e) => e.event_type)).toEqual(["lead_blocked_or_bounced"]);
  });
  it("treats out-of-office as an auto-reply", () => {
    expect(_classify({ from: "a@school.org", subject: "Automatic reply: Kindness" })).toBe("auto_reply");
  });
  it("keeps a real reply as a reply", () => {
    expect(_classify({ from: "head@school.org", subject: "Re: Kindness", email_body: "Yes, tell me more" })).toBe("reply");
  });
});

import { parseProviderBody } from "../../../supabase/functions/_shared/smartleadCampaignSync";
describe("parseProviderBody", () => {
  it("treats a plain-text 200 reply confirmation as a success body, not an error", () => {
    expect(parseProviderBody("Email added to the queue")).toEqual({ raw: "Email added to the queue" });
  });
  it("still parses JSON answers", () => {
    expect(parseProviderBody('{"ok":true}')).toEqual({ ok: true });
  });
});
