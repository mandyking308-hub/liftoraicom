import { describe, expect, it } from "vitest";
import {
  evaluateOutboundSendability,
  mergeProviderTruthSafely,
  type SendabilityContact,
} from "../../../supabase/functions/_shared/outboundSendability";

describe("outbound sendability", () => {
  const base: SendabilityContact = {
    id: "c1",
    email: "jane@example.com",
    sendable_status: "sendable",
    email_verified_status: "verified",
  };

  it("allows a clean contact", () => {
    const r = evaluateOutboundSendability(base);
    expect(r.sendable).toBe(true);
    expect(r.blockers).toEqual([]);
    expect(r.hard_blockers).toEqual([]);
  });

  it("hard-blocks globally suppressed", () => {
    const r = evaluateOutboundSendability({ ...base, is_globally_suppressed: true });
    expect(r.sendable).toBe(false);
    expect(r.blockers).toContain("globally_suppressed");
    expect(r.hard_blockers).toContain("globally_suppressed");
  });

  it("hard-blocks DNC, unsubscribed, hard-bounced", () => {
    expect(evaluateOutboundSendability({ ...base, do_not_contact_at: "2026-01-01T00:00:00Z" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, unsubscribed_at: "2026-01-01T00:00:00Z" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, hard_bounced: true }).sendable).toBe(false);
  });

  it("blocks invalid or missing email", () => {
    expect(evaluateOutboundSendability({ ...base, email: "" }).blockers).toContain("missing_email");
    expect(evaluateOutboundSendability({ ...base, email: "not-an-email" }).blockers).toContain("invalid_email");
  });

  it("blocks risky verified status", () => {
    expect(evaluateOutboundSendability({ ...base, email_verified_status: "catch_all_risky" }).blockers).toContain("email_not_verified");
  });

  it("blocks bad sendable status and compliance", () => {
    expect(evaluateOutboundSendability({ ...base, sendable_status: "not_sendable" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, compliance_status: "blocked" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, status: "bounced" }).sendable).toBe(false);
  });

  it("optionally requires reveal", () => {
    expect(evaluateOutboundSendability({ ...base }, { require_reveal: true }).sendable).toBe(true);
    expect(evaluateOutboundSendability({ ...base, reveal_status: "pending" }, { require_reveal: true }).sendable).toBe(false);
  });

  it("provider truth only escalates suppression", () => {
    const patch = mergeProviderTruthSafely(base, { hard_bounced: true });
    expect(patch.hard_bounced).toBe(true);
    expect(mergeProviderTruthSafely({ ...base, hard_bounced: true }, { hard_bounced: false }).hard_bounced).toBeUndefined();
  });

  const scope = { business_id: "640de582-a112-4d16-a221-03c27f00c6ec", campaign_id: "4664652" };
  const approved: SendabilityContact = {
    ...base, source: "crm_upload", email_verified_status: "unknown", sendable_status: "needs_review",
    tags: [`email-risk-approved:${scope.business_id}:${scope.campaign_id}`],
  };

  it("accepts explicitly approved catch-all uncertainty only in the existing campaign", () => {
    const contact = { ...approved, email_verified_status: "catch_all_risky" };
    expect(evaluateOutboundSendability(contact, scope).sendable).toBe(true);
    expect(evaluateOutboundSendability(contact).sendable).toBe(false);
    expect(evaluateOutboundSendability(contact, { ...scope, campaign_id: "4103531" }).sendable).toBe(false);
    expect(evaluateOutboundSendability(contact, { ...scope, business_id: "other-business" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...contact, tags: [] }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...contact, source: "research" }, scope).sendable).toBe(false);
  });

  it("accepts reviewed unverified uploaded email without inventing verification", () => {
    const result = evaluateOutboundSendability(approved, scope);
    expect(result.sendable).toBe(true);
    expect(result.snapshot.email_verified_status).toBe("unknown");
    expect(result.snapshot.sendable_status).toBe("needs_review");
    expect(result.snapshot.email_risk_approval_scope).toBe(approved.tags?.[0]);
  });

  it("never reuses bounced data even with the same founder risk approval", () => {
    const result = evaluateOutboundSendability({ ...approved, hard_bounced: true }, scope);
    expect(result.sendable).toBe(false);
    expect(result.hard_blockers).toContain("hard_bounced");
  });

  it("never resends to an unsubscribed person even with founder risk approval", () => {
    const result = evaluateOutboundSendability({ ...approved, unsubscribed_at: "2026-12-03T10:28:12Z" }, scope);
    expect(result.sendable).toBe(false);
    expect(result.hard_blockers).toContain("unsubscribed");
  });

  it("risk approval cannot override invalid emails, suppression or compliance", () => {
    expect(evaluateOutboundSendability({ ...approved, email_verified_status: "invalid" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, email: "bad-address" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, is_globally_suppressed: true }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, do_not_contact_at: "2026-12-03T10:28:12Z" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, compliance_status: "blocked" }, scope).sendable).toBe(false);
  });

  const olderApollo = { ...approved, source: "apollo_education_csv_2026_10", sendable_status: "sendable", compliance_status: "outreach_allowed" };
  it("accepts the reviewed older Apollo import only with exact Kindnesss main-campaign approval", () => {
    const result = evaluateOutboundSendability(olderApollo, scope);
    expect(result.sendable).toBe(true);
    expect(result.snapshot.email_verified_status).toBe("unknown");
    expect(result.snapshot.email_risk_approval_scope).toBe(olderApollo.tags?.[0]);
    expect(evaluateOutboundSendability({ ...olderApollo, tags: [] }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability(olderApollo, { ...scope, campaign_id: "4103531" }).sendable).toBe(false);
    expect(evaluateOutboundSendability(olderApollo, { ...scope, business_id: "other-business" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...olderApollo, source: "apollo_research" }, scope).sendable).toBe(false);
  });
  it("older Apollo approval never permits bounced recipients", () => {
    expect(evaluateOutboundSendability({ ...olderApollo, hard_bounced: true }, scope).hard_blockers).toContain("hard_bounced");
  });
  it("older Apollo approval never permits unsubscribe requests", () => {
    expect(evaluateOutboundSendability({ ...olderApollo, unsubscribed_at: "2026-12-04T09:19:00Z" }, scope).hard_blockers).toContain("unsubscribed");
  });
  it("older Apollo approval preserves suppression and do-not-contact", () => {
    expect(evaluateOutboundSendability({ ...olderApollo, is_globally_suppressed: true }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...olderApollo, do_not_contact_at: "2026-12-04T09:19:00Z" }, scope).sendable).toBe(false);
  });
  it("older Apollo approval preserves invalid-email and compliance blocks", () => {
    expect(evaluateOutboundSendability({ ...olderApollo, email: "bad-email" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...olderApollo, email_verified_status: "invalid" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...olderApollo, compliance_status: "blocked" }, scope).sendable).toBe(false);
  });
});
